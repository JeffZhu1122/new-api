package service

import (
	"errors"
	"fmt"
	"net/http"
	"slices"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/pkg/jsplugin"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/gin-gonic/gin"
)

func GetChannelConstraints(c *gin.Context) *dto.ChannelConstraints {
	if c == nil {
		return &dto.ChannelConstraints{}
	}
	if existing, ok := common.GetContextKeyType[*dto.ChannelConstraints](c, constant.ContextKeyChannelConstraints); ok && existing != nil {
		return existing
	}
	constraints := &dto.ChannelConstraints{}
	common.SetContextKey(c, constant.ContextKeyChannelConstraints, constraints)
	return constraints
}

func AppendTaskPluginIdentityFilter(c *gin.Context, pluginKey string) {
	if c == nil {
		return
	}
	channelTypes, pluginKeys := pinnedTaskPluginIdentities(c, pluginKey)
	filter := dto.ChannelFilter{
		Kind:                   dto.FilterTaskPluginIdentity,
		TaskPluginKey:          pluginKey,
		TaskPluginChannelTypes: channelTypes,
		TaskPluginKeys:         pluginKeys,
	}
	if c.Request != nil && c.Request.URL != nil {
		// An ordinary request may run on a plugin channel whose relay routes serve its path.
		filter.RequestPath = common.NormalizeRelayPath(c.Request.URL.Path)
	}
	GetChannelConstraints(c).AddFilter(filter)
}

type RetryParam struct {
	Ctx          *gin.Context
	TokenGroup   string
	ModelName    string
	RequestPath  string
	Retry        *int
	resetNextTry bool
	// ExcludeChannelIds 记录本次请求中已失败的渠道，重试选择时排除（nil 表示未启用避开失败渠道）
	ExcludeChannelIds map[int]bool
	// ExistingTask marks a request that only reads a task submitted earlier. It
	// consumes no model, so a pinned channel is not matched against the group.
	ExistingTask bool
}

func (p *RetryParam) AddFailedChannel(channelId int) {
	if p.ExcludeChannelIds == nil {
		p.ExcludeChannelIds = make(map[int]bool)
	}
	p.ExcludeChannelIds[channelId] = true
}

func (p *RetryParam) GetRetry() int {
	if p.Retry == nil {
		return 0
	}
	return *p.Retry
}

func (p *RetryParam) SetRetry(retry int) {
	p.Retry = &retry
}

func (p *RetryParam) IncreaseRetry() {
	if p.resetNextTry {
		p.resetNextTry = false
		return
	}
	if p.Retry == nil {
		p.Retry = new(int)
	}
	*p.Retry++
}

func (p *RetryParam) ResetRetryNextTry() {
	p.resetNextTry = true
}

// CacheGetRandomSatisfiedChannel selects a channel and enforces per-channel
// RPM/TPM limits: a saturated channel is excluded for the rest of this request
// and selection runs again, so traffic fails over to remaining channels no
// matter how many saturated candidates sit ahead of a healthy one. Every
// rejected channel joins ExcludeChannelIds, so the candidate set strictly
// shrinks and the loop terminates once the selector returns nil (exclusions
// exhausted), which upstream reports as the generic "no available channel";
// the real reason is only logged.
func CacheGetRandomSatisfiedChannel(param *RetryParam) (*model.Channel, string, error) {
	selectGroup := param.TokenGroup
	for {
		channel, group, err := cacheGetRandomSatisfiedChannelOnce(param)
		if err != nil || channel == nil {
			return channel, group, err
		}
		selectGroup = group
		if TakeChannelRateLimit(param.Ctx, channel) {
			return channel, group, nil
		}
		// 防御性断路：选择器绝不应返回已排除的渠道，若违反则报无可用渠道而非死循环
		if param.ExcludeChannelIds[channel.Id] {
			logger.LogError(param.Ctx, fmt.Sprintf("channel selection returned excluded channel %d, aborting reselect", channel.Id))
			return nil, selectGroup, nil
		}
		param.AddFailedChannel(channel.Id)
	}
}

// cacheGetRandomSatisfiedChannelOnce tries to get a random channel that satisfies the requirements.
// 尝试获取一个满足要求的随机渠道。
//
// For "auto" tokenGroup with cross-group Retry enabled:
// 对于启用了跨分组重试的 "auto" tokenGroup：
//
//   - Each group will exhaust all its priorities before moving to the next group.
//     每个分组会用完所有优先级后才会切换到下一个分组。
//
//   - Uses ContextKeyAutoGroupIndex to track current group index.
//     使用 ContextKeyAutoGroupIndex 跟踪当前分组索引。
//
//   - Uses ContextKeyAutoGroupRetryIndex to track the global Retry count when current group started.
//     使用 ContextKeyAutoGroupRetryIndex 跟踪当前分组开始时的全局重试次数。
//
//   - priorityRetry = Retry - startRetryIndex, represents the priority level within current group.
//     priorityRetry = Retry - startRetryIndex，表示当前分组内的优先级级别。
//
//   - When GetRandomSatisfiedChannel returns nil (priorities exhausted), moves to next group.
//     当 GetRandomSatisfiedChannel 返回 nil（优先级用完）时，切换到下一个分组。
//
// Example flow (2 groups, each with 2 priorities, RetryTimes=3):
// 示例流程（2个分组，每个有2个优先级，RetryTimes=3）：
//
//	Retry=0: GroupA, priority0 (startRetryIndex=0, priorityRetry=0)
//	         分组A, 优先级0
//
//	Retry=1: GroupA, priority1 (startRetryIndex=0, priorityRetry=1)
//	         分组A, 优先级1
//
//	Retry=2: GroupA exhausted → GroupB, priority0 (startRetryIndex=2, priorityRetry=0)
//	         分组A用完 → 分组B, 优先级0
//
//	Retry=3: GroupB, priority1 (startRetryIndex=2, priorityRetry=1)
//	         分组B, 优先级1
func cacheGetRandomSatisfiedChannelOnce(param *RetryParam) (*model.Channel, string, error) {
	filters := GetChannelConstraints(param.Ctx).Filters
	affinityRetryOffset := param.Ctx.GetInt(ginKeyChannelAffinityRetryOffset)

	if param.TokenGroup == "auto" {
		userGroup := common.GetContextKeyString(param.Ctx, constant.ContextKeyUserGroup)
		autoGroups := GetRequestAutoGroups(param.Ctx, userGroup)
		if len(autoGroups) == 0 {
			return nil, param.TokenGroup, errors.New("auto groups is not enabled")
		}

		// startGroupIndex: the group index to start searching from
		// startGroupIndex: 开始搜索的分组索引
		startGroupIndex := 0
		crossGroupRetry := common.GetContextKeyBool(param.Ctx, constant.ContextKeyTokenCrossGroupRetry)

		if lastGroupIndex, exists := common.GetContextKey(param.Ctx, constant.ContextKeyAutoGroupIndex); exists {
			if idx, ok := lastGroupIndex.(int); ok {
				startGroupIndex = idx
			}
		}

		// A later group can still serve the model after an earlier lookup fails.
		var lookupErr error
		for i := startGroupIndex; i < len(autoGroups); i++ {
			autoGroup := autoGroups[i]
			// Calculate priorityRetry for current group
			// 计算当前分组的 priorityRetry
			groupRetry := param.GetRetry()
			// A new group starts from its highest priority without the affinity offset.
			if i > startGroupIndex {
				groupRetry = 0
			}
			priorityRetry := max(groupRetry-affinityRetryOffset, 0)
			logger.LogDebug(param.Ctx, "Auto selecting group: %s, priorityRetry: %d", autoGroup, priorityRetry)

			candidate, groupErr := model.GetRandomSatisfiedChannel(
				autoGroup,
				param.ModelName,
				priorityRetry,
				filters,
				param.ExcludeChannelIds,
			)
			if groupErr != nil {
				lookupErr = groupErr
			}
			if groupErr != nil || candidate == nil {
				// Current group has no available channel for this model, try next group
				// 当前分组没有该模型的可用渠道，尝试下一个分组
				logger.LogDebug(param.Ctx, "No available channel in group %s for model %s at priorityRetry %d, trying next group", autoGroup, param.ModelName, priorityRetry)
				// 重置状态以尝试下一个分组
				common.SetContextKey(param.Ctx, constant.ContextKeyAutoGroupIndex, i+1)
				common.SetContextKey(param.Ctx, constant.ContextKeyAutoGroupRetryIndex, 0)
				// Reset retry counter so outer loop can continue for next group
				// 重置重试计数器，以便外层循环可以为下一个分组继续
				param.SetRetry(0)
				affinityRetryOffset = 0
				param.Ctx.Set(ginKeyChannelAffinityRetryOffset, 0)
				continue
			}
			common.SetContextKey(param.Ctx, constant.ContextKeyAutoGroup, autoGroup)
			logger.LogDebug(param.Ctx, "Auto selected group: %s", autoGroup)

			// Prepare state for next retry
			// 为下一次重试准备状态
			if crossGroupRetry && groupRetry >= common.RetryTimes {
				// Current group has exhausted all retries, prepare to switch to next group
				// This request still uses current group, but next retry will use next group
				// 当前分组已用完所有重试次数，准备切换到下一个分组
				// 本次请求仍使用当前分组，但下次重试将使用下一个分组
				logger.LogDebug(param.Ctx, "Current group %s retries exhausted (groupRetry=%d >= RetryTimes=%d), preparing switch to next group for next retry", autoGroup, groupRetry, common.RetryTimes)
				common.SetContextKey(param.Ctx, constant.ContextKeyAutoGroupIndex, i+1)
				// Reset retry counter so outer loop can continue for next group
				// 重置重试计数器，以便外层循环可以为下一个分组继续
				param.SetRetry(0)
				param.ResetRetryNextTry()
				param.Ctx.Set(ginKeyChannelAffinityRetryOffset, 0)
			} else {
				// Stay in current group, save current state
				// 保持在当前分组，保存当前状态
				common.SetContextKey(param.Ctx, constant.ContextKeyAutoGroupIndex, i)
			}
			return candidate, autoGroup, nil
		}
		return nil, param.TokenGroup, lookupErr
	}

	channel, err := model.GetRandomSatisfiedChannel(
		param.TokenGroup,
		param.ModelName,
		max(param.GetRetry()-affinityRetryOffset, 0),
		filters,
		param.ExcludeChannelIds,
	)
	if err != nil {
		return nil, param.TokenGroup, err
	}
	return channel, param.TokenGroup, nil
}

func pinnedTaskPluginIdentities(c *gin.Context, expected string) ([]int, []string) {
	if c == nil || expected == "" {
		return nil, nil
	}
	// A shared host endpoint and a native route several plugins declare both
	// admit a channel of any candidate.
	var generation *jsplugin.RoutingGeneration
	var candidates []*jsplugin.LoadedPlugin
	if value, exists := c.Get(jsplugin.ContextKeyPinnedEndpoint); exists {
		if pinned, ok := value.(jsplugin.PinnedEndpoint); ok && len(pinned.Candidates) > 1 {
			generation = pinned.Generation
			for _, candidate := range pinned.Candidates {
				candidates = append(candidates, candidate.Plugin)
			}
		}
	} else if value, exists := c.Get(jsplugin.ContextKeyPinnedRoute); exists {
		if pinned, ok := value.(jsplugin.PinnedRoute); ok && len(pinned.Candidates) > 1 {
			generation = pinned.Generation
			for _, candidate := range pinned.Candidates {
				candidates = append(candidates, candidate.Plugin)
			}
		}
	}
	if generation != nil {
		expectedFound := false
		channelTypes := make([]int, 0, len(candidates))
		pluginKeys := make([]string, 0, len(candidates))
		seen := make(map[int]struct{}, len(candidates))
		for _, candidate := range candidates {
			if candidate == nil {
				continue
			}
			if candidate.Meta.Key == expected {
				expectedFound = true
			}
			pluginKeys = append(pluginKeys, candidate.Meta.Key)
			for _, channelType := range candidate.Meta.ChannelTypes {
				if _, duplicate := seen[channelType]; duplicate {
					continue
				}
				seen[channelType] = struct{}{}
				channelTypes = append(channelTypes, channelType)
			}
		}
		if expectedFound {
			return channelTypes, pluginKeys
		}
	}
	value, exists := c.Get(jsplugin.ContextKeyPinnedPlugin)
	pinned, ok := value.(jsplugin.PinnedPlugin)
	if !exists || !ok || pinned.Generation == nil || pinned.Plugin == nil || pinned.Plugin.Meta.Key != expected {
		return nil, nil
	}
	channelTypes := make([]int, 0, len(pinned.Plugin.Meta.ChannelTypes))
	for _, channelType := range pinned.Plugin.Meta.ChannelTypes {
		if channelType == 0 || channelType == constant.ChannelTypeTaskPlugin {
			continue
		}
		channelTypes = append(channelTypes, channelType)
	}
	return channelTypes, []string{expected}
}

// ChannelSelectError explains why SelectChannelForRequest found no channel.
// Callers render it for their transport: the HTTP distributor localizes
// MessageID with its own helpers and the Responses WebSocket relay wraps it in
// a NewAPIError. Message is set instead of MessageID when the text is a fixed
// error code that clients match on.
type ChannelSelectError struct {
	StatusCode int
	Code       types.ErrorCode
	MessageID  string
	Params     map[string]any
	Message    string
	// FilterKind and Channel identify a candidate rejected by request filters.
	FilterKind dto.ChannelFilterKind
	Channel    *model.Channel
	// NoAvailableChannel lets the distributor log any plugins claiming the model.
	NoAvailableChannel bool
}

// ChannelGroupForRequest returns the group through which the request may use the
// model on the channel: its own group or, for auto, the first of its groups that
// offers it. Empty means the channel is not open to this request.
func ChannelGroupForRequest(c *gin.Context, usingGroup, modelName string, channelID int) string {
	groups := []string{usingGroup}
	if usingGroup == "auto" {
		groups = GetRequestAutoGroups(c, common.GetContextKeyString(c, constant.ContextKeyUserGroup))
	}
	for _, group := range groups {
		if model.IsChannelEnabledForGroupModel(group, modelName, channelID) {
			return group
		}
	}
	return ""
}

// SelectChannelForRequest resolves the channel for one attempt with the rules
// shared by the HTTP distributor and the Responses WebSocket relay: a pinned
// channel wins, then session affinity (first attempt only), then a random
// eligible channel; every candidate must satisfy the request's channel
// filters and offer the model to a group of the request, a pinned one too
// unless the request only reads an existing task. The group the channel was
// chosen from is returned for auto-group callers. The caller still applies SetupContextForSelectedChannel.
func SelectChannelForRequest(c *gin.Context, modelName string, retry *RetryParam) (*model.Channel, string, *ChannelSelectError) {
	constraints := GetChannelConstraints(c)
	// 渠道可用时段：仅当有渠道配置了时段才挂过滤器；整个请求（含重试）复用
	// 首次进入的时刻，跨越窗口边界的重试判定保持一致。HTTP 与 Responses
	// WebSocket 都经由本函数，因此两条路径同时生效。
	if !ChannelScheduleFilterActive(c) && model.HasAnyChannelSchedule() {
		at := common.GetContextKeyTime(c, constant.ContextKeyRequestStartTime)
		if at.IsZero() {
			at = time.Now()
		}
		constraints.AddFilter(dto.ChannelFilter{Kind: dto.FilterChannelSchedule, At: at})
	}
	// 含图 / 视频的请求不进拒收它们的渠道；同样在此挂载，HTTP 与 WebSocket 共用
	AddRequestMediaFilter(c)
	if pin, found, overridden := constraints.ResolvedPin(); found {
		for _, lost := range overridden {
			logger.LogWarn(c, common.LogText(
				"channel pin overridden: winning_source=%s winning_channel_id=%d overridden_source=%s overridden_channel_id=%d",
				pin.Source, pin.ChannelId, lost.Source, lost.ChannelId,
			))
		}
		channel, err := model.CacheGetChannel(pin.ChannelId)
		if err != nil {
			return nil, "", pinnedChannelUnavailable(pin, http.StatusBadRequest, i18n.MsgDistributorInvalidChannelId)
		}
		if channel.Status != common.ChannelStatusEnabled {
			return nil, "", pinnedChannelUnavailable(pin, http.StatusForbidden, i18n.MsgDistributorChannelDisabled)
		}
		if constant.IsCountTokensPath(retry.RequestPath) && !model.ChannelSupportsCountTokensPath(channel, retry.RequestPath) {
			return nil, "", &ChannelSelectError{StatusCode: http.StatusForbidden, Message: "token counting is only available on channels with count_tokens enabled (Anthropic for /v1/messages/count_tokens, OpenAI for /v1/responses/input_tokens)"}
		}
		inputTokensEstimate := InputTokensEstimate(c)
		fillExtendConfigForFilters(channel, constraints.Filters)
		pinFilters := constraints.Filters
		if pin.Source == dto.PinSourceOriginTask {
			// 任务轮询必须回到创建任务的渠道，可用时段只约束新请求
			pinFilters = slices.DeleteFunc(slices.Clone(pinFilters), func(filter dto.ChannelFilter) bool {
				return filter.Kind == dto.FilterChannelSchedule
			})
		}
		if ok, kind := model.ChannelSatisfiesFilters(channel, modelName, pinFilters); !ok {
			if kind == dto.FilterChannelSchedule {
				// 时段外的指定渠道视同渠道不可用，规则本身只进日志
				logger.LogWarn(c, fmt.Sprintf("pinned channel %d is outside its availability schedule", channel.Id))
				return nil, "", pinnedChannelUnavailable(pin, http.StatusForbidden, i18n.MsgDistributorChannelDisabled)
			}
			// 输入范围规则属于运营方私有配置，对外只回通用错误码，归因进日志
			errCode := types.ErrorCode(kind)
			status := http.StatusBadRequest
			switch kind {
			case dto.FilterInputTokens:
				logger.LogWarn(c, fmt.Sprintf("pinned channel %d rejected by input_tokens filter: estimated_input_tokens=%d", channel.Id, inputTokensEstimate))
				errCode = types.ErrorCodeModelNotFound
			case dto.FilterRequestMedia:
				// 请求本身合法，只是渠道不收图 / 视频：与不指定渠道时一样回 503
				media := RequestMediaFilter(c)
				logger.LogWarn(c, common.LogText("pinned channel %d rejects the request's media: media=%s", channel.Id, RequestMediaLabel(media.RequestImage, media.RequestVideo)))
				errCode = types.ErrorCodeModelNotFound
				status = http.StatusServiceUnavailable
			}
			return nil, "", &ChannelSelectError{
				StatusCode: status, Code: errCode, MessageID: i18n.MsgDistributorNoAvailableChannel,
				Params:     map[string]any{"Group": common.GetContextKeyString(c, constant.ContextKeyUsingGroup), "Model": modelName},
				FilterKind: kind, Channel: channel,
			}
		}
		// 指定渠道不等于绕过分组：令牌的分组必须能在该渠道使用该模型，
		// 与不指定渠道时一样回 503，归因只进日志。查询已有任务不消费模型，不受此限
		pinGroup := ""
		if !retry.ExistingTask {
			if pinGroup = ChannelGroupForRequest(c, retry.TokenGroup, modelName, channel.Id); pinGroup == "" {
				logger.LogWarn(c, common.LogText("pinned channel %d does not offer the model to the request's group: source=%s group=%s model=%s", channel.Id, pin.Source, retry.TokenGroup, modelName))
				return nil, "", &ChannelSelectError{
					StatusCode: http.StatusServiceUnavailable, Code: types.ErrorCodeModelNotFound, MessageID: i18n.MsgDistributorNoAvailableChannel,
					Params: map[string]any{"Group": retry.TokenGroup, "Model": modelName},
				}
			}
		}
		// 指定渠道无处转移：饱和即拒绝。限流归因只进日志，对外保持通用错误
		if !TakeChannelRateLimit(c, channel) {
			return nil, "", &ChannelSelectError{
				StatusCode: http.StatusServiceUnavailable, Code: types.ErrorCodeModelNotFound, MessageID: i18n.MsgDistributorNoAvailableChannel,
				Params: map[string]any{"Group": common.GetContextKeyString(c, constant.ContextKeyUsingGroup), "Model": modelName},
			}
		}
		// 计费按实际命中的分组
		if pinGroup != "" && retry.TokenGroup == "auto" {
			common.SetContextKey(c, constant.ContextKeyAutoGroup, pinGroup)
		}
		return channel, pinGroup, nil
	}

	usingGroup := retry.TokenGroup
	var channel *model.Channel
	var selectGroup string
	if retry.GetRetry() == 0 {
		if preferredChannelID, found := GetPreferredChannelByAffinity(c, modelName, usingGroup); found {
			affinityUsable := false
			preferred, err := model.CacheGetChannel(preferredChannelID)
			affinitySatisfied := false
			if err == nil && preferred != nil && preferred.Status == common.ChannelStatusEnabled {
				fillExtendConfigForFilters(preferred, constraints.Filters)
				affinitySatisfied, _ = model.ChannelSatisfiesFilters(preferred, modelName, constraints.Filters)
			}
			if affinitySatisfied {
				affinityGroup := ChannelGroupForRequest(c, usingGroup, modelName, preferred.Id)
				// 渠道限流最后扣减：确认本请求有资格使用该渠道后才消耗配额，
				// 避免无资格请求空耗渠道 RPM 槽位；饱和时放弃亲和走常规选择转移
				if affinityGroup != "" && TakeChannelRateLimit(c, preferred) {
					if usingGroup == "auto" {
						common.SetContextKey(c, constant.ContextKeyAutoGroup, affinityGroup)
					}
					channel = preferred
					selectGroup = affinityGroup
					affinityUsable = true
					MarkChannelAffinityUsed(c, affinityGroup, preferred.Id)
				}
			}
			if !affinityUsable && !ShouldKeepChannelAffinityOnChannelDisabled() {
				ClearCurrentChannelAffinityCache(c)
			}
			if !affinityUsable && RequestPolicy(c).SessionMode == "strict" {
				return nil, "", &ChannelSelectError{StatusCode: http.StatusServiceUnavailable, Message: "strict_session_binding_unavailable"}
			}
		}
	}

	if channel == nil {
		var err error
		var configured bool
		channel, selectGroup, err = CacheGetRandomSatisfiedChannel(retry)
		if channel == nil && err == nil {
			groups := []string{usingGroup}
			if usingGroup == "auto" {
				groups = GetRequestAutoGroups(c, common.GetContextKeyString(c, constant.ContextKeyUserGroup))
			}
			configured, err = model.IsModelConfiguredForGroups(groups, modelName)
		}
		if err != nil {
			showGroup := usingGroup
			if usingGroup == "auto" {
				showGroup = fmt.Sprintf("auto(%s)", selectGroup)
			}
			return nil, selectGroup, &ChannelSelectError{
				StatusCode: http.StatusServiceUnavailable, Code: types.ErrorCodeModelNotFound, MessageID: i18n.MsgDistributorGetChannelFailed,
				Params: map[string]any{"Group": showGroup, "Model": modelName, "Error": err.Error()},
			}
		}
		if channel == nil {
			status, messageID := http.StatusNotFound, i18n.MsgDistributorModelNotFound
			if configured {
				status, messageID = http.StatusServiceUnavailable, i18n.MsgDistributorNoAvailableChannel
			}
			return nil, selectGroup, &ChannelSelectError{
				StatusCode: status, Code: types.ErrorCodeModelNotFound, MessageID: messageID,
				Params: map[string]any{"Group": usingGroup, "Model": modelName}, NoAvailableChannel: true,
			}
		}
	}
	// The DB-direct selection path returns a channel reloaded without its
	// channel_extend settings; fill them as the pinned and affinity paths do.
	fillExtendConfigForFilters(channel, constraints.Filters)
	if ok, kind := model.ChannelSatisfiesFilters(channel, modelName, constraints.Filters); !ok {
		return nil, selectGroup, &ChannelSelectError{
			StatusCode: http.StatusServiceUnavailable, Code: types.ErrorCodeModelNotFound, MessageID: i18n.MsgDistributorNoAvailableChannel,
			Params:     map[string]any{"Group": common.GetContextKeyString(c, constant.ContextKeyUsingGroup), "Model": modelName},
			FilterKind: kind, Channel: channel, NoAvailableChannel: true,
		}
	}
	return channel, selectGroup, nil
}

// Origin-task pins report a fixed code so task polling can tell a retired
// channel from a malformed request.
func pinnedChannelUnavailable(pin dto.ChannelPin, statusCode int, messageID string) *ChannelSelectError {
	if pin.Source == dto.PinSourceOriginTask {
		return &ChannelSelectError{StatusCode: http.StatusBadRequest, Code: "origin_task_channel_disabled", Message: "origin_task_channel_disabled"}
	}
	return &ChannelSelectError{StatusCode: statusCode, MessageID: messageID}
}

// InputTokensEstimate returns the estimated input tokens recorded by the
// input_tokens channel filter for this request, or -1 when the filter is not
// active (no channel configures min/max_input_tokens).
func InputTokensEstimate(c *gin.Context) int {
	if c == nil {
		return -1
	}
	for _, filter := range GetChannelConstraints(c).Filters {
		if filter.Kind == dto.FilterInputTokens {
			return filter.InputTokens
		}
	}
	return -1
}

// ChannelScheduleFilterActive reports whether this request evaluates channel
// availability schedules, i.e. at least one channel configures one.
func ChannelScheduleFilterActive(c *gin.Context) bool {
	return slices.ContainsFunc(GetChannelConstraints(c).Filters, func(filter dto.ChannelFilter) bool {
		return filter.Kind == dto.FilterChannelSchedule
	})
}

// fillExtendConfigForFilters backfills extend settings on channels loaded
// straight from the DB (memory cache disabled), where ExtendConfig is nil, so
// the filters that read channel_extend (input_tokens, channel_schedule) can
// evaluate pinned/affinity channels. Cached channels are never mutated here:
// InitChannelCache populates them before publishing, and writing to a shared
// cached object would race.
func fillExtendConfigForFilters(channel *model.Channel, filters []dto.ChannelFilter) {
	if channel == nil || channel.ExtendConfig != nil || common.MemoryCacheEnabled || !model.FiltersReadExtendConfig(filters) {
		return
	}
	settings := model.GetChannelExtendSettings(channel.Id)
	if !settings.IsZero() {
		channel.ExtendConfig = &settings
	}
}

// AppendUsedChannel records an attempted channel in the request's channel
// trail, which the retry log and the consume log's admin_info both read.
func AppendUsedChannel(c *gin.Context, channelID int) {
	c.Set("use_channel", append(c.GetStringSlice("use_channel"), fmt.Sprintf("%d", channelID)))
}

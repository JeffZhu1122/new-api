package model

import (
	"slices"

	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/pkg/jsplugin"
)

var filterEvalOrder = []dto.ChannelFilterKind{
	dto.FilterRequestPath,
	dto.FilterTaskPluginEndpoint,
	dto.FilterTaskPluginIdentity,
	dto.FilterInputTokens,
	dto.FilterRequestMedia,
	dto.FilterChannelSchedule,
	dto.FilterResponsesWebSocket,
	dto.FilterAssetLibraryAccount,
}

// FiltersReadExtendConfig reports whether any filter evaluates channel_extend
// settings, which the DB-direct selection path and pinned/affinity lookups
// must backfill onto channels before ChannelSatisfiesFilters runs.
func FiltersReadExtendConfig(filters []dto.ChannelFilter) bool {
	return slices.ContainsFunc(filters, func(filter dto.ChannelFilter) bool {
		return filter.Kind == dto.FilterInputTokens || filter.Kind == dto.FilterChannelSchedule || filter.Kind == dto.FilterAssetLibraryAccount ||
			filter.Kind == dto.FilterRequestMedia
	})
}

// ChannelSatisfiesFilters reports whether ch passes every filter.
// On false, it returns the first violated filter in filterEvalOrder for error
// attribution.
func ChannelSatisfiesFilters(ch *Channel, modelName string, filters []dto.ChannelFilter) (bool, dto.ChannelFilterKind) {
	if ch == nil {
		return false, ""
	}
	for _, kind := range filterEvalOrder {
		for _, filter := range filters {
			if filter.Kind != kind {
				continue
			}
			if !channelMatchesFilter(ch, modelName, filter) {
				return false, kind
			}
		}
	}
	return true, ""
}

// filterCandidateIDs applies filters to a cached candidate id list.
// Caller must hold channelSyncLock (read lock). The input slice is never mutated.
// A missing id in channelsIDM is kept for request_path (downstream consistency
// error) and dropped for the other filters.
func filterCandidateIDs(ids []int, modelName string, filters []dto.ChannelFilter) (kept []int, emptiedBy dto.ChannelFilterKind) {
	if len(ids) == 0 {
		return ids, ""
	}
	kept = ids
	for _, kind := range filterEvalOrder {
		kindFilters := filtersByKind(filters, kind)
		if len(kindFilters) == 0 {
			continue
		}
		next := make([]int, 0, len(kept))
		for _, id := range kept {
			channel, exists := channelsIDM[id]
			if candidatePassesKindFilters(channel, exists, modelName, kind, kindFilters) {
				next = append(next, id)
			}
		}
		if len(kept) > 0 && len(next) == 0 {
			return next, kind
		}
		kept = next
	}
	return kept, ""
}

func filtersByKind(filters []dto.ChannelFilter, kind dto.ChannelFilterKind) []dto.ChannelFilter {
	var matched []dto.ChannelFilter
	for _, filter := range filters {
		if filter.Kind == kind {
			matched = append(matched, filter)
		}
	}
	return matched
}

func candidatePassesKindFilters(ch *Channel, exists bool, modelName string, kind dto.ChannelFilterKind, filters []dto.ChannelFilter) bool {
	if kind == dto.FilterRequestPath && !exists {
		return true
	}
	if !exists || ch == nil {
		return false
	}
	for _, filter := range filters {
		if !channelMatchesFilter(ch, modelName, filter) {
			return false
		}
	}
	return true
}

// ChannelSupportsCountTokensPath reports whether ch may serve the free token
// counting endpoint at path: /v1/messages/count_tokens needs an Anthropic
// channel, /v1/responses/input_tokens needs an OpenAI channel, and both need
// count_tokens_enabled in the channel settings. Any other path returns false.
func ChannelSupportsCountTokensPath(ch *Channel, path string) bool {
	if ch == nil || !ch.GetOtherSettings().CountTokensEnabled {
		return false
	}
	switch {
	case constant.IsClaudeCountTokensPath(path):
		return ch.Type == constant.ChannelTypeAnthropic
	case constant.IsOpenAIInputTokensPath(path):
		return ch.Type == constant.ChannelTypeOpenAI
	default:
		return false
	}
}

func channelMatchesFilter(ch *Channel, modelName string, filter dto.ChannelFilter) bool {
	switch filter.Kind {
	case dto.FilterRequestPath:
		if filter.RequestPath == "" {
			return true
		}
		// 免费的 token 计数端点仅允许「对应厂商类型 + 开启 count_tokens 开关」的渠道
		if constant.IsCountTokensPath(filter.RequestPath) {
			return ChannelSupportsCountTokensPath(ch, filter.RequestPath)
		}
		if !constant.IsAdvancedCustomChannel(ch.Type) {
			return true
		}
		config := ch.GetOtherSettings().AdvancedCustom
		return config != nil && config.SupportsPathForModel(filter.RequestPath, modelName)
	case dto.FilterTaskPluginIdentity:
		if filter.TaskPluginKey == "" {
			return ch.Type != constant.ChannelTypeTaskPlugin || providerChannelServes(ch, filter.RequestPath, modelName)
		}
		if ch.Type == constant.ChannelTypeTaskPlugin || ch.Type == constant.ChannelTypeNewAPI {
			// A New API channel serves every plugin it is extended with; the
			// pinned plugin or any shared-model candidate may execute there.
			setting := ch.GetSetting()
			return setting.BindsTaskPlugin(filter.TaskPluginKey) || slices.ContainsFunc(filter.TaskPluginKeys, setting.BindsTaskPlugin)
		}
		return slices.Contains(filter.TaskPluginChannelTypes, ch.Type)
	case dto.FilterTaskPluginEndpoint:
		pluginChannel := slices.Contains(filter.TaskPluginChannelTypes, ch.Type)
		if ch.Type == constant.ChannelTypeTaskPlugin || ch.Type == constant.ChannelTypeNewAPI {
			pluginChannel = slices.ContainsFunc(filter.TaskPluginKeys, ch.GetSetting().BindsTaskPlugin)
		}
		relayChannel := ch.Type != constant.ChannelTypeTaskPlugin || providerChannelServes(ch, filter.RequestPath, modelName)
		if filter.TaskPluginRelayOnly {
			return relayChannel && !pluginChannel
		}
		// Ordinary channels and matching plugin channels compete using the same
		// group, priority, weight, affinity, and pin rules. Unrelated type-61
		// plugins cannot execute this endpoint unless their relay routes do.
		return relayChannel || pluginChannel
	case dto.FilterResponsesWebSocket:
		if !ch.GetSetting().ResponsesWebSocketEnabled {
			return false
		}
		switch ch.Type {
		case constant.ChannelTypeOpenAI, constant.ChannelTypeAzure, constant.ChannelTypeCodex, constant.ChannelTypeSub2API, constant.ChannelTypeNewAPI:
			return true
		case constant.ChannelTypeAdvancedCustom:
			// The session forwards native Responses events without protocol
			// conversion, so only a converter-free /v1/responses route qualifies.
			route, ok := ch.GetOtherSettings().AdvancedCustom.MatchPathForModel("/v1/responses", modelName)
			return ok && route.IsNative()
		case constant.ChannelTypeTaskPlugin:
			// The same rule on the relay routes of the channel's plugin.
			plugin, ok := jsplugin.DefaultRegistry.Get(ch.GetSetting().TaskPluginKey)
			return ok && plugin.Meta.ChannelServesResponsesWebSocket(ch.GetOtherSettings().PluginRoutes, modelName)
		default:
			return false
		}
	case dto.FilterInputTokens:
		// 只读 ch.ExtendConfig，禁止在此调用 GetChannelExtendSettings：
		// 内存缓存路径在持有 channelSyncLock.RLock 时执行本函数，再次 RLock
		// 会与周期性 InitChannelCache 的写锁排队形成死锁。ExtendConfig 由
		// InitChannelCache / filterAbilitiesByConstraints 预先填充。
		// min 为排他下界（须严格大于）、max 为包含上界（须小于等于）。
		if ch.ExtendConfig == nil {
			return true
		}
		if min := ch.ExtendConfig.MinInputTokens; min > 0 && filter.InputTokens <= min {
			return false
		}
		if max := ch.ExtendConfig.MaxInputTokens; max > 0 && filter.InputTokens > max {
			return false
		}
		return true
	case dto.FilterChannelSchedule:
		// 与 FilterInputTokens 相同：只读预填的 ExtendConfig，持锁路径禁止查库。
		// 无扩展配置或无时段规则的渠道全天可用。
		if ch.ExtendConfig == nil {
			return true
		}
		return ch.ExtendConfig.AvailableAt(filter.At)
	case dto.FilterAssetLibraryAccount:
		// Same rule: read the prefilled ExtendConfig only. A channel without
		// one is bound to no account.
		return ch.ExtendConfig != nil && ch.ExtendConfig.AssetLibraryAccountId == filter.AssetLibraryAccountId
	case dto.FilterRequestMedia:
		// Same rule: read the prefilled ExtendConfig only. A channel without
		// one accepts images and videos.
		return !ch.ExtendConfig.RejectsMedia(filter.RequestImage, filter.RequestVideo)
	default:
		return true
	}
}

// providerChannelServes reports a task plugin channel whose plugin relays
// requestPath for modelName through its relay routes, as an Advanced Custom
// channel with those routes would.
func providerChannelServes(ch *Channel, requestPath, modelName string) bool {
	if ch.Type != constant.ChannelTypeTaskPlugin || requestPath == "" {
		return false
	}
	plugin, ok := jsplugin.DefaultRegistry.Get(ch.GetSetting().TaskPluginKey)
	if !ok || !plugin.Meta.HasProviderPart() {
		return false
	}
	_, ok = plugin.Meta.ChannelRelayRoute(ch.GetOtherSettings().PluginRoutes, requestPath, modelName)
	return ok
}

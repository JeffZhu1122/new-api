package model

import (
	"errors"
	"fmt"
	"math/rand"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/logger"
	kitdto "github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
)

var group2model2channels map[string]map[string][]int // enabled channel
var channelsIDM map[int]*Channel                     // all channels include disabled
// channel2advancedCustomConfig caches parsed Advanced Custom (type 58) configs so
// path-aware selection avoids re-parsing JSON per request. Refreshed on full sync.
var channel2advancedCustomConfig map[int]*kitdto.AdvancedCustomConfig
var channelExtendIDM map[int]kitdto.ChannelExtendSettings
var anyInputTokensLimit bool // true when at least one channel configures min_input_tokens or max_input_tokens
var anyChannelRateLimit bool // true when at least one channel configures rpm_limit or tpm_limit
var anyChannelSchedule bool  // true when at least one channel configures an availability schedule
var anyMediaRejection bool   // true when at least one channel rejects requests with images or videos
var channelSyncLock sync.RWMutex

// channelCacheReloadLock runs one channel cache reload at a time, so a reload
// that read the database earlier never publishes over a later one.
var channelCacheReloadLock sync.Mutex

func InitChannelCache() {
	channelCacheReloadLock.Lock()
	defer channelCacheReloadLock.Unlock()
	// 管理端改动渠道后会调用本函数；DB 模式下也要让 min/max_input_tokens 和
	// rpm/tpm_limit 的 TTL 缓存立即失效，否则新保存的配置最长一分钟内不生效
	inputTokensLimitDBCheck.Lock()
	inputTokensLimitDBCheck.expiresAt = time.Time{}
	inputTokensLimitDBCheck.Unlock()
	channelRateLimitDBCheck.Lock()
	channelRateLimitDBCheck.expiresAt = time.Time{}
	channelRateLimitDBCheck.Unlock()
	channelScheduleDBCheck.Lock()
	channelScheduleDBCheck.expiresAt = time.Time{}
	channelScheduleDBCheck.Unlock()
	mediaRejectionDBCheck.Lock()
	mediaRejectionDBCheck.expiresAt = time.Time{}
	mediaRejectionDBCheck.Unlock()
	if !common.MemoryCacheEnabled {
		InvalidatePricingCache()
		rebuildTaskAliasView()
		return
	}
	newChannelId2channel := make(map[int]*Channel)
	newChannel2advancedCustomConfig := make(map[int]*kitdto.AdvancedCustomConfig)
	var channels []*Channel
	DB.Find(&channels)
	for _, channel := range channels {
		newChannelId2channel[channel.Id] = channel
		if channel.Type == constant.ChannelTypeAdvancedCustom {
			if config := channel.GetOtherSettings().AdvancedCustom; config != nil {
				newChannel2advancedCustomConfig[channel.Id] = config
			}
		}
	}
	var extends []*ChannelExtend
	DB.Find(&extends)
	newChannelExtendIDM := make(map[int]kitdto.ChannelExtendSettings, len(extends))
	newAnyInputTokensLimit := false
	newAnyChannelRateLimit := false
	newAnyChannelSchedule := false
	newAnyMediaRejection := false
	for _, extend := range extends {
		settings := extend.ToSettings()
		newChannelExtendIDM[extend.ChannelId] = settings
		if settings.MinInputTokens > 0 || settings.MaxInputTokens > 0 {
			newAnyInputTokensLimit = true
		}
		if settings.RpmLimit > 0 || settings.TpmLimit > 0 {
			newAnyChannelRateLimit = true
		}
		if settings.Schedule != nil {
			newAnyChannelSchedule = true
		}
		if settings.RejectImageInput || settings.RejectVideoInput {
			newAnyMediaRejection = true
		}
		// 预填 ExtendConfig，使 min/max_input_tokens 过滤在持锁的选择路径中
		// 无需再查扩展配置（见 channelMatchesFilter 的死锁说明）
		if ch, ok := newChannelId2channel[extend.ChannelId]; ok {
			ch.ExtendConfig = &settings
		}
	}
	var abilities []*Ability
	DB.Find(&abilities)
	groups := make(map[string]bool)
	for _, ability := range abilities {
		groups[ability.Group] = true
	}
	newGroup2model2channels := make(map[string]map[string][]int)
	for group := range groups {
		newGroup2model2channels[group] = make(map[string][]int)
	}
	for _, channel := range channels {
		if channel.Status != common.ChannelStatusEnabled {
			continue // skip disabled channels
		}
		groups := strings.SplitSeq(channel.Group, ",")
		for group := range groups {
			models := channel.GetModels()
			for _, model := range models {
				if _, ok := newGroup2model2channels[group][model]; !ok {
					newGroup2model2channels[group][model] = make([]int, 0)
				}
				newGroup2model2channels[group][model] = append(newGroup2model2channels[group][model], channel.Id)
			}
		}
	}

	// sort by priority
	for group, model2channels := range newGroup2model2channels {
		for model, channels := range model2channels {
			sort.Slice(channels, func(i, j int) bool {
				return newChannelId2channel[channels[i]].GetPriority() > newChannelId2channel[channels[j]].GetPriority()
			})
			newGroup2model2channels[group][model] = channels
		}
	}

	channelSyncLock.Lock()
	group2model2channels = newGroup2model2channels
	//channelsIDM = newChannelId2channel
	for i, channel := range newChannelId2channel {
		if channel.ChannelInfo.IsMultiKey {
			channel.Keys = channel.GetKeys()
			if channel.ChannelInfo.MultiKeyMode == constant.MultiKeyModePolling {
				if oldChannel, ok := channelsIDM[i]; ok {
					// 存在旧的渠道，如果是多key且轮询，保留轮询索引信息
					if oldChannel.ChannelInfo.IsMultiKey && oldChannel.ChannelInfo.MultiKeyMode == constant.MultiKeyModePolling {
						channel.ChannelInfo.MultiKeyPollingIndex = oldChannel.ChannelInfo.MultiKeyPollingIndex
					}
				}
			}
		}
	}
	channelsIDM = newChannelId2channel
	channel2advancedCustomConfig = newChannel2advancedCustomConfig
	channelExtendIDM = newChannelExtendIDM
	anyInputTokensLimit = newAnyInputTokensLimit
	anyChannelRateLimit = newAnyChannelRateLimit
	anyChannelSchedule = newAnyChannelSchedule
	anyMediaRejection = newAnyMediaRejection
	channelSyncLock.Unlock()
	// Lock ordering: InvalidatePricingCache acquires updatePricingLock, and
	// GetPricing (holding updatePricingLock) nests channelSyncLock.RLock via
	// loadPricingAdvancedCustomConfigs. channelSyncLock MUST be released before
	// invalidating the pricing cache, otherwise the reversed order deadlocks.
	InvalidatePricingCache()
	rebuildTaskAliasView()
	common.SysLog(common.LogText("channels synced from database"))
}

func SyncChannelCache(frequency int) {
	for {
		time.Sleep(time.Duration(frequency) * time.Second)
		common.SysLog(common.LogText("syncing channels from database"))
		InitChannelCache()
	}
}

// GetChannelExtendSettings returns per-channel overrides, falling back to a
// database lookup when the memory cache is disabled.
func GetChannelExtendSettings(channelId int) kitdto.ChannelExtendSettings {
	if !common.MemoryCacheEnabled {
		// DB 在部分单测环境中未初始化；扩展设置是可选覆盖，缺省即继承全局配置
		if DB == nil {
			return kitdto.ChannelExtendSettings{}
		}
		settings, err := GetChannelExtend(channelId)
		if err != nil {
			common.SysLog(fmt.Sprintf("failed to get channel extend: channel_id=%d, error=%v", channelId, err))
			return kitdto.ChannelExtendSettings{}
		}
		return settings
	}
	channelSyncLock.RLock()
	defer channelSyncLock.RUnlock()
	return channelExtendIDM[channelId]
}

var inputTokensLimitDBCheck struct {
	sync.Mutex
	expiresAt time.Time
	value     bool
}

// HasAnyInputTokensLimit reports whether any channel configures
// min_input_tokens or max_input_tokens, so the distributor can skip input
// estimation entirely when the feature is unused. Memory-cache mode reads a
// flag maintained by InitChannelCache; DB mode uses a short-TTL cached count
// (failing open to true on query errors).
func HasAnyInputTokensLimit() bool {
	if common.MemoryCacheEnabled {
		channelSyncLock.RLock()
		defer channelSyncLock.RUnlock()
		return anyInputTokensLimit
	}
	if DB == nil {
		return false
	}
	inputTokensLimitDBCheck.Lock()
	defer inputTokensLimitDBCheck.Unlock()
	if time.Now().Before(inputTokensLimitDBCheck.expiresAt) {
		return inputTokensLimitDBCheck.value
	}
	var count int64
	err := DB.Model(&ChannelExtend{}).Where("min_input_tokens > 0 OR max_input_tokens > 0").Count(&count).Error
	if err != nil {
		common.SysError(fmt.Sprintf("failed to count input tokens limit channels: %v", err))
		return true
	}
	inputTokensLimitDBCheck.value = count > 0
	inputTokensLimitDBCheck.expiresAt = time.Now().Add(time.Minute)
	return inputTokensLimitDBCheck.value
}

var channelRateLimitDBCheck struct {
	sync.Mutex
	expiresAt time.Time
	value     bool
}

// HasAnyChannelRateLimit reports whether any channel configures rpm_limit or
// tpm_limit, so selection and settlement can skip channel rate limiting (and
// its per-request extend lookup in DB mode) when the feature is unused.
// Memory-cache mode reads a flag maintained by InitChannelCache; DB mode uses
// a short-TTL cached count (failing open to true on query errors).
func HasAnyChannelRateLimit() bool {
	if common.MemoryCacheEnabled {
		channelSyncLock.RLock()
		defer channelSyncLock.RUnlock()
		return anyChannelRateLimit
	}
	if DB == nil {
		return false
	}
	channelRateLimitDBCheck.Lock()
	defer channelRateLimitDBCheck.Unlock()
	if time.Now().Before(channelRateLimitDBCheck.expiresAt) {
		return channelRateLimitDBCheck.value
	}
	var count int64
	err := DB.Model(&ChannelExtend{}).Where("rpm_limit > 0 OR tpm_limit > 0").Count(&count).Error
	if err != nil {
		common.SysError(fmt.Sprintf("failed to count channel rate limit channels: %v", err))
		return true
	}
	channelRateLimitDBCheck.value = count > 0
	channelRateLimitDBCheck.expiresAt = time.Now().Add(time.Minute)
	return channelRateLimitDBCheck.value
}

var channelScheduleDBCheck struct {
	sync.Mutex
	expiresAt time.Time
	value     bool
}

// HasAnyChannelSchedule reports whether any channel configures an
// availability schedule, so channel selection can skip the schedule filter
// entirely when the feature is unused. Memory-cache mode reads a flag
// maintained by InitChannelCache; DB mode uses a short-TTL cached count
// (failing open to true on query errors).
func HasAnyChannelSchedule() bool {
	if common.MemoryCacheEnabled {
		channelSyncLock.RLock()
		defer channelSyncLock.RUnlock()
		return anyChannelSchedule
	}
	if DB == nil {
		return false
	}
	channelScheduleDBCheck.Lock()
	defer channelScheduleDBCheck.Unlock()
	if time.Now().Before(channelScheduleDBCheck.expiresAt) {
		return channelScheduleDBCheck.value
	}
	var count int64
	err := DB.Model(&ChannelExtend{}).Where("schedule <> ''").Count(&count).Error
	if err != nil {
		common.SysError(fmt.Sprintf("failed to count channel schedule channels: %v", err))
		return true
	}
	channelScheduleDBCheck.value = count > 0
	channelScheduleDBCheck.expiresAt = time.Now().Add(time.Minute)
	return channelScheduleDBCheck.value
}

var mediaRejectionDBCheck struct {
	sync.Mutex
	expiresAt time.Time
	value     bool
}

// HasAnyMediaRejection reports whether any channel rejects requests with
// images or videos, so channel selection can skip reading the request body
// for them when the feature is unused. Memory-cache mode reads a flag
// maintained by InitChannelCache; DB mode uses a short-TTL cached count
// (failing open to true on query errors).
func HasAnyMediaRejection() bool {
	if common.MemoryCacheEnabled {
		channelSyncLock.RLock()
		defer channelSyncLock.RUnlock()
		return anyMediaRejection
	}
	if DB == nil {
		return false
	}
	mediaRejectionDBCheck.Lock()
	defer mediaRejectionDBCheck.Unlock()
	if time.Now().Before(mediaRejectionDBCheck.expiresAt) {
		return mediaRejectionDBCheck.value
	}
	var count int64
	err := DB.Model(&ChannelExtend{}).Where("reject_image_input = ? OR reject_video_input = ?", true, true).Count(&count).Error
	if err != nil {
		common.SysError(fmt.Sprintf("failed to count media rejecting channels: %v", err))
		return true
	}
	mediaRejectionDBCheck.value = count > 0
	mediaRejectionDBCheck.expiresAt = time.Now().Add(time.Minute)
	return mediaRejectionDBCheck.value
}

func GetRandomSatisfiedChannel(
	group string,
	model string,
	retry int,
	filters []dto.ChannelFilter,
	excludeChannelIds map[int]bool,
) (*Channel, error) {
	// if memory cache is disabled, get channel directly from database
	if !common.MemoryCacheEnabled {
		return GetChannel(group, model, retry, filters, excludeChannelIds)
	}

	channelSyncLock.RLock()
	defer channelSyncLock.RUnlock()

	// First, try to find channels with the exact model name.
	channels, _ := filterCandidateIDs(group2model2channels[group][model], model, filters)

	// If no channels found, try to find channels with the normalized model name.
	if len(channels) == 0 {
		normalizedModel := ratio_setting.RoutingMatchModelName(model)
		channels, _ = filterCandidateIDs(group2model2channels[group][normalizedModel], model, filters)
	}

	if len(channels) == 0 {
		return nil, nil
	}

	if len(excludeChannelIds) > 0 {
		remaining := make([]int, 0, len(channels))
		for _, channelId := range channels {
			if !excludeChannelIds[channelId] {
				remaining = append(remaining, channelId)
			}
		}
		// 所有候选渠道均已失败：返回 nil 让上层报告耗尽或推进下一分组
		if len(remaining) == 0 {
			return nil, nil
		}
		channels = remaining
		// 排除模式下不再按 retry 序号降优先级，直接取剩余渠道中的最高优先级层
		retry = 0
	}

	if len(channels) == 1 {
		if channel, ok := channelsIDM[channels[0]]; ok {
			return channel, nil
		}
		return nil, fmt.Errorf("database consistency error: channel #%d does not exist, please contact the administrator", channels[0])
	}

	uniquePriorities := make(map[int]bool)
	for _, channelId := range channels {
		if channel, ok := channelsIDM[channelId]; ok {
			uniquePriorities[int(channel.GetPriority())] = true
		} else {
			return nil, fmt.Errorf("database consistency error: channel #%d does not exist, please contact the administrator", channelId)
		}
	}
	var sortedUniquePriorities []int
	for priority := range uniquePriorities {
		sortedUniquePriorities = append(sortedUniquePriorities, priority)
	}
	sort.Sort(sort.Reverse(sort.IntSlice(sortedUniquePriorities)))

	if retry >= len(uniquePriorities) {
		retry = len(uniquePriorities) - 1
	}
	targetPriority := int64(sortedUniquePriorities[retry])

	// get the priority for the given retry number
	var targetChannels []*Channel
	for _, channelId := range channels {
		if channel, ok := channelsIDM[channelId]; ok {
			if channel.GetPriority() == targetPriority {
				targetChannels = append(targetChannels, channel)
			}
		} else {
			return nil, fmt.Errorf("database consistency error: channel #%d does not exist, please contact the administrator", channelId)
		}
	}

	if len(targetChannels) == 0 {
		return nil, errors.New(fmt.Sprintf("no channel found, group: %s, model: %s, priority: %d", group, model, targetPriority))
	}

	return PickWeightedChannel(targetChannels)
}

// PickWeightedChannel selects among channels at the same priority. A set
// with only zero weights is distributed uniformly.
func PickWeightedChannel(targetChannels []*Channel) (*Channel, error) {
	if len(targetChannels) == 0 {
		return nil, errors.New("no channel found")
	}
	sumWeight := 0
	for _, channel := range targetChannels {
		sumWeight += channel.GetWeight()
	}
	// smoothing factor and adjustment
	smoothingFactor := 1
	smoothingAdjustment := 0

	if sumWeight == 0 {
		// when all channels have weight 0, set sumWeight to the number of channels and set smoothing adjustment to 100
		// each channel's effective weight = 100
		sumWeight = len(targetChannels) * 100
		smoothingAdjustment = 100
	} else if sumWeight/len(targetChannels) < 10 {
		// when the average weight is less than 10, set smoothing factor to 100
		smoothingFactor = 100
	}

	// Calculate the total weight of all channels up to endIdx
	totalWeight := sumWeight * smoothingFactor

	// Generate a random value in the range [0, totalWeight)
	randomWeight := rand.Intn(totalWeight)

	// Find a channel based on its weight
	for _, channel := range targetChannels {
		randomWeight -= channel.GetWeight()*smoothingFactor + smoothingAdjustment
		if randomWeight < 0 {
			return channel, nil
		}
	}
	// return null if no channel is not found
	return nil, errors.New("channel not found")
}

func CacheGetChannel(id int) (*Channel, error) {
	if !common.MemoryCacheEnabled {
		return GetChannelById(id, true)
	}
	channelSyncLock.RLock()
	defer channelSyncLock.RUnlock()

	c, ok := channelsIDM[id]
	if !ok {
		return nil, fmt.Errorf("channel #%d no longer exists", id)
	}
	return c, nil
}

func CacheGetChannelInfo(id int) (*ChannelInfo, error) {
	if !common.MemoryCacheEnabled {
		channel, err := GetChannelById(id, true)
		if err != nil {
			return nil, err
		}
		return &channel.ChannelInfo, nil
	}
	channelSyncLock.RLock()
	defer channelSyncLock.RUnlock()

	c, ok := channelsIDM[id]
	if !ok {
		return nil, fmt.Errorf("channel #%d no longer exists", id)
	}
	return &c.ChannelInfo, nil
}

func CacheUpdateChannelStatus(id int, status int) {
	if !common.MemoryCacheEnabled {
		return
	}
	channelSyncLock.Lock()
	defer channelSyncLock.Unlock()
	if channel, ok := channelsIDM[id]; ok {
		channel.Status = status
	}
	if status != common.ChannelStatusEnabled {
		// delete the channel from group2model2channels
		for group, model2channels := range group2model2channels {
			for model, channels := range model2channels {
				for i, channelId := range channels {
					if channelId == id {
						// remove the channel from the slice
						group2model2channels[group][model] = append(channels[:i], channels[i+1:]...)
						break
					}
				}
			}
		}
	}
}

func CacheUpdateChannel(channel *Channel) {
	if !common.MemoryCacheEnabled {
		return
	}
	channelSyncLock.Lock()
	if channel == nil {
		channelSyncLock.Unlock()
		return
	}

	if channelsIDM == nil {
		channelsIDM = make(map[int]*Channel)
	}
	if oldChannel, ok := channelsIDM[channel.Id]; ok {
		logger.LogDebug(nil, "CacheUpdateChannel before: id=%d, name=%s, status=%d, polling_index=%d", channel.Id, channel.Name, channel.Status, oldChannel.ChannelInfo.MultiKeyPollingIndex)
	}
	channelsIDM[channel.Id] = channel
	if channel2advancedCustomConfig == nil {
		channel2advancedCustomConfig = make(map[int]*kitdto.AdvancedCustomConfig)
	}
	delete(channel2advancedCustomConfig, channel.Id)
	if channel.Type == constant.ChannelTypeAdvancedCustom {
		if config := channel.GetOtherSettings().AdvancedCustom; config != nil {
			channel2advancedCustomConfig[channel.Id] = config
		}
	}
	logger.LogDebug(nil, "CacheUpdateChannel after: id=%d, name=%s, status=%d, polling_index=%d", channel.Id, channel.Name, channel.Status, channel.ChannelInfo.MultiKeyPollingIndex)
	// Lock ordering: do NOT hold channelSyncLock while calling
	// InvalidatePricingCache. GetPricing acquires updatePricingLock first and then
	// channelSyncLock.RLock (via loadPricingAdvancedCustomConfigs); acquiring
	// updatePricingLock while holding channelSyncLock would be an AB-BA deadlock.
	channelSyncLock.Unlock()
	InvalidatePricingCache()
}

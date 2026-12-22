package service

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	kitdto "github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCacheGetRandomSatisfiedChannelSkipsExcludedChannels(t *testing.T) {
	db := setupChannelSelectAutoGroupsTest(t)
	const modelName = "exclude-runtime-model"
	createChannelSelectAutoGroupsChannel(t, db, 2301, "default", modelName)
	createChannelSelectAutoGroupsChannel(t, db, 2302, "default", modelName)
	model.InitChannelCache()

	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	common.SetContextKey(ctx, constant.ContextKeyUserGroup, "default")

	retry := 1
	param := &RetryParam{
		Ctx:         ctx,
		TokenGroup:  "default",
		ModelName:   modelName,
		RequestPath: "/v1/chat/completions",
		Retry:       &retry,
	}
	param.AddFailedChannel(2301)

	channel, selectedGroup, err := CacheGetRandomSatisfiedChannel(param)
	require.NoError(t, err)
	require.NotNil(t, channel)
	assert.Equal(t, 2302, channel.Id)
	assert.Equal(t, "default", selectedGroup)

	// 所有渠道均已失败：返回 nil 渠道且无错误，由上层报告耗尽
	param.AddFailedChannel(2302)
	channel, _, err = CacheGetRandomSatisfiedChannel(param)
	require.NoError(t, err)
	assert.Nil(t, channel)
}

func TestCacheGetRandomSatisfiedChannelExclusionAdvancesAutoGroup(t *testing.T) {
	db := setupChannelSelectAutoGroupsTest(t)
	const modelName = "exclude-auto-group-model"
	createChannelSelectAutoGroupsChannel(t, db, 2401, "vip", modelName)
	createChannelSelectAutoGroupsChannel(t, db, 2402, "default", modelName)
	model.InitChannelCache()

	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	common.SetContextKey(ctx, constant.ContextKeyUserGroup, "default")
	common.SetContextKey(ctx, constant.ContextKeyTokenAutoGroups, []string{"vip", "default"})
	common.SetContextKey(ctx, constant.ContextKeyTokenCrossGroupRetry, true)

	retry := 0
	param := &RetryParam{
		Ctx:         ctx,
		TokenGroup:  "auto",
		ModelName:   modelName,
		RequestPath: "/v1/chat/completions",
		Retry:       &retry,
	}
	param.AddFailedChannel(2401)

	channel, selectedGroup, err := CacheGetRandomSatisfiedChannel(param)
	require.NoError(t, err)
	require.NotNil(t, channel)
	assert.Equal(t, 2402, channel.Id)
	assert.Equal(t, "default", selectedGroup)
}

// scheduleSelectContext 构造一个带请求时刻的选路上下文；SelectChannelForRequest
// 以 ContextKeyRequestStartTime 作为时段判定时刻。
func scheduleSelectContext(at time.Time) *gin.Context {
	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", nil)
	common.SetContextKey(ctx, constant.ContextKeyUserGroup, "default")
	common.SetContextKey(ctx, constant.ContextKeyRequestStartTime, at)
	return ctx
}

func scheduleRetryParam(ctx *gin.Context, modelName string) *RetryParam {
	return &RetryParam{Ctx: ctx, TokenGroup: "default", ModelName: modelName, RequestPath: "/v1/chat/completions", Retry: common.GetPointer(0)}
}

// 2026-09-30 为周三；渠道只在周三 09:00-18:00（上海）可用
var wednesdayDaytime = &kitdto.ChannelSchedule{Timezone: "Asia/Shanghai", Windows: []kitdto.ChannelScheduleWindow{{Days: []int{3}, Start: "09:00", End: "18:00"}}}

var (
	wednesdayEvening = time.Date(2026, time.September, 30, 12, 0, 0, 0, time.UTC) // 20:00 上海
	wednesdayMorning = time.Date(2026, time.September, 30, 2, 0, 0, 0, time.UTC)  // 10:00 上海
)

func TestSelectChannelForRequestSkipsChannelsOutsideSchedule(t *testing.T) {
	db := setupChannelSelectAutoGroupsTest(t)
	require.NoError(t, db.AutoMigrate(&model.ChannelExtend{}))
	const modelName = "schedule-runtime-model"
	createChannelSelectAutoGroupsChannel(t, db, 2601, "default", modelName)
	createChannelSelectAutoGroupsChannel(t, db, 2602, "default", modelName)
	require.NoError(t, model.UpsertChannelExtend(db, 2601, kitdto.ChannelExtendSettings{Schedule: wednesdayDaytime}))
	model.InitChannelCache()

	// 时段外：只能选到没有时段限制的 2602
	for range 20 {
		ctx := scheduleSelectContext(wednesdayEvening)
		channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
		require.Nil(t, selectErr)
		require.NotNil(t, channel)
		assert.Equal(t, 2602, channel.Id)
	}

	// 时段内：两个渠道都参与随机选择
	seen := make(map[int]bool)
	for range 40 {
		ctx := scheduleSelectContext(wednesdayMorning)
		channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
		require.Nil(t, selectErr)
		require.NotNil(t, channel)
		seen[channel.Id] = true
	}
	assert.Equal(t, map[int]bool{2601: true, 2602: true}, seen)

	// 同一请求多次选路（重试）只挂一次时段过滤器
	ctx := scheduleSelectContext(wednesdayEvening)
	for range 3 {
		_, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
		require.Nil(t, selectErr)
	}
	scheduleFilters := 0
	for _, filter := range GetChannelConstraints(ctx).Filters {
		if filter.Kind == dto.FilterChannelSchedule {
			scheduleFilters++
		}
	}
	assert.Equal(t, 1, scheduleFilters)
}

func TestSelectChannelForRequestPinnedChannelOutsideSchedule(t *testing.T) {
	db := setupChannelSelectAutoGroupsTest(t)
	require.NoError(t, db.AutoMigrate(&model.ChannelExtend{}))
	const modelName = "schedule-pinned-model"
	createChannelSelectAutoGroupsChannel(t, db, 2701, "default", modelName)
	require.NoError(t, model.UpsertChannelExtend(db, 2701, kitdto.ChannelExtendSettings{Schedule: wednesdayDaytime}))
	model.InitChannelCache()

	// 令牌指定渠道在时段外：视同渠道不可用
	ctx := scheduleSelectContext(wednesdayEvening)
	GetChannelConstraints(ctx).AddPin(dto.ChannelPin{ChannelId: 2701, Source: dto.PinSourceToken, Rank: dto.PinRankToken, RetryMode: dto.PinRetrySingleAttempt})
	channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
	require.NotNil(t, selectErr)
	assert.Nil(t, channel)
	assert.Equal(t, http.StatusForbidden, selectErr.StatusCode)
	assert.Equal(t, i18n.MsgDistributorChannelDisabled, selectErr.MessageID)

	// 任务轮询固定回原渠道：不受时段限制
	ctx = scheduleSelectContext(wednesdayEvening)
	GetChannelConstraints(ctx).AddPin(dto.ChannelPin{ChannelId: 2701, Source: dto.PinSourceOriginTask, Rank: dto.PinRankOriginTask, RetryMode: dto.PinRetrySameChannel})
	channel, _, selectErr = SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
	require.Nil(t, selectErr)
	require.NotNil(t, channel)
	assert.Equal(t, 2701, channel.Id)

	// 时段内的令牌指定渠道照常可用
	ctx = scheduleSelectContext(wednesdayMorning)
	GetChannelConstraints(ctx).AddPin(dto.ChannelPin{ChannelId: 2701, Source: dto.PinSourceToken, Rank: dto.PinRankToken, RetryMode: dto.PinRetrySingleAttempt})
	channel, _, selectErr = SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
	require.Nil(t, selectErr)
	require.NotNil(t, channel)
	assert.Equal(t, 2701, channel.Id)
}

// Requests using asset library assets only select channels bound to the
// assets' account, with and without the channel memory cache (the DB-direct
// path reloads the chosen channel without its channel_extend settings).
func TestSelectChannelForRequestKeepsAssetLibraryAccountChannels(t *testing.T) {
	for _, memoryCache := range []bool{true, false} {
		t.Run(map[bool]string{true: "memory cache", false: "database"}[memoryCache], func(t *testing.T) {
			db := setupChannelSelectAutoGroupsTest(t)
			require.NoError(t, db.AutoMigrate(&model.ChannelExtend{}))
			common.MemoryCacheEnabled = memoryCache
			const modelName = "asset-library-model"
			createChannelSelectAutoGroupsChannel(t, db, 2701, "default", modelName)
			createChannelSelectAutoGroupsChannel(t, db, 2702, "default", modelName)
			require.NoError(t, model.UpsertChannelExtend(db, 2701, kitdto.ChannelExtendSettings{AssetLibraryAccountId: 7}))
			model.InitChannelCache()
			selectFor := func(accountId int) (*model.Channel, *ChannelSelectError) {
				ctx := scheduleSelectContext(wednesdayMorning)
				GetChannelConstraints(ctx).AddFilter(dto.ChannelFilter{Kind: dto.FilterAssetLibraryAccount, AssetLibraryAccountId: accountId})
				channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
				return channel, selectErr
			}

			for range 20 {
				channel, selectErr := selectFor(7)
				require.Nil(t, selectErr)
				require.NotNil(t, channel)
				assert.Equal(t, 2701, channel.Id)
			}
			channel, selectErr := selectFor(8)
			assert.Nil(t, channel)
			require.NotNil(t, selectErr)
			assert.True(t, selectErr.NoAvailableChannel)
		})
	}
}

const (
	mediaImageBody = `{"messages":[{"role":"user","content":[{"type":"text","text":"hi"},{"type":"image_url","image_url":{"url":"https://example.com/cat.png"}}]}]}`
	mediaTextBody  = `{"messages":[{"role":"user","content":"hi"}]}`
)

// mediaSelectContext is a chat completions request carrying body, with the
// given request headers.
func mediaSelectContext(body string, headers map[string]string) *gin.Context {
	ctx := scheduleSelectContext(wednesdayMorning)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(body))
	ctx.Request.Header.Set("Content-Type", "application/json")
	for name, value := range headers {
		ctx.Request.Header.Set(name, value)
	}
	return ctx
}

// A request with an image skips the channel that rejects images, from the
// first selection through its retries; a pinned channel that rejects it
// fails with the generic no-available-channel error. Both cache modes: the
// database mode reloads pinned channels without their channel_extend row.
func TestSelectChannelForRequestSkipsChannelsRejectingMedia(t *testing.T) {
	for _, memoryCache := range []bool{true, false} {
		t.Run(map[bool]string{true: "memory cache", false: "database"}[memoryCache], func(t *testing.T) {
			db := setupChannelSelectAutoGroupsTest(t)
			require.NoError(t, db.AutoMigrate(&model.ChannelExtend{}))
			common.MemoryCacheEnabled = memoryCache
			const modelName = "media-runtime-model"
			createChannelSelectAutoGroupsChannel(t, db, 2801, "default", modelName)
			createChannelSelectAutoGroupsChannel(t, db, 2802, "default", modelName)
			require.NoError(t, model.UpsertChannelExtend(db, 2801, kitdto.ChannelExtendSettings{RejectImageInput: true}))
			model.InitChannelCache()

			for range 20 {
				ctx := mediaSelectContext(mediaImageBody, nil)
				channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
				require.Nil(t, selectErr)
				require.NotNil(t, channel)
				assert.Equal(t, 2802, channel.Id)
			}
			seen := make(map[int]bool)
			for range 40 {
				ctx := mediaSelectContext(mediaTextBody, nil)
				channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
				require.Nil(t, selectErr)
				require.NotNil(t, channel)
				seen[channel.Id] = true
			}
			assert.Equal(t, map[int]bool{2801: true, 2802: true}, seen)

			// Retries reuse the filter attached by the first selection.
			ctx := mediaSelectContext(mediaImageBody, nil)
			for range 3 {
				_, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
				require.Nil(t, selectErr)
			}
			mediaFilters := 0
			for _, filter := range GetChannelConstraints(ctx).Filters {
				if filter.Kind == dto.FilterRequestMedia {
					mediaFilters++
				}
			}
			assert.Equal(t, 1, mediaFilters)
			retry := scheduleRetryParam(ctx, modelName)
			retry.AddFailedChannel(2802)
			channel, _, err := CacheGetRandomSatisfiedChannel(retry)
			require.NoError(t, err)
			assert.Nil(t, channel)

			pin := dto.ChannelPin{ChannelId: 2801, Source: dto.PinSourceToken, Rank: dto.PinRankToken, RetryMode: dto.PinRetrySingleAttempt}
			ctx = mediaSelectContext(mediaImageBody, nil)
			GetChannelConstraints(ctx).AddPin(pin)
			channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
			assert.Nil(t, channel)
			require.NotNil(t, selectErr)
			// Same status as the unpinned path: the request is valid, the channel just refuses it.
			assert.Equal(t, http.StatusServiceUnavailable, selectErr.StatusCode)
			assert.Equal(t, types.ErrorCodeModelNotFound, selectErr.Code)
			assert.Equal(t, i18n.MsgDistributorNoAvailableChannel, selectErr.MessageID)
			assert.Equal(t, dto.FilterRequestMedia, selectErr.FilterKind)

			ctx = mediaSelectContext(mediaTextBody, nil)
			GetChannelConstraints(ctx).AddPin(pin)
			channel, _, selectErr = SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
			require.Nil(t, selectErr)
			assert.Equal(t, 2801, channel.Id)
		})
	}
}

// A session bound to a channel that rejects images keeps it for text. An image
// request goes to another channel and drops the binding (kept when
// keep_on_channel_disabled is on); its success then binds the session to the
// channel that served it. A strict session fails instead of moving.
func TestSelectChannelForRequestMediaWithSessionAffinity(t *testing.T) {
	for _, memoryCache := range []bool{true, false} {
		t.Run(map[bool]string{true: "memory cache", false: "database"}[memoryCache], func(t *testing.T) {
			db := setupChannelSelectAutoGroupsTest(t)
			require.NoError(t, db.AutoMigrate(&model.ChannelExtend{}))
			common.MemoryCacheEnabled = memoryCache
			const modelName = "media-affinity-model"
			createChannelSelectAutoGroupsChannel(t, db, 2901, "default", modelName)
			createChannelSelectAutoGroupsChannel(t, db, 2902, "default", modelName)
			require.NoError(t, model.UpsertChannelExtend(db, 2901, kitdto.ChannelExtendSettings{RejectImageInput: true}))
			model.InitChannelCache()

			setting := operation_setting.GetChannelAffinitySetting()
			previous := *setting
			t.Cleanup(func() { *setting = previous })
			rule := operation_setting.ChannelAffinityRule{
				Name: "media-session", ModelRegex: []string{"^" + modelName + "$"},
				KeySources:  []operation_setting.ChannelAffinityKeySource{{Type: "request_header", Key: "X-Session"}},
				SessionMode: "inherit", IncludeRuleName: true,
			}
			encoded, err := common.Marshal([]operation_setting.ChannelAffinityRule{rule})
			require.NoError(t, err)
			useAffinity := func(mode string, keep bool) {
				snapshot, err := model.BuildRequestPolicy(map[string]string{
					"channel_affinity_setting.enabled":                  "true",
					"channel_affinity_setting.session_mode":             mode,
					"channel_affinity_setting.keep_on_channel_disabled": fmt.Sprint(keep),
					"channel_affinity_setting.rules":                    string(encoded),
				})
				require.NoError(t, err)
				*setting = snapshot.Affinity
			}
			session := strings.ReplaceAll(t.Name(), "/", "-")
			cacheKey := buildChannelAffinityCacheKeySuffix(rule, modelName, "default", session)
			cache := getChannelAffinityCache()
			t.Cleanup(func() { _, _ = cache.DeleteMany([]string{cacheKey}) })
			bind := func(channelID int) { require.NoError(t, cache.SetWithTTL(cacheKey, channelID, time.Minute)) }
			bound := func() (int, bool) {
				channelID, found, err := cache.Get(cacheKey)
				require.NoError(t, err)
				return channelID, found
			}
			selectFor := func(body string) (*gin.Context, *model.Channel, *ChannelSelectError) {
				ctx := mediaSelectContext(body, map[string]string{"X-Session": session})
				channel, _, selectErr := SelectChannelForRequest(ctx, modelName, scheduleRetryParam(ctx, modelName))
				return ctx, channel, selectErr
			}

			useAffinity("prefer", false)
			bind(2901)
			_, channel, selectErr := selectFor(mediaTextBody)
			require.Nil(t, selectErr)
			assert.Equal(t, 2901, channel.Id, "text keeps the bound channel")
			ctx, channel, selectErr := selectFor(mediaImageBody)
			require.Nil(t, selectErr)
			assert.Equal(t, 2902, channel.Id)
			_, found := bound()
			assert.False(t, found, "the binding to the rejecting channel is dropped")
			ctx.Set("channel_id", channel.Id)
			RecordChannelAffinity(ctx, channel.Id)
			channelID, found := bound()
			require.True(t, found)
			assert.Equal(t, 2902, channelID)
			_, channel, selectErr = selectFor(mediaTextBody)
			require.Nil(t, selectErr)
			assert.Equal(t, 2902, channel.Id, "the session moved with the image request")

			useAffinity("prefer", true)
			bind(2901)
			_, channel, selectErr = selectFor(mediaImageBody)
			require.Nil(t, selectErr)
			assert.Equal(t, 2902, channel.Id)
			channelID, found = bound()
			require.True(t, found)
			assert.Equal(t, 2901, channelID, "keep_on_channel_disabled keeps the binding")

			useAffinity("strict", false)
			bind(2901)
			_, channel, selectErr = selectFor(mediaImageBody)
			assert.Nil(t, channel)
			require.NotNil(t, selectErr)
			assert.Equal(t, "strict_session_binding_unavailable", selectErr.Message)
			bind(2901)
			_, channel, selectErr = selectFor(mediaTextBody)
			require.Nil(t, selectErr)
			assert.Equal(t, 2901, channel.Id)
		})
	}
}

// With the auto group, a group whose channels all reject the request's image
// is passed over on the first attempt and the next group serves it.
func TestSelectChannelForRequestMediaAcrossAutoGroups(t *testing.T) {
	db := setupChannelSelectAutoGroupsTest(t)
	require.NoError(t, db.AutoMigrate(&model.ChannelExtend{}))
	const modelName = "media-auto-model"
	createChannelSelectAutoGroupsChannel(t, db, 3001, "vip", modelName)
	createChannelSelectAutoGroupsChannel(t, db, 3002, "default", modelName)
	require.NoError(t, model.UpsertChannelExtend(db, 3001, kitdto.ChannelExtendSettings{RejectImageInput: true}))
	model.InitChannelCache()
	selectFor := func(body string) (*gin.Context, *model.Channel) {
		ctx := mediaSelectContext(body, nil)
		common.SetContextKey(ctx, constant.ContextKeyTokenAutoGroups, []string{"vip", "default"})
		retry := scheduleRetryParam(ctx, modelName)
		retry.TokenGroup = "auto"
		channel, _, selectErr := SelectChannelForRequest(ctx, modelName, retry)
		require.Nil(t, selectErr)
		require.NotNil(t, channel)
		return ctx, channel
	}

	ctx, channel := selectFor(mediaImageBody)
	assert.Equal(t, 3002, channel.Id)
	assert.Equal(t, "default", common.GetContextKeyString(ctx, constant.ContextKeyAutoGroup))
	ctx, channel = selectFor(mediaTextBody)
	assert.Equal(t, 3001, channel.Id)
	assert.Equal(t, "vip", common.GetContextKeyString(ctx, constant.ContextKeyAutoGroup))
}

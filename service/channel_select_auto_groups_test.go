package service

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func setupChannelSelectAutoGroupsTest(t *testing.T) *gorm.DB {
	t.Helper()

	originalDB := model.DB
	originalMemoryCacheEnabled := common.MemoryCacheEnabled
	originalRetryTimes := common.RetryTimes
	originalAutoGroups := setting.AutoGroups2JsonString()
	originalUsableGroups := setting.UserUsableGroups2JSONString()
	originalGroupRatios := ratio_setting.GroupRatio2JSONString()
	originalMaxTokenAutoGroups := setting.GetMaxTokenAutoGroups()

	dsn := fmt.Sprintf("file:%s?mode=memory&cache=shared", strings.ReplaceAll(t.Name(), "/", "_"))
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.Channel{}, &model.Ability{}))
	model.DB = db
	common.MemoryCacheEnabled = true
	common.RetryTimes = 0

	require.NoError(t, setting.UpdateAutoGroupsByJsonString(`[]`))
	require.NoError(t, setting.UpdateUserUsableGroupsByJSONString(`{"default":"Default","vip":"VIP"}`))
	require.NoError(t, ratio_setting.UpdateGroupRatioByJSONString(`{"default":1,"vip":2}`))
	require.NoError(t, setting.UpdateMaxTokenAutoGroups("2"))

	t.Cleanup(func() {
		model.DB = originalDB
		common.MemoryCacheEnabled = originalMemoryCacheEnabled
		common.RetryTimes = originalRetryTimes
		require.NoError(t, setting.UpdateAutoGroupsByJsonString(originalAutoGroups))
		require.NoError(t, setting.UpdateUserUsableGroupsByJSONString(originalUsableGroups))
		require.NoError(t, ratio_setting.UpdateGroupRatioByJSONString(originalGroupRatios))
		require.NoError(t, setting.UpdateMaxTokenAutoGroups(fmt.Sprintf("%d", originalMaxTokenAutoGroups)))

		if originalMemoryCacheEnabled && originalDB != nil &&
			originalDB.Migrator().HasTable(&model.Channel{}) && originalDB.Migrator().HasTable(&model.Ability{}) {
			model.InitChannelCache()
		}
		sqlDB, err := db.DB()
		if err == nil {
			require.NoError(t, sqlDB.Close())
		}
	})

	return db
}

func createChannelSelectAutoGroupsChannel(t *testing.T, db *gorm.DB, id int, group, modelName string) {
	t.Helper()
	priority := int64(0)
	weight := uint(100)
	require.NoError(t, db.Create(&model.Channel{
		Id:       id,
		Type:     constant.ChannelTypeOpenAI,
		Key:      fmt.Sprintf("key-%d", id),
		Status:   common.ChannelStatusEnabled,
		Name:     fmt.Sprintf("channel-%d", id),
		Weight:   &weight,
		Models:   modelName,
		Group:    group,
		Priority: &priority,
	}).Error)
	require.NoError(t, db.Create(&model.Ability{
		Group:     group,
		Model:     modelName,
		ChannelId: id,
		Enabled:   true,
		Priority:  &priority,
		Weight:    weight,
	}).Error)
}

func TestCacheGetRandomSatisfiedChannelUsesTokenAutoGroupsWhenGlobalAutoIsEmpty(t *testing.T) {
	db := setupChannelSelectAutoGroupsTest(t)
	const modelName = "auto-groups-runtime-model"
	createChannelSelectAutoGroupsChannel(t, db, 2101, "vip", modelName)
	createChannelSelectAutoGroupsChannel(t, db, 2102, "default", modelName)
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

	first, selectedGroup, err := CacheGetRandomSatisfiedChannel(param)
	require.NoError(t, err)
	require.NotNil(t, first)
	assert.Equal(t, 2101, first.Id)
	assert.Equal(t, "vip", selectedGroup)
	assert.Equal(t, "vip", common.GetContextKeyString(ctx, constant.ContextKeyAutoGroup))
	assert.Empty(t, setting.GetAutoGroups(), "the selection must not depend on the global Auto list")

	param.IncreaseRetry()
	second, selectedGroup, err := CacheGetRandomSatisfiedChannel(param)
	require.NoError(t, err)
	require.NotNil(t, second)
	assert.Equal(t, 2102, second.Id)
	assert.Equal(t, "default", selectedGroup)
	assert.Equal(t, "default", common.GetContextKeyString(ctx, constant.ContextKeyAutoGroup))
}

// A pin names the channel, not a way around the key's groups: the request may
// use the channel only through a group that offers the model there. Reading a
// task that already exists consumes no model and always reaches its channel.
func TestSelectChannelForRequestPinnedChannelNeedsTheTokenGroup(t *testing.T) {
	require.NoError(t, i18n.Init())
	const modelName = "pinned-group-model"
	for _, memoryCache := range []bool{true, false} {
		t.Run(fmt.Sprintf("memory cache=%t", memoryCache), func(t *testing.T) {
			db := setupChannelSelectAutoGroupsTest(t)
			common.MemoryCacheEnabled = memoryCache
			createChannelSelectAutoGroupsChannel(t, db, 2901, "default", modelName)
			createChannelSelectAutoGroupsChannel(t, db, 2902, "vip", modelName)
			model.InitChannelCache()

			for _, pin := range []dto.ChannelPin{
				{Source: dto.PinSourceToken, Rank: dto.PinRankToken, RetryMode: dto.PinRetrySingleAttempt},
				{Source: dto.PinSourceOriginTask, Rank: dto.PinRankOriginTask, RetryMode: dto.PinRetrySameChannel},
			} {
				for _, tc := range []struct {
					name, group, model string
					autoGroups         []string
					channelID          int
					existingTask       bool
					wantGroup          string
				}{
					{name: "own group", group: "default", model: modelName, channelID: 2901, wantGroup: "default"},
					{name: "other group", group: "default", model: modelName, channelID: 2902},
					{name: "model the channel does not offer", group: "default", model: "another-model", channelID: 2901},
					{name: "later group of the key", group: "auto", autoGroups: []string{"default", "vip"}, model: modelName, channelID: 2902, wantGroup: "vip"},
					{name: "no group of the key", group: "auto", autoGroups: []string{"default"}, model: modelName, channelID: 2902},
					{name: "existing task", group: "default", channelID: 2902, existingTask: true},
				} {
					t.Run(fmt.Sprintf("%s/%s", pin.Source, tc.name), func(t *testing.T) {
						ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
						ctx.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", nil)
						common.SetContextKey(ctx, constant.ContextKeyUserGroup, "default")
						common.SetContextKey(ctx, constant.ContextKeyUsingGroup, tc.group)
						if tc.autoGroups != nil {
							common.SetContextKey(ctx, constant.ContextKeyTokenAutoGroups, tc.autoGroups)
						}
						pin.ChannelId = tc.channelID
						GetChannelConstraints(ctx).AddPin(pin)
						channel, group, selectErr := SelectChannelForRequest(ctx, tc.model, &RetryParam{
							Ctx: ctx, TokenGroup: tc.group, ModelName: tc.model, ExistingTask: tc.existingTask,
						})
						if tc.wantGroup == "" && !tc.existingTask {
							assert.Nil(t, channel)
							require.NotNil(t, selectErr)
							// The same answer as an unpinned request without a channel.
							assert.Equal(t, http.StatusServiceUnavailable, selectErr.StatusCode)
							assert.Equal(t, types.ErrorCodeModelNotFound, selectErr.Code)
							assert.Equal(t, i18n.MsgDistributorNoAvailableChannel, selectErr.MessageID)
							return
						}
						require.Nil(t, selectErr)
						require.NotNil(t, channel)
						assert.Equal(t, tc.channelID, channel.Id)
						assert.Equal(t, tc.wantGroup, group)
						// Billing takes the ratio of the group the channel was reached through.
						autoGroup, set := common.GetContextKey(ctx, constant.ContextKeyAutoGroup)
						assert.Equal(t, tc.group == "auto", set)
						if set {
							assert.Equal(t, tc.wantGroup, autoGroup)
						}
					})
				}
			}
		})
	}
}

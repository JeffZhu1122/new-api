package controller

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func getAsUser(t *testing.T, handler gin.HandlerFunc, userId int, url string, out any) {
	t.Helper()
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, url, nil)
	c.Set("id", userId)
	handler(c)
	require.Equal(t, http.StatusOK, recorder.Code)
	require.NoError(t, common.Unmarshal(recorder.Body.Bytes(), out))
	// Neither endpoint may hand out key material.
	assert.NotContains(t, recorder.Body.String(), "secret-")
}

func TestUserOverviewDatabaseMatrix(t *testing.T) {
	const owner, other, empty = 2, 3, 4
	const hour, day = int64(3600), int64(86400)
	for _, dialect := range []struct{ kind, env string }{{"sqlite", ""}, {"mysql", "TEST_MYSQL_DSN"}, {"postgres", "TEST_POSTGRES_DSN"}} {
		t.Run(dialect.kind, func(t *testing.T) {
			if dialect.env != "" && os.Getenv(dialect.env) == "" {
				t.Skip("set " + dialect.env + " to run this database")
			}
			db := modelManagementDB(t, dialect.kind, os.Getenv(dialect.env))
			require.NoError(t, db.AutoMigrate(&model.QuotaData{}, &model.Token{}, &model.Task{}, &model.Log{}, &model.SubscriptionPlan{}, &model.UserSubscription{}))
			previousExport := common.DataExportEnabled
			common.DataExportEnabled = true
			t.Cleanup(func() { common.DataExportEnabled = previousExport })

			now := common.GetTimestamp()
			start := now/hour*hour - 23*hour
			require.NoError(t, db.Create(&[]model.QuotaData{
				{UserID: owner, ModelName: "a", CreatedAt: start, TokenID: 1, Quota: 2_000_000_000, Count: 2, TokenUsed: 10},
				// The same hour and model through another key and channel.
				{UserID: owner, ModelName: "a", CreatedAt: start, TokenID: 2, ChannelID: 9, Quota: 2_000_000_000, Count: 1, TokenUsed: 5},
				{UserID: owner, ModelName: "b", CreatedAt: start + hour, TokenID: 7, Quota: 100, Count: 4, TokenUsed: 1},
				{UserID: owner, ModelName: "a", CreatedAt: start - hour, TokenID: 1, Quota: 50, Count: 1, TokenUsed: 2},
				{UserID: owner, ModelName: "a", CreatedAt: start - 3*day, TokenID: 1, Quota: 9, Count: 9, TokenUsed: 9},
				{UserID: other, ModelName: "c", CreatedAt: start, TokenID: 8, Quota: 777, Count: 7, TokenUsed: 7},
			}).Error)
			for i, token := range []model.Token{
				{Name: "main", Status: common.TokenStatusEnabled, ExpiredTime: -1, UnlimitedQuota: true},
				{Name: "expiring", Status: common.TokenStatusEnabled, ExpiredTime: now + 3*day, RemainQuota: 100},
				{Name: "low", Status: common.TokenStatusEnabled, ExpiredTime: -1, RemainQuota: 5, UsedQuota: 95},
				{Name: "ended", Status: common.TokenStatusEnabled, ExpiredTime: now - day, RemainQuota: 100},
				{Name: "long gone", Status: common.TokenStatusExpired, ExpiredTime: now - 60*day, RemainQuota: 100},
				{Name: "switched off", Status: common.TokenStatusDisabled, ExpiredTime: now + day, RemainQuota: 0},
			} {
				token.Id, token.UserId, token.Key = i+1, owner, fmt.Sprintf("secret-%d", i)
				require.NoError(t, db.Create(&token).Error)
			}
			require.NoError(t, db.Create(&model.Token{Id: 8, UserId: other, Key: "secret-other", Name: "foreign", Status: common.TokenStatusExhausted, AccessedTime: now}).Error)
			for i, status := range []model.TaskStatus{model.TaskStatusQueued, model.TaskStatusInProgress, model.TaskStatusSuccess, model.TaskStatusFailure} {
				require.NoError(t, db.Create(&model.Task{TaskID: fmt.Sprint("t", i), UserId: owner, Status: status, CreatedAt: now, Data: []byte("{}")}).Error)
			}
			require.NoError(t, db.Create(&model.Task{TaskID: "older", UserId: owner, Status: model.TaskStatusSuccess, CreatedAt: start - 1, Data: []byte("{}")}).Error)
			require.NoError(t, db.Create(&model.Task{TaskID: "foreign", UserId: other, Status: model.TaskStatusSuccess, CreatedAt: now, Data: []byte("{}")}).Error)
			require.NoError(t, db.Create(&model.SubscriptionPlan{Id: 1, Title: "Pro"}).Error)
			// Plans are cached by ID across databases and other tests.
			model.InvalidateSubscriptionPlanCache(1)
			t.Cleanup(func() { model.InvalidateSubscriptionPlanCache(1) })
			require.NoError(t, db.Create(&[]model.UserSubscription{
				{UserId: owner, PlanId: 1, AmountTotal: 100, AmountUsed: 40, Status: "active", EndTime: now + day, NextResetTime: now + hour},
				{UserId: owner, PlanId: 1, Status: "active", EndTime: now - day},
				{UserId: other, PlanId: 1, Status: "active", EndTime: now + day},
			}).Error)

			type response struct {
				Success bool
				Data    model.UserOverview
			}
			url := fmt.Sprintf("/api/data/overview/self?start_timestamp=%d&end_timestamp=%d", start, now)
			var got response
			getAsUser(t, GetUserOverview, owner, url, &got)
			require.True(t, got.Success)
			require.NotNil(t, got.Data.Usage)
			assert.Equal(t, model.OverviewUsage{
				Total:    model.UsageTotals{Quota: 4_000_000_100, Count: 7, TokenUsed: 16},
				Previous: model.UsageTotals{Quota: 50, Count: 1, TokenUsed: 2},
				Trend: []model.UsagePoint{
					{CreatedAt: start, UsageTotals: model.UsageTotals{Quota: 4_000_000_000, Count: 3, TokenUsed: 15}},
					{CreatedAt: start + hour, UsageTotals: model.UsageTotals{Quota: 100, Count: 4, TokenUsed: 1}},
				},
				Models: []model.ModelUsage{
					{ModelName: "a", UsageTotals: model.UsageTotals{Quota: 4_000_000_000, Count: 3, TokenUsed: 15}},
					{ModelName: "b", UsageTotals: model.UsageTotals{Quota: 100, Count: 4, TokenUsed: 1}},
				},
			}, *got.Data.Usage)
			assert.Equal(t, model.OverviewKeys{
				Total: 6, Usable: 3,
				Attention: []model.KeyAttention{
					{Id: 4, Name: "ended", Reason: model.KeyAttentionExpired, ExpiredTime: now - day, RemainQuota: 100},
					{Id: 3, Name: "low", Reason: model.KeyAttentionLowQuota, ExpiredTime: -1, RemainQuota: 5},
					{Id: 2, Name: "expiring", Reason: model.KeyAttentionExpiring, ExpiredTime: now + 3*day, RemainQuota: 100},
				},
				// Key 7 was deleted, so its usage has no name to list.
				Top: []model.KeyUsage{{Id: 1, Name: "main", Quota: 2_000_000_000, Count: 2}, {Id: 2, Name: "expiring", Quota: 2_000_000_000, Count: 1}},
			}, got.Data.Keys)
			assert.Equal(t, model.OverviewTasks{Running: 2, Succeeded: 1, Failed: 1}, got.Data.Tasks)
			require.Len(t, got.Data.Subscriptions, 1)
			assert.Equal(t, "Pro", got.Data.Subscriptions[0].Title)
			assert.EqualValues(t, 40, got.Data.Subscriptions[0].AmountUsed)

			// An account without any activity gets zeros and empty lists.
			got = response{}
			getAsUser(t, GetUserOverview, empty, url, &got)
			require.True(t, got.Success)
			assert.Equal(t, &model.OverviewUsage{Trend: []model.UsagePoint{}, Models: []model.ModelUsage{}}, got.Data.Usage)
			assert.Equal(t, model.OverviewKeys{Attention: []model.KeyAttention{}, Top: []model.KeyUsage{}}, got.Data.Keys)

			// Without data collection there is no usage to report, not zero usage.
			common.DataExportEnabled = false
			got = response{}
			getAsUser(t, GetUserOverview, owner, url, &got)
			require.True(t, got.Success)
			assert.Nil(t, got.Data.Usage)
			assert.Equal(t, 6, got.Data.Keys.Total)

			for _, invalid := range []string{
				"start_timestamp=1",
				fmt.Sprintf("start_timestamp=%d&end_timestamp=%d", now, now-1),
				fmt.Sprintf("start_timestamp=%d&end_timestamp=%d", now-4000*day, now),
			} {
				rejected := response{}
				getAsUser(t, GetUserOverview, owner, "/api/data/overview/self?"+invalid, &rejected)
				assert.False(t, rejected.Success, invalid)
			}

			for i := range 8 {
				logType := model.LogTypeConsume
				if i == 7 {
					logType = model.LogTypeError
				}
				require.NoError(t, db.Create(&model.Log{UserId: owner, Type: logType, CreatedAt: now, ModelName: fmt.Sprint("m", i), ChannelName: "upstream", Other: `{"admin_info":{"use_channel":["1"]}}`}).Error)
			}
			require.NoError(t, db.Create(&[]model.Log{
				{UserId: owner, Type: model.LogTypeTopup, CreatedAt: now, ModelName: "top-up"},
				{UserId: owner, Type: model.LogTypeConsume, CreatedAt: now - 4000*day, ModelName: "too old"},
				{UserId: other, Type: model.LogTypeConsume, CreatedAt: now, ModelName: "foreign"},
			}).Error)
			var recent struct {
				Success bool
				Data    []model.Log
			}
			getAsUser(t, GetRecentUserLogs, owner, "/api/log/self/recent", &recent)
			require.True(t, recent.Success)
			names := make([]string, 0, len(recent.Data))
			for _, log := range recent.Data {
				names = append(names, log.ModelName)
				assert.NotContains(t, log.Other, "admin_info")
			}
			assert.Equal(t, []string{"m7", "m6", "m5", "m4", "m3", "m2"}, names)
		})
	}
}

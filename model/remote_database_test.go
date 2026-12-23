package model

import (
	"context"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"sync/atomic"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func setForTest[T any](t *testing.T, target *T, value T) {
	t.Helper()
	old := *target
	*target = value
	t.Cleanup(func() { *target = old })
}

func hasSubscriptionForTest(t *testing.T, userID int) (active bool, cached bool) {
	t.Helper()
	active, cached, err := HasActiveUserSubscription(userID)
	require.NoError(t, err)
	return active, cached
}

func TestHasActiveUserSubscriptionRemembersOnlyTheAbsence(t *testing.T) {
	truncateTables(t)
	server := useUserCacheMiniRedis(t)
	const userID = 7101

	// Off by default: every call reads the database.
	setForTest(t, &common.SubscriptionCheckCacheTTL, 0)
	for range 2 {
		active, cached := hasSubscriptionForTest(t, userID)
		assert.False(t, active)
		assert.False(t, cached)
	}

	common.SubscriptionCheckCacheTTL = 60
	active, cached := hasSubscriptionForTest(t, userID)
	assert.False(t, active)
	assert.False(t, cached, "the first answer comes from the database")

	// Bought in another region: this Redis hears nothing of it until the
	// remembered answer runs out.
	subscription := &UserSubscription{UserId: userID, Status: "active", EndTime: common.GetTimestamp() + 3600}
	require.NoError(t, DB.Create(subscription).Error)
	active, cached = hasSubscriptionForTest(t, userID)
	assert.False(t, active)
	assert.True(t, cached)
	server.FastForward(61 * time.Second)
	active, cached = hasSubscriptionForTest(t, userID)
	assert.True(t, active)
	assert.False(t, cached)

	// An active subscription is never remembered, so its end counts at once.
	require.NoError(t, DB.Delete(subscription).Error)
	active, cached = hasSubscriptionForTest(t, userID)
	assert.False(t, active)
	assert.False(t, cached)

	// Redis being down falls back to the database.
	server.Close()
	active, cached = hasSubscriptionForTest(t, userID)
	assert.False(t, active)
	assert.False(t, cached)
}

func TestNewSubscriptionReplacesRememberedAbsence(t *testing.T) {
	// Creating a subscription reads the database clock beside its transaction,
	// which the one connection of the shared test database cannot serve.
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "subscriptions.db")+"?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)"), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	setForTest(t, &DB, db)
	setForTest(t, &LOG_DB, db)
	t.Cleanup(func() { _ = sqlDB.Close() })
	require.NoError(t, db.AutoMigrate(&User{}, &Log{}, &TopUp{}, &SubscriptionPlan{}, &SubscriptionOrder{}, &UserSubscription{}))

	for i, tc := range []struct {
		name string
		buy  func(t *testing.T, userID int, planID int)
	}{
		{name: "paid order", buy: func(t *testing.T, userID int, planID int) {
			insertSubscriptionOrderForPaymentGuardTest(t, "absence-order", userID, planID, PaymentProviderStripe)
			require.NoError(t, CompleteSubscriptionOrder("absence-order", "", PaymentProviderStripe, ""))
		}},
		{name: "wallet purchase", buy: func(t *testing.T, userID int, planID int) {
			require.NoError(t, PurchaseSubscriptionWithBalance(userID, planID))
		}},
		{name: "granted by an administrator", buy: func(t *testing.T, userID int, planID int) {
			_, err := AdminBindSubscription(userID, planID, "")
			require.NoError(t, err)
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			useUserCacheMiniRedis(t)
			setForTest(t, &common.SubscriptionCheckCacheTTL, 60)
			userID, planID := 7110+i, 7110+i
			name := "absence" + strconv.Itoa(i)
			require.NoError(t, DB.Create(&User{Id: userID, Username: name, AffCode: name, Quota: 100_000_000, Status: common.UserStatusEnabled}).Error)
			insertSubscriptionPlanForPaymentGuardTest(t, planID)
			t.Cleanup(func() { InvalidateSubscriptionPlanCache(planID) })

			hasSubscriptionForTest(t, userID)
			_, cached := hasSubscriptionForTest(t, userID)
			require.True(t, cached)

			tc.buy(t, userID, planID)

			active, cached := hasSubscriptionForTest(t, userID)
			assert.True(t, active)
			assert.False(t, cached)
		})
	}
}

func recordConsumeLogForTest(userID int) {
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set(common.RequestIdKey, "consume-log-"+strconv.Itoa(userID))
	c.Set("username", "remote")
	RecordConsumeLog(c, userID, RecordConsumeLogParams{ModelName: "m", Quota: 42, Other: NewLogOther()})
}

func countConsumeLogsForTest(t *testing.T, userID int) int64 {
	t.Helper()
	var count int64
	require.NoError(t, LOG_DB.Model(&Log{}).Where("user_id = ? AND quota = 42 AND username = 'remote'", userID).Count(&count).Error)
	return count
}

func TestRecordConsumeLogInTheBackground(t *testing.T) {
	truncateTables(t)

	setForTest(t, &common.AsyncConsumeLogEnabled, false)
	recordConsumeLogForTest(7201)
	assert.EqualValues(t, 1, countConsumeLogsForTest(t, 7201), "by default the log is stored before the request ends")

	common.AsyncConsumeLogEnabled = true
	release := make(chan struct{})
	const hold = "test:hold_log"
	require.NoError(t, LOG_DB.Callback().Create().Before("gorm:begin_transaction").Register(hold, func(tx *gorm.DB) {
		if tx.Statement.Table == "logs" {
			<-release
		}
	}))
	t.Cleanup(func() { require.NoError(t, LOG_DB.Callback().Create().Remove(hold)) })

	returned := make(chan struct{})
	go func() {
		recordConsumeLogForTest(7202)
		close(returned)
	}()
	select {
	case <-returned:
	case <-time.After(5 * time.Second):
		close(release)
		t.Fatal("the request waited for its log")
	}

	// A shutdown waits for the logs still being written, within its deadline.
	expired, cancel := context.WithCancel(context.Background())
	cancel()
	assert.Error(t, WaitForConsumeLogs(expired))
	close(release)
	require.NoError(t, WaitForConsumeLogs(context.Background()))
	assert.EqualValues(t, 1, countConsumeLogsForTest(t, 7202))
}

func TestBatchUpdateWritesConcurrently(t *testing.T) {
	truncateTables(t)
	setForTest(t, &common.BatchUpdateEnabled, true)
	setForTest(t, &common.BatchUpdateConcurrency, 4)
	const users = 12
	for i := range users {
		require.NoError(t, DB.Create(&User{Id: 7300 + i, Username: "batch" + strconv.Itoa(i), AffCode: "batch" + strconv.Itoa(i), Quota: 1000}).Error)
		addNewRecord(BatchUpdateTypeUserQuota, 7300+i, -10-i)
		addNewRecord(BatchUpdateTypeUsedQuota, 7300+i, 10+i)
		addNewRecord(BatchUpdateTypeRequestCount, 7300+i, 1)
	}

	// The first two writes only go on once both have started.
	var started atomic.Int32
	both := make(chan struct{})
	const barrier = "test:barrier"
	require.NoError(t, DB.Callback().Update().Before("gorm:begin_transaction").Register(barrier, func(tx *gorm.DB) {
		if started.Add(1) == 2 {
			close(both)
		}
		select {
		case <-both:
		case <-time.After(5 * time.Second):
			assert.Fail(t, "the writes ran one after another")
		}
	}))
	t.Cleanup(func() { require.NoError(t, DB.Callback().Update().Remove(barrier)) })

	FlushBatchUpdates()

	for i := range users {
		var user User
		require.NoError(t, DB.First(&user, 7300+i).Error)
		assert.Equal(t, 990-i, user.Quota)
		assert.Equal(t, 10+i, user.UsedQuota)
		assert.Equal(t, 1, user.RequestCount)
	}
}

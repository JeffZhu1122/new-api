package model

import (
	"cmp"
	"slices"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

const (
	overviewTopModels      = 5
	overviewTopKeys        = 3
	overviewKeyAttention   = 5
	overviewKeyWatchWindow = int64(7 * 24 * 60 * 60)
	// A key with less than this share of its quota left is about to run out.
	overviewLowQuotaShare = 0.1

	RecentUserLogCount = 6
)

// UsageTotals sums a stretch of a user's usage.
type UsageTotals struct {
	Quota     int64 `json:"quota"`
	Count     int64 `json:"count"`
	TokenUsed int64 `json:"token_used"`
}

type UsagePoint struct {
	CreatedAt int64 `json:"created_at"`
	UsageTotals
}

type ModelUsage struct {
	ModelName string `json:"model_name"`
	UsageTotals
}

// OverviewUsage is what a user spent in a time range. Trend has one point per
// hour with usage; Models lists the costliest models only.
type OverviewUsage struct {
	Total    UsageTotals  `json:"total"`
	Previous UsageTotals  `json:"previous"`
	Trend    []UsagePoint `json:"trend"`
	Models   []ModelUsage `json:"models"`
}

type KeyAttentionReason string

const (
	KeyAttentionExpired   KeyAttentionReason = "expired"
	KeyAttentionExhausted KeyAttentionReason = "exhausted"
	KeyAttentionExpiring  KeyAttentionReason = "expiring"
	KeyAttentionLowQuota  KeyAttentionReason = "low_quota"
)

// KeyAttention names an API key that just stopped working or soon will.
type KeyAttention struct {
	Id          int                `json:"id"`
	Name        string             `json:"name"`
	Reason      KeyAttentionReason `json:"reason"`
	ExpiredTime int64              `json:"expired_time"`
	RemainQuota int                `json:"remain_quota"`
}

type KeyUsage struct {
	Id    int    `json:"id"`
	Name  string `json:"name"`
	Quota int64  `json:"quota"`
	Count int64  `json:"count"`
}

type OverviewKeys struct {
	Total     int            `json:"total"`
	Usable    int            `json:"usable"`
	Attention []KeyAttention `json:"attention"`
	Top       []KeyUsage     `json:"top"`
}

type OverviewTasks struct {
	Running   int64 `json:"running"`
	Succeeded int64 `json:"succeeded"`
	Failed    int64 `json:"failed"`
}

type OverviewSubscription struct {
	Id            int    `json:"id"`
	Title         string `json:"title"`
	AmountTotal   int64  `json:"amount_total"`
	AmountUsed    int64  `json:"amount_used"`
	EndTime       int64  `json:"end_time"`
	NextResetTime int64  `json:"next_reset_time"`
}

// UserOverview summarizes one user's account for the console's first page.
// Usage is nil while the site does not collect usage data.
type UserOverview struct {
	Usage         *OverviewUsage         `json:"usage"`
	Keys          OverviewKeys           `json:"keys"`
	Tasks         OverviewTasks          `json:"tasks"`
	Subscriptions []OverviewSubscription `json:"subscriptions"`
}

const usageTotalsColumns = "COALESCE(SUM(quota), 0) AS quota, COALESCE(SUM(count), 0) AS count, COALESCE(SUM(token_used), 0) AS token_used"

// GetUserOverview reads the overview of userId between start and end, both
// inclusive. The previous totals cover the same length of time before start.
func GetUserOverview(userId int, start int64, end int64) (*UserOverview, error) {
	overview := &UserOverview{Subscriptions: []OverviewSubscription{}}
	var keyUsage []KeyUsage
	if common.DataExportEnabled {
		usage, err := getOverviewUsage(userId, start, end)
		if err != nil {
			return nil, err
		}
		overview.Usage = usage
		err = userUsageBetween(userId, start, end).Where("token_id > 0").
			Select("token_id AS id, " + usageTotalsColumns).Group("token_id").
			Find(&keyUsage).Error
		if err != nil {
			return nil, err
		}
	}

	var err error
	if overview.Keys, err = getOverviewKeys(userId, keyUsage); err != nil {
		return nil, err
	}

	var statuses []struct {
		Status TaskStatus
		Total  int64
	}
	err = DB.Model(&Task{}).Select("status, COUNT(*) AS total").
		Where("user_id = ? AND created_at >= ? AND created_at <= ?", userId, start, end).
		Group("status").Find(&statuses).Error
	if err != nil {
		return nil, err
	}
	for _, status := range statuses {
		switch status.Status {
		case TaskStatusSuccess:
			overview.Tasks.Succeeded += status.Total
		case TaskStatusFailure:
			overview.Tasks.Failed += status.Total
		default:
			overview.Tasks.Running += status.Total
		}
	}

	subscriptions, err := GetAllActiveUserSubscriptions(userId)
	if err != nil {
		return nil, err
	}
	for _, summary := range subscriptions {
		subscription := summary.Subscription
		item := OverviewSubscription{
			Id:            subscription.Id,
			AmountTotal:   subscription.AmountTotal,
			AmountUsed:    subscription.AmountUsed,
			EndTime:       subscription.EndTime,
			NextResetTime: subscription.NextResetTime,
		}
		// A plan may be gone while subscriptions to it still run.
		if plan, err := GetSubscriptionPlanById(subscription.PlanId); err == nil {
			item.Title = plan.Title
		}
		overview.Subscriptions = append(overview.Subscriptions, item)
	}
	return overview, nil
}

func userUsageBetween(userId int, start int64, end int64) *gorm.DB {
	return DB.Table("quota_data").Where("user_id = ? AND created_at >= ? AND created_at <= ?", userId, start, end)
}

func getOverviewUsage(userId int, start int64, end int64) (*OverviewUsage, error) {
	usage := &OverviewUsage{Trend: []UsagePoint{}, Models: []ModelUsage{}}
	err := userUsageBetween(userId, start, end).
		Select("created_at, " + usageTotalsColumns).
		Group("created_at").Order("created_at").Find(&usage.Trend).Error
	if err != nil {
		return nil, err
	}
	for _, point := range usage.Trend {
		usage.Total.Quota += point.Quota
		usage.Total.Count += point.Count
		usage.Total.TokenUsed += point.TokenUsed
	}
	err = userUsageBetween(userId, start-(end-start)-1, start-1).
		Select(usageTotalsColumns).Take(&usage.Previous).Error
	if err != nil {
		return nil, err
	}
	err = userUsageBetween(userId, start, end).
		Select("model_name, " + usageTotalsColumns).Group("model_name").
		Order("quota DESC, count DESC, model_name").Limit(overviewTopModels).
		Find(&usage.Models).Error
	return usage, err
}

func getOverviewKeys(userId int, usage []KeyUsage) (OverviewKeys, error) {
	keys := OverviewKeys{Attention: []KeyAttention{}, Top: []KeyUsage{}}
	var tokens []Token
	err := DB.Select("id, name, status, expired_time, accessed_time, remain_quota, used_quota, unlimited_quota").
		Where("user_id = ?", userId).Order("id DESC").Find(&tokens).Error
	if err != nil {
		return keys, err
	}
	keys.Total = len(tokens)
	names := make(map[int]string, len(tokens))
	now := common.GetTimestamp()
	for i := range tokens {
		token := &tokens[i]
		names[token.Id] = token.Name
		// Someone switched this key off on purpose.
		if token.Status == common.TokenStatusDisabled {
			continue
		}
		reason, usable := keyAttention(token, now)
		if usable {
			keys.Usable++
		}
		if reason != "" {
			keys.Attention = append(keys.Attention, KeyAttention{
				Id: token.Id, Name: token.Name, Reason: reason,
				ExpiredTime: token.ExpiredTime, RemainQuota: token.RemainQuota,
			})
		}
	}
	// Keys that already stopped come before keys that soon will.
	slices.SortStableFunc(keys.Attention, func(a, b KeyAttention) int {
		return cmp.Compare(keyAttentionRank(a.Reason), keyAttentionRank(b.Reason))
	})
	keys.Attention = keys.Attention[:min(len(keys.Attention), overviewKeyAttention)]

	slices.SortFunc(usage, func(a, b KeyUsage) int {
		return cmp.Or(cmp.Compare(b.Quota, a.Quota), cmp.Compare(b.Count, a.Count), cmp.Compare(a.Id, b.Id))
	})
	for _, item := range usage {
		if len(keys.Top) == overviewTopKeys {
			break
		}
		// Usage of deleted keys has no name left to show.
		if name, ok := names[item.Id]; ok {
			item.Name = name
			keys.Top = append(keys.Top, item)
		}
	}
	return keys, nil
}

func keyAttentionRank(reason KeyAttentionReason) int {
	if reason == KeyAttentionExpired || reason == KeyAttentionExhausted {
		return 0
	}
	return 1
}

// keyAttention tells whether a key that was not switched off still works, and
// why its owner should look at it. Keys that stopped long ago are left alone.
func keyAttention(token *Token, now int64) (reason KeyAttentionReason, usable bool) {
	expires := token.ExpiredTime > 0
	if token.Status == common.TokenStatusExpired || (expires && token.ExpiredTime <= now) {
		if expires && now-token.ExpiredTime <= overviewKeyWatchWindow {
			return KeyAttentionExpired, false
		}
		return "", false
	}
	if !token.UnlimitedQuota && token.RemainQuota <= 0 || token.Status == common.TokenStatusExhausted {
		if now-token.AccessedTime <= overviewKeyWatchWindow {
			return KeyAttentionExhausted, false
		}
		return "", false
	}
	if expires && token.ExpiredTime-now <= overviewKeyWatchWindow {
		return KeyAttentionExpiring, true
	}
	if !token.UnlimitedQuota {
		granted := float64(token.RemainQuota) + float64(max(token.UsedQuota, 0))
		if float64(token.RemainQuota) < granted*overviewLowQuotaShare {
			return KeyAttentionLowQuota, true
		}
	}
	return "", true
}

// GetRecentUserLogs returns a user's latest requests since start, billed or
// failed, newest first and shaped like the user log list.
func GetRecentUserLogs(userId int, start int64) ([]*Log, error) {
	order := "logs.id desc"
	if common.UsingLogDatabase(common.DatabaseTypeClickHouse) {
		order = clickHouseLogOrder("logs.")
	}
	logs := []*Log{}
	err := LOG_DB.Where("logs.user_id = ? AND logs.created_at >= ? AND logs.type IN ?", userId, start, []int{LogTypeConsume, LogTypeError}).
		Order(order).Limit(RecentUserLogCount).Find(&logs).Error
	if err != nil {
		common.SysError(common.LogText("failed to search user logs: %s", err.Error()))
		return nil, common.NewMessage("Failed to query logs")
	}
	formatUserLogs(logs, 0)
	return logs, nil
}

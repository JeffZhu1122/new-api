package controller

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/oauth"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/asset_library_setting"
	"github.com/QuantumNous/new-api/setting/console_setting"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/system_setting"

	"github.com/gin-gonic/gin"
	"golang.org/x/sync/semaphore"
)

// GetSystemUpdateSource tells administrators which version runs, since when,
// and where their browser looks for new releases. The address stays out of the
// scripts every visitor can download.
func GetSystemUpdateSource(c *gin.Context) {
	common.ApiSuccess(c, gin.H{
		"version":      common.Version,
		"start_time":   common.StartTime,
		"releases_url": "https://api.github.com/repos/QuantumNous/new-api/releases?per_page=100",
	})
}

func TestStatus(c *gin.Context) {
	err := model.PingDB()
	if err != nil {
		writeAccountStatusError(c, http.StatusServiceUnavailable, "Database connection failed")
		return
	}
	// 获取HTTP统计信息
	httpStats := middleware.GetStats()
	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"message":    "Server is running",
		"http_stats": httpStats,
	})
	return
}

// mayReadHiddenStatus reports whether a request gets an answer from the hidden
// /api/status: one marked by the site's own pages (ownPageHeaders in
// web/src/lib/http-client.ts), or the container health check, which asks
// localhost directly. Anyone can copy the mark. It keeps the endpoint out of
// sight and does not protect what it returns.
func mayReadHiddenStatus(c *gin.Context) bool {
	if c.GetHeader("X-Requested-With") == "XMLHttpRequest" {
		return true
	}
	if c.GetHeader("X-Forwarded-For") != "" || c.GetHeader("X-Real-IP") != "" || !net.ParseIP(c.RemoteIP()).IsLoopback() {
		return false
	}
	host := (&url.URL{Host: c.Request.Host}).Hostname()
	return host == "localhost" || net.ParseIP(host).IsLoopback()
}

func GetStatus(c *gin.Context) {
	hidden := system_setting.GetInterfaceSettings().StatusAPIHidden
	if hidden && !mayReadHiddenStatus(c) {
		RelayNotFound(c)
		return
	}

	cs := console_setting.GetConsoleSetting()
	passkeySetting := system_setting.PasskeySettingsSnapshot()
	common.OptionMapRWMutex.RLock()
	defer common.OptionMapRWMutex.RUnlock()

	legalSetting := system_setting.GetLegalSettings()

	data := gin.H{
		"version":                     common.Version,
		"start_time":                  common.StartTime,
		"email_verification":          common.EmailVerificationEnabled,
		"github_oauth":                common.GitHubOAuthEnabled,
		"github_client_id":            common.GitHubClientId,
		"discord_oauth":               system_setting.GetDiscordSettings().Enabled,
		"discord_client_id":           system_setting.GetDiscordSettings().ClientId,
		"linuxdo_oauth":               common.LinuxDOOAuthEnabled,
		"linuxdo_client_id":           common.LinuxDOClientId,
		"linuxdo_minimum_trust_level": common.LinuxDOMinimumTrustLevel,
		"telegram_oauth":              common.TelegramOAuthEnabled,
		"telegram_oauth_configured":   oauth.TelegramConfigurationError() == nil,
		"telegram_bot_name":           common.TelegramBotName,
		"theme":                       "default",
		"system_name":                 common.SystemName,
		"logo":                        common.Logo,
		"footer_html":                 common.Footer,
		"wechat_qrcode":               common.WeChatAccountQRCodeImageURL,
		"wechat_login":                common.WeChatAuthEnabled,
		"server_address":              system_setting.ServerAddressFor(c.Request.Host),
		"turnstile_check":             common.TurnstileCheckEnabled,
		"turnstile_site_key":          common.TurnstileSiteKey,
		"docs_link":                   operation_setting.GetGeneralSetting().DocsLink,
		"quota_per_unit":              common.QuotaPerUnit,
		// 兼容旧前端：保留 display_in_currency，同时提供新的 quota_display_type
		"display_in_currency":           operation_setting.IsCurrencyDisplay(),
		"quota_display_type":            operation_setting.GetQuotaDisplayType(),
		"custom_currency_symbol":        operation_setting.GetGeneralSetting().CustomCurrencySymbol,
		"custom_currency_exchange_rate": operation_setting.GetGeneralSetting().CustomCurrencyExchangeRate,
		"enable_batch_update":           common.BatchUpdateEnabled,
		"enable_drawing":                common.DrawingEnabled,
		"enable_task":                   common.TaskEnabled,
		"asset_library_enabled":         asset_library_setting.GetSetting().Enabled,
		"enable_data_export":            common.DataExportEnabled,
		"data_export_default_time":      common.DataExportDefaultTime,
		"default_collapse_sidebar":      common.DefaultCollapseSidebar,
		"mj_notify_enabled":             setting.MjNotifyEnabled,
		"chats":                         setting.Chats,
		"demo_site_enabled":             operation_setting.DemoSiteEnabled,
		"self_use_mode_enabled":         operation_setting.SelfUseModeEnabled,
		"register_enabled":              common.RegisterEnabled,
		"password_login_enabled":        common.PasswordLoginEnabled,
		"password_register_enabled":     common.PasswordRegisterEnabled,
		"default_use_auto_group":        setting.DefaultUseAutoGroup,

		"password_login_encryption_enabled": common.PasswordLoginEncryptionEnabled,

		"usd_exchange_rate": operation_setting.USDExchangeRate,
		"price":             operation_setting.Price,
		"stripe_unit_price": setting.StripeUnitPrice,

		// 面板启用开关
		"api_info_enabled":      cs.ApiInfoEnabled,
		"uptime_kuma_enabled":   cs.UptimeKumaEnabled,
		"announcements_enabled": cs.AnnouncementsEnabled,
		"faq_enabled":           cs.FAQEnabled,

		// 模块管理配置
		"HeaderNavModules":    common.OptionMap["HeaderNavModules"],
		"SidebarModulesAdmin": common.OptionMap["SidebarModulesAdmin"],

		"oidc_enabled":                system_setting.GetOIDCSettings().Enabled,
		"oidc_client_id":              system_setting.GetOIDCSettings().ClientId,
		"oidc_authorization_endpoint": system_setting.GetOIDCSettings().AuthorizationEndpoint,
		"oidc_display_name":           system_setting.GetOIDCSettings().GetEffectiveDisplayName(),
		"passkey_login":               passkeySetting.Enabled,
		"passkey_display_name":        passkeySetting.RPDisplayName,
		"passkey_rp_id":               passkeySetting.EffectiveRPID(),
		"passkey_rp_ids":              passkeySetting.RelyingPartyIDs(),
		"passkey_allow_insecure":      passkeySetting.AllowInsecureOrigin,
		"passkey_user_verification":   passkeySetting.UserVerification,
		"passkey_attachment":          passkeySetting.AttachmentPreference,
		"setup":                       constant.Setup,
		"user_agreement_enabled":      legalSetting.UserAgreement != "",
		"privacy_policy_enabled":      legalSetting.PrivacyPolicy != "",
		"checkin_enabled":             operation_setting.GetCheckinSetting().Enabled,
		"log_export_enabled":          operation_setting.GetLogSetting().UserExportEnabled,
		"log_max_range_days":          operation_setting.GetLogSetting().MaxRangeDays,
		"quota_remind_enabled":        common.QuotaRemindEnabled,
		"quota_remind_threshold":      common.QuotaRemindThreshold,

		"interface_default_language": system_setting.GetInterfaceSettings().DefaultLanguage,
		"chinese_disabled":           system_setting.IsChineseDisabled(),
		"chinese_disabled_by_env":    common.ChineseDisabledByEnv,
		"home_page_style":            system_setting.EffectiveHomePageStyle(),
		"page_layout":                system_setting.EffectivePageLayout(),
		"home_page_disabled":         system_setting.GetInterfaceSettings().HomePageDisabled,
		"home_page_link":             system_setting.GetInterfaceSettings().HomePageLink,
	}

	// Administrators read these from GetSystemUpdateSource instead.
	if hidden {
		delete(data, "version")
		delete(data, "start_time")
	}

	// Providers that go to a default callback address have to be told to come
	// back to this one.
	if address, ok := system_setting.ExtraServerAddressFor(c.Request.Host); ok {
		data["extra_server_address"] = address
	}

	// 根据启用状态注入可选内容
	if cs.ApiInfoEnabled {
		data["api_info"] = console_setting.GetApiInfo()
	}
	if cs.AnnouncementsEnabled {
		data["announcements"] = console_setting.GetAnnouncements()
	}
	if cs.FAQEnabled {
		data["faq"] = console_setting.GetFAQ()
	}

	// Add enabled custom OAuth providers
	customProviders := oauth.GetEnabledCustomProviders()
	if len(customProviders) > 0 {
		type CustomOAuthInfo struct {
			Id                    int    `json:"id"`
			Name                  string `json:"name"`
			Slug                  string `json:"slug"`
			Icon                  string `json:"icon"`
			ClientId              string `json:"client_id"`
			AuthorizationEndpoint string `json:"authorization_endpoint"`
			Scopes                string `json:"scopes"`
		}
		providersInfo := make([]CustomOAuthInfo, 0, len(customProviders))
		for _, p := range customProviders {
			config := p.GetConfig()
			providersInfo = append(providersInfo, CustomOAuthInfo{
				Id:                    config.Id,
				Name:                  config.Name,
				Slug:                  config.Slug,
				Icon:                  config.Icon,
				ClientId:              config.ClientId,
				AuthorizationEndpoint: config.AuthorizationEndpoint,
				Scopes:                config.Scopes,
			})
		}
		data["custom_oauth_providers"] = providersInfo
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data":    data,
	})
	return
}

func GetNotice(c *gin.Context) {
	common.OptionMapRWMutex.RLock()
	notice := common.OptionMap["Notice"]
	common.OptionMapRWMutex.RUnlock()
	serveRevalidatedJSON(c, notice)
}

func GetAbout(c *gin.Context) {
	common.OptionMapRWMutex.RLock()
	about := common.OptionMap["About"]
	common.OptionMapRWMutex.RUnlock()
	serveRevalidatedJSON(c, about)
}

func GetUserAgreement(c *gin.Context) {
	serveRevalidatedJSON(c, system_setting.GetLegalSettings().UserAgreement)
}

func GetPrivacyPolicy(c *gin.Context) {
	serveRevalidatedJSON(c, system_setting.GetLegalSettings().PrivacyPolicy)
}

func GetMidjourney(c *gin.Context) {
	common.OptionMapRWMutex.RLock()
	defer common.OptionMapRWMutex.RUnlock()
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data":    common.OptionMap["Midjourney"],
	})
	return
}

func GetHomePageContent(c *gin.Context) {
	common.OptionMapRWMutex.RLock()
	homePageContent := common.OptionMap["HomePageContent"]
	common.OptionMapRWMutex.RUnlock()
	serveRevalidatedJSON(c, homePageContent)
}

// Limit anonymous email work independently of the per-IP request limits.
const maxAccountEmails = 32

var accountEmailSlots = semaphore.NewWeighted(maxAccountEmails)

// WaitForAccountEmails drains accepted work after HTTP shutdown, before the DB closes.
func WaitForAccountEmails(ctx context.Context) error {
	if err := accountEmailSlots.Acquire(ctx, maxAccountEmails); err != nil {
		return err
	}
	accountEmailSlots.Release(maxAccountEmails)
	return nil
}

// Keep both the account lookup and provider latency out of the HTTP response.
// Never pass a pooled Gin context or the original request to the worker.
func dispatchAccountEmail(c *gin.Context, email string, deliver func(email, lang, requestID string)) {
	lang, requestID := i18n.StatedLang(c), c.GetString(common.RequestIdKey)
	if !accountEmailSlots.TryAcquire(1) {
		common.ApiErrorStatus(c, http.StatusServiceUnavailable, common.NewMessage("Please try again later."))
		return
	}
	go func() {
		defer accountEmailSlots.Release(1)
		defer func() {
			if recover() != nil {
				common.SysError(common.LogText("Account email worker panicked (request %s)", requestID))
			}
		}()
		deliver(email, lang, requestID)
	}()
	c.JSON(http.StatusOK, gin.H{"success": true, "message": ""})
}

// takeMailboxMail spends one mail of purpose to email and answers the request
// when the mailbox has had its share for now.
func takeMailboxMail(c *gin.Context, purpose string, email string) bool {
	allowed, retryAfter := service.TakeMailboxMail(c.Request.Context(), purpose, email)
	if allowed {
		return true
	}
	common.SysLog(common.LogText("mail request refused: the mailbox is over its limit (purpose: %s, ip: %s)", purpose, c.ClientIP()))
	c.Header("Retry-After", strconv.FormatInt(retryAfter, 10))
	common.ApiErrorStatus(c, http.StatusTooManyRequests, common.NewMessage("Too many requests for this email address. Please wait {{seconds}} seconds and try again.", map[string]any{"seconds": retryAfter}))
	return false
}

func SendEmailVerification(c *gin.Context) {
	requireEmail, err := passwordRegistrationPolicy()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !requireEmail {
		common.ApiErrorT(c, "Email verification for registration is disabled")
		return
	}
	email, err := service.ValidateAccountEmail(c.Query("email"))
	if err != nil {
		writeSecurityOperationError(c, err)
		return
	}
	if !takeMailboxMail(c, common.EmailVerificationPurpose, email) {
		return
	}
	dispatchAccountEmail(c, email, deliverRegistrationEmail)
}

// deliverRegistrationEmail mails a registration code. An address that
// already has an account gets a code like any other, so this anonymous
// endpoint does not say which addresses are registered; registration refuses
// the address once the code proves the mailbox.
func deliverRegistrationEmail(email, lang, requestID string) {
	// Registration may have closed while the request waited for delivery.
	if requireEmail, err := passwordRegistrationPolicy(); err != nil || !requireEmail {
		return
	}
	common.OptionMapRWMutex.RLock()
	systemName := map[string]any{"SystemName": common.SystemName}
	common.OptionMapRWMutex.RUnlock()
	code := common.GenerateVerificationCode(6)
	// The address may not belong to an account yet, so the mail follows the
	// request language.
	subject := i18n.Translate(lang, i18n.MsgEmailVerificationSubject, systemName)
	content := fmt.Sprintf("<p>%s</p><p>%s</p><p>%s</p>",
		i18n.Translate(lang, i18n.MsgEmailVerificationGreeting, systemName),
		i18n.Translate(lang, i18n.MsgEmailVerificationCode, map[string]any{"Code": code}),
		i18n.Translate(lang, i18n.MsgEmailVerificationValidity, map[string]any{"Minutes": common.VerificationValidMinutes}))
	// A code that could not be stored would only mail a dead code.
	if err := common.RegisterVerificationCodeWithKey(email, code, common.EmailVerificationPurpose); err != nil {
		common.SysError(common.LogText("failed to store a registration code (request %s): %v", requestID, err))
		return
	}
	if err := common.SendEmail(subject, email, content); err != nil {
		// A newer request may already have replaced this code; only this one is revoked.
		common.RevokeCodeWithKey(email, code, common.EmailVerificationPurpose)
		common.SysError(common.LogText("Registration email delivery failed (request %s, error %T)", requestID, err))
	}
}

func SendPasswordResetEmail(c *gin.Context) {
	if !requirePasswordLogin(c) {
		return
	}
	email := model.NormalizeEmail(c.Query("email"))
	if err := common.Validate.Var(email, "required,email"); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	// Counted before the address is looked up, so that unknown addresses run
	// out exactly like registered ones.
	if !takeMailboxMail(c, common.PasswordResetPurpose, email) {
		return
	}
	// The worker outlives the request, so the address is settled here. It is one
	// of the configured addresses whatever Host the request states.
	serverAddress := system_setting.ServerAddressFor(c.Request.Host)
	dispatchAccountEmail(c, email, func(email, lang, requestID string) {
		deliverPasswordResetEmail(email, lang, requestID, serverAddress)
	})
}

func deliverPasswordResetEmail(email, lang, requestID, serverAddress string) {
	user, err := model.GetUniqueUserByEmail(email)
	if err != nil {
		if !errors.Is(err, model.ErrEmailNotFound) {
			common.SysError(common.LogText("Password reset email lookup failed (request %s)", requestID))
		}
		return
	}
	storedEmail := model.NormalizeEmail(user.Email)
	if storedEmail == "" || storedEmail != email {
		return
	}
	common.OptionMapRWMutex.RLock()
	enabled := common.PasswordLoginEnabled
	systemName := map[string]any{"SystemName": common.SystemName}
	common.OptionMapRWMutex.RUnlock()
	if !enabled {
		return
	}
	if preferred := user.GetSetting().Language; preferred != "" {
		lang = preferred
	}
	code := common.GenerateVerificationCode(0)
	link := fmt.Sprintf("%s/user/reset?email=%s&token=%s", serverAddress, url.QueryEscape(storedEmail), url.QueryEscape(code))
	linkParams := map[string]any{"Link": link}
	subject := i18n.Translate(lang, i18n.MsgEmailPasswordResetSubject, systemName)
	content := fmt.Sprintf("<p>%s</p><p>%s</p><p>%s </p><p>%s</p>",
		i18n.Translate(lang, i18n.MsgEmailPasswordResetGreeting, systemName),
		i18n.Translate(lang, i18n.MsgEmailPasswordResetLink, linkParams),
		i18n.Translate(lang, i18n.MsgEmailPasswordResetLinkFallback, linkParams),
		i18n.Translate(lang, i18n.MsgEmailPasswordResetValidity, map[string]any{"Minutes": common.VerificationValidMinutes}))
	// A token that could not be stored would only send a dead link. The request
	// was already answered as usual, so this does not tell that the address is
	// registered.
	if err := common.RegisterVerificationCodeWithKey(storedEmail, code, common.PasswordResetPurpose); err != nil {
		common.SysError(common.LogText("failed to store a password reset token (request %s): %v", requestID, err))
		return
	}
	// Keep the mailbox spelling on file for delivery, including legacy mixed-case local parts.
	if err := common.SendEmail(subject, strings.TrimSpace(user.Email), content); err != nil {
		// A newer request may already have replaced this code; only this one is revoked.
		common.RevokeCodeWithKey(storedEmail, code, common.PasswordResetPurpose)
		common.SysError(common.LogText("Password reset email delivery failed (request %s, error %T)", requestID, err))
	}
}

type PasswordResetRequest struct {
	Email    string `json:"email"`
	Token    string `json:"token"`
	Password string `json:"password"`
}

// ResetPassword sets the password the account owner chose, once the token
// mailed to the account's address proves control of that mailbox. No password
// is generated here and none is sent back.
func ResetPassword(c *gin.Context) {
	if !requirePasswordLogin(c) {
		return
	}
	var req PasswordResetRequest
	err := common.DecodeJson(c.Request.Body, &req)
	if err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	req.Email = model.NormalizeEmail(req.Email)
	if req.Email == "" || req.Token == "" || req.Password == "" {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	// The policy is checked first, so a password it refuses is reported as
	// such without touching the token.
	if err := common.ValidateNewAccountPassword(req.Password); err != nil {
		writeSecurityOperationError(c, err)
		return
	}
	if !common.ConsumeCodeWithKey(req.Email, req.Token, common.PasswordResetPurpose) {
		common.ApiErrorT(c, "Password reset link is invalid or has expired")
		return
	}
	err = model.ResetUserPasswordByEmail(req.Email, req.Password)
	if err != nil {
		switch {
		case errors.Is(err, model.ErrEmailNotFound), errors.Is(err, model.ErrEmailAmbiguous):
			common.ApiErrorT(c, "Password reset link is invalid or has expired")
		case errors.Is(err, common.ErrAccountPasswordLength), errors.Is(err, common.ErrPasswordLegacyLimit):
			writeSecurityOperationError(c, err)
		default:
			common.ApiError(c, err)
		}
		return
	}
	if user, err := model.GetUniqueUserByEmail(req.Email); err == nil {
		recordUserSecurityAudit(c, user.Id, "user.password_reset", nil)
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
	})
}

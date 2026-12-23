package controller

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPagesStayOnTheServerAddressOfTheVisitor(t *testing.T) {
	previousAddress := system_setting.ServerAddress
	system_setting.ServerAddress = "https://dashboard.example.com/"
	t.Cleanup(func() {
		system_setting.ServerAddress = previousAddress
		require.NoError(t, system_setting.SetExtraServerAddresses(""))
	})
	require.NoError(t, system_setting.SetExtraServerAddresses(`["https://sg.example.com"]`))

	for _, tc := range []struct{ host, wallet, status, extra string }{
		{"dashboard.example.com", "https://dashboard.example.com/wallet?pay=success", "https://dashboard.example.com/", ""},
		{"sg.example.com", "https://sg.example.com/wallet?pay=success", "https://sg.example.com", "https://sg.example.com"},
		{"evil.test", "https://dashboard.example.com/wallet?pay=success", "https://dashboard.example.com/", ""},
	} {
		t.Run(tc.host, func(t *testing.T) {
			response := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(response)
			c.Request = httptest.NewRequest(http.MethodGet, "/api/status", nil)
			c.Request.Host = tc.host

			assert.Equal(t, tc.wallet, paymentReturnPath(c, "/wallet?pay=success"))

			GetStatus(c)
			var body struct {
				Data struct {
					ServerAddress      string `json:"server_address"`
					ExtraServerAddress string `json:"extra_server_address"`
				} `json:"data"`
			}
			require.NoError(t, common.Unmarshal(response.Body.Bytes(), &body))
			assert.Equal(t, tc.status, body.Data.ServerAddress)
			assert.Equal(t, tc.extra, body.Data.ExtraServerAddress)
		})
	}
}

// Flows that send the browser away name the address it has to come back to in
// their first step.
func TestFlowsReturnToTheServerAddressTheyStartedOn(t *testing.T) {
	setupTelegramOAuthTest(t)
	db := model.DB
	setupEpayCallbackTest(t)
	model.DB = db
	require.NoError(t, db.AutoMigrate(&model.SubscriptionPlan{}, &model.SubscriptionOrder{}))
	operation_setting.EpayKey = "epay_key"
	plan := model.SubscriptionPlan{Title: "Plan", PriceAmount: 10, Enabled: true}
	require.NoError(t, db.Create(&plan).Error)
	require.NoError(t, system_setting.SetExtraServerAddresses(`["https://sg.example.com"]`))
	t.Cleanup(func() { require.NoError(t, system_setting.SetExtraServerAddresses("")) })

	for _, tc := range []struct{ host, want string }{
		{"dashboard.example.com", "https://dashboard.example.com"},
		{"sg.example.com", "https://sg.example.com"},
		{"evil.test", "https://dashboard.example.com"},
	} {
		t.Run(tc.host, func(t *testing.T) {
			response := securityEnrollmentRequest(http.MethodPost, "https://"+tc.host+"/api/oauth/state", `{"provider":"telegram","intent":"login"}`, "", service.AuthIdentity{}, GenerateOAuthCode)
			var state struct {
				Data struct {
					URL string `json:"authorization_url"`
				} `json:"data"`
			}
			require.NoError(t, common.Unmarshal(response.Body.Bytes(), &state))
			authorize, err := url.Parse(state.Data.URL)
			require.NoError(t, err)
			assert.Equal(t, tc.want+"/oauth/telegram", authorize.Query().Get("redirect_uri"), response.Body.String())

			response = httptest.NewRecorder()
			c, _ := gin.CreateTestContext(response)
			c.Request = httptest.NewRequest(http.MethodPost, "https://"+tc.host+"/api/subscription/epay/pay", strings.NewReader(fmt.Sprintf(`{"plan_id":%d,"payment_method":"alipay"}`, plan.Id)))
			c.Request.Header.Set("Content-Type", "application/json")
			c.Set("id", 1)
			SubscriptionRequestEpay(c)
			var payment struct {
				Data map[string]string `json:"data"`
			}
			require.NoError(t, common.Unmarshal(response.Body.Bytes(), &payment), response.Body.String())
			assert.Equal(t, tc.want+"/api/subscription/epay/return", payment.Data["return_url"])
			assert.Equal(t, "https://dashboard.example.com/api/subscription/epay/notify", payment.Data["notify_url"])

			c.Set("role", common.RoleRootUser)
			c.Set("session_id", "browser-session")
			c.Set("auth_version", int64(1))
			c.Set("session_version", int64(1))
			identity, ok := pluginLoginIdentity(c)
			require.True(t, ok)
			assert.Equal(t, tc.want, identity.ServerAddress)
		})
	}
}

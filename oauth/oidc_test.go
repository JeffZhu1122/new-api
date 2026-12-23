package oauth

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestOIDCProvider_GetName(t *testing.T) {
	settings := system_setting.GetOIDCSettings()
	originalDisplayName := settings.DisplayName
	defer func() { settings.DisplayName = originalDisplayName }()

	p := &OIDCProvider{}

	settings.DisplayName = ""
	assert.Equal(t, "OIDC", p.GetName())

	settings.DisplayName = "  Acme SSO  "
	assert.Equal(t, "Acme SSO", p.GetName())
}

type tokenEndpoint func(*http.Request) (*http.Response, error)

func (endpoint tokenEndpoint) RoundTrip(request *http.Request) (*http.Response, error) {
	return endpoint(request)
}

// The redirect URI of the code exchange has to repeat the one the browser sent
// from the address it is on, and may only be a configured address.
func TestExchangeTokenRepeatsTheRedirectURIOfTheVisitedAddress(t *testing.T) {
	previousAddress, previousTransport := system_setting.ServerAddress, http.DefaultTransport
	oidcSettings := system_setting.GetOIDCSettings()
	previousTokenEndpoint := oidcSettings.TokenEndpoint
	telegramSettings := system_setting.GetTelegramSettings()
	previousTelegram, previousTelegramEnabled := *telegramSettings, common.TelegramOAuthEnabled
	t.Cleanup(func() {
		system_setting.ServerAddress, http.DefaultTransport = previousAddress, previousTransport
		oidcSettings.TokenEndpoint = previousTokenEndpoint
		*telegramSettings, common.TelegramOAuthEnabled = previousTelegram, previousTelegramEnabled
		require.NoError(t, system_setting.SetExtraServerAddresses(""))
	})
	system_setting.ServerAddress = "https://main.example.com"
	require.NoError(t, system_setting.SetExtraServerAddresses(`["https://sg.example.com"]`))
	oidcSettings.TokenEndpoint = "https://issuer.example/token"
	*telegramSettings, common.TelegramOAuthEnabled = system_setting.TelegramSettings{ClientID: "1", ClientSecret: "test-secret"}, true

	var sent string
	http.DefaultTransport = tokenEndpoint(func(request *http.Request) (*http.Response, error) {
		body, err := io.ReadAll(request.Body)
		if err != nil {
			return nil, err
		}
		if strings.HasPrefix(request.Header.Get("Content-Type"), "application/json") {
			var values map[string]string
			if err := common.Unmarshal(body, &values); err != nil {
				return nil, err
			}
			sent = values["redirect_uri"]
		} else {
			values, err := url.ParseQuery(string(body))
			if err != nil {
				return nil, err
			}
			sent = values.Get("redirect_uri")
		}
		return &http.Response{StatusCode: http.StatusOK, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(`{"access_token":"t","id_token":"t"}`))}, nil
	})

	for _, tc := range []struct {
		name            string
		provider        Provider
		main, sg, other string
	}{
		{"oidc", &OIDCProvider{}, "https://main.example.com/oauth/oidc", "https://sg.example.com/oauth/oidc", "https://main.example.com/oauth/oidc"},
		{"discord", &DiscordProvider{}, "https://main.example.com/oauth/discord", "https://sg.example.com/oauth/discord", "https://main.example.com/oauth/discord"},
		{"custom", NewGenericOAuthProvider(&model.CustomOAuthProvider{Slug: "acme", TokenEndpoint: "https://acme.example/token"}), "https://main.example.com/oauth/acme", "https://sg.example.com/oauth/acme", "https://main.example.com/oauth/acme"},
		{"telegram", NewTelegramProvider(http.DefaultClient), "https://main.example.com/oauth/telegram", "https://sg.example.com/oauth/telegram", "https://main.example.com/oauth/telegram"},
		// GitHub and LINUX DO send the browser to the first registered callback
		// address when none is named, so the main address keeps naming none.
		{"github", &GitHubProvider{}, "", "https://sg.example.com/oauth/github", ""},
		{"linuxdo", &LinuxDOProvider{}, "http://main.example.com/api/oauth/linuxdo", "https://sg.example.com/oauth/linuxdo", "http://evil.test/api/oauth/linuxdo"},
	} {
		for _, visit := range []struct{ host, want string }{
			{"main.example.com", tc.main}, {"sg.example.com", tc.sg}, {"evil.test", tc.other},
		} {
			t.Run(tc.name+" "+visit.host, func(t *testing.T) {
				c, _ := gin.CreateTestContext(httptest.NewRecorder())
				c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
				c.Request.Host = visit.host
				flow, err := NewTelegramOAuthFlow(system_setting.ServerAddressFor(visit.host))
				require.NoError(t, err)
				c.Set(TelegramOAuthFlowContextKey, flow)
				sent = ""

				_, err = tc.provider.ExchangeToken(t.Context(), "code", c)

				require.NoError(t, err)
				assert.Equal(t, visit.want, sent)
			})
		}
	}

	t.Run("telegram flow of another address", func(t *testing.T) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
		c.Request.Host = "main.example.com"
		flow, err := NewTelegramOAuthFlow("https://sg.example.com")
		require.NoError(t, err)
		c.Set(TelegramOAuthFlowContextKey, flow)
		_, err = NewTelegramProvider(http.DefaultClient).ExchangeToken(t.Context(), "code", c)
		assert.ErrorIs(t, err, ErrTelegramOAuthFailed)
	})
}

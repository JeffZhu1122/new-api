package controller

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUpdateOptionRejectsRetiredFrontendTheme(t *testing.T) {
	response := httptest.NewRecorder()
	context, _ := gin.CreateTestContext(response)
	context.Request = httptest.NewRequest(
		http.MethodPut,
		"/api/option/",
		strings.NewReader(`{"key":"theme.frontend","value":"classic"}`),
	)

	UpdateOption(context)

	assert.Equal(t, http.StatusOK, response.Code)
	assert.JSONEq(t, `{"success":false,"message":"The Classic frontend has been removed. The theme can only be set to default","message_key":"The Classic frontend has been removed. The theme can only be set to default"}`, response.Body.String())
}

func TestGetStatusAdvertisesDefaultDashboard(t *testing.T) {
	previousMap := common.OptionMap
	common.OptionMap = map[string]string{}
	t.Cleanup(func() { common.OptionMap = previousMap })
	response := httptest.NewRecorder()
	context, _ := gin.CreateTestContext(response)
	context.Request = httptest.NewRequest(http.MethodGet, "/api/status", nil)

	GetStatus(context)

	var payload struct {
		Success bool           `json:"success"`
		Data    map[string]any `json:"data"`
	}
	require.NoError(t, common.Unmarshal(response.Body.Bytes(), &payload))
	assert.True(t, payload.Success)
	assert.Equal(t, "default", payload.Data["theme"])
}

// The site's own pages mark their request and the container health check asks
// localhost directly. Everything else gets the answer of an unknown path.
func TestHiddenStatusAnswersOnlyTheSitesOwnPages(t *testing.T) {
	previousMap := common.OptionMap
	previousSettings := *system_setting.GetInterfaceSettings()
	common.OptionMap = map[string]string{}
	t.Cleanup(func() {
		common.OptionMap = previousMap
		*system_setting.GetInterfaceSettings() = previousSettings
	})

	ownPage := map[string]string{"X-Requested-With": "XMLHttpRequest"}
	cases := []struct {
		name    string
		hidden  bool
		host    string
		remote  string
		headers map[string]string
		found   bool
		version bool
	}{
		{name: "shown to everyone while the switch is off", host: "api.example.com", remote: "203.0.113.9:5000", found: true, version: true},
		{name: "own page, without the version", hidden: true, host: "api.example.com", remote: "203.0.113.9:5000", headers: ownPage, found: true},
		{name: "address opened directly", hidden: true, host: "api.example.com", remote: "203.0.113.9:5000"},
		{name: "container health check", hidden: true, host: "localhost:3000", remote: "127.0.0.1:5000", found: true},
		{name: "container health check over IPv6", hidden: true, host: "[::1]:3000", remote: "[::1]:5000", found: true},
		{name: "localhost named from outside", hidden: true, host: "localhost:3000", remote: "203.0.113.9:5000"},
		{name: "visitor through a proxy on this machine", hidden: true, host: "api.example.com", remote: "127.0.0.1:5000"},
		{name: "visitor through a proxy that rewrites the host", hidden: true, host: "127.0.0.1:3000", remote: "127.0.0.1:5000", headers: map[string]string{"X-Forwarded-For": "203.0.113.9"}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			system_setting.GetInterfaceSettings().StatusAPIHidden = tc.hidden
			response := httptest.NewRecorder()
			context, _ := gin.CreateTestContext(response)
			context.Request = httptest.NewRequest(http.MethodGet, "/api/status", nil)
			context.Request.Host = tc.host
			context.Request.RemoteAddr = tc.remote
			for name, value := range tc.headers {
				context.Request.Header.Set(name, value)
			}

			GetStatus(context)

			if !tc.found {
				unknown := httptest.NewRecorder()
				unknownContext, _ := gin.CreateTestContext(unknown)
				unknownContext.Request = httptest.NewRequest(http.MethodGet, "/api/status", nil)
				RelayNotFound(unknownContext)
				assert.Equal(t, http.StatusNotFound, response.Code)
				assert.Equal(t, unknown.Body.String(), response.Body.String())
				assert.Equal(t, unknown.Header(), response.Header())
				return
			}
			var payload struct {
				Success bool           `json:"success"`
				Data    map[string]any `json:"data"`
			}
			require.NoError(t, common.Unmarshal(response.Body.Bytes(), &payload))
			assert.True(t, payload.Success)
			assert.Contains(t, payload.Data, "system_name")
			if tc.version {
				assert.Contains(t, payload.Data, "version")
				assert.Contains(t, payload.Data, "start_time")
			} else {
				assert.NotContains(t, payload.Data, "version")
				assert.NotContains(t, payload.Data, "start_time")
			}
		})
	}

	response := httptest.NewRecorder()
	context, _ := gin.CreateTestContext(response)
	context.Request = httptest.NewRequest(http.MethodGet, "/api/status/update_source", nil)
	GetSystemUpdateSource(context)
	var source struct {
		Data map[string]any `json:"data"`
	}
	require.NoError(t, common.Unmarshal(response.Body.Bytes(), &source))
	assert.Equal(t, common.Version, source.Data["version"])
	assert.EqualValues(t, common.StartTime, source.Data["start_time"])
}

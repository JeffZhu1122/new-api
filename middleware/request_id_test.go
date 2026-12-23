package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRequestIdHeaderUsesTheConfiguredName(t *testing.T) {
	gin.SetMode(gin.TestMode)
	t.Cleanup(func() { require.NoError(t, system_setting.SetRequestIdHeader("")) })

	engine := gin.New()
	engine.Use(RequestId())
	engine.GET("/", func(c *gin.Context) {
		upstream := &http.Response{StatusCode: http.StatusOK, Header: http.Header{
			"X-Oneapi-Request-Id":  {"upstream-default"},
			"X-Example-Request-Id": {"upstream-same-name"},
			"X-Request-Id":         {"req_openai"},
		}}
		service.IOCopyBytesGracefully(c, upstream, []byte(c.GetString(common.RequestIdKey)))
	})
	serve := func() (http.Header, string) {
		recorder := httptest.NewRecorder()
		engine.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/", nil))
		return recorder.Header(), recorder.Body.String()
	}

	header, id := serve()
	assert.Equal(t, []string{id}, header.Values("X-Oneapi-Request-Id"))
	assert.Equal(t, "upstream-same-name", header.Get("X-Example-Request-Id"))

	// The gateway's own id replaces an upstream header of the same name, and
	// the built-in name is gone even when the upstream sends it.
	require.NoError(t, system_setting.SetRequestIdHeader("X-example-request-id"))
	header, id = serve()
	assert.Equal(t, []string{id}, header.Values("X-Example-Request-Id"))
	assert.Empty(t, header.Values("X-Oneapi-Request-Id"))
	assert.Equal(t, "req_openai", header.Get("X-Request-Id"))

	// A bad value written to the database by hand keeps the current name.
	require.Error(t, system_setting.SetRequestIdHeader("Set-Cookie"))
	header, id = serve()
	assert.Equal(t, []string{id}, header.Values("X-Example-Request-Id"))
}

func TestValidateRequestIdHeaderOption(t *testing.T) {
	for _, tc := range []struct {
		value string
		ok    bool
	}{
		{"", true},
		{"X-Example-Request-Id", true},
		{"X-xxx-request-id", true},
		{"Request-Id", true},
		{strings.Repeat("a", 53) + "-Request-Id", true},
		{strings.Repeat("a", 54) + "-Request-Id", false},
		{"Content-Type", false},
		{"X-Accel-Redirect", false},
		{"X-Example-Id", false},
		{"XRequest-Id", false},
		{"X Example-Request-Id", false},
		{"X-Example-Request-Id\r\nSet-Cookie: a=b", false},
		{"X-示例-Request-Id", false},
	} {
		t.Run(tc.value, func(t *testing.T) {
			err := system_setting.ValidateRequestIdHeaderOption(system_setting.RequestIdHeaderOptionKey, tc.value)
			assert.Equal(t, tc.ok, err == nil)
		})
	}
	assert.NoError(t, system_setting.ValidateRequestIdHeaderOption("Other", "not checked"))
}

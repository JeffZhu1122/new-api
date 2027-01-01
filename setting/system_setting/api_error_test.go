package system_setting

import (
	"errors"
	"net/http"
	"testing"

	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestValidateApiErrorOption(t *testing.T) {
	cases := []struct {
		value string
		ok    bool
	}{
		{"", true},
		{"xxx_api_error", true},
		{"Gateway-Error", true},
		{"a", true},
		{"_api_error", false},
		{"1_api_error", false},
		{"api error", false},
		{"api.example.com", false},
		{"错误", false},
		{"a234567890123456789012345678901234567890123456789012345678901234", true},
		{"a2345678901234567890123456789012345678901234567890123456789012345", false},
	}
	for _, tc := range cases {
		t.Run(tc.value, func(t *testing.T) {
			err := ValidateApiErrorOption(ApiErrorTypeNameOptionKey, tc.value)
			if tc.ok {
				assert.NoError(t, err)
			} else {
				assert.Error(t, err)
			}
		})
	}
	assert.NoError(t, ValidateApiErrorOption("api_error.other", "not checked"))
}

// The option reaches error bodies through the config manager, the path
// updateOptionMap takes, while GetErrorType and upstream error types stay put.
func TestApiErrorTypeNameRenamesOnlyTheGatewayType(t *testing.T) {
	previous := apiErrorSettings
	t.Cleanup(func() { apiErrorSettings = previous })
	apiErrorSettings = ApiErrorSettings{}

	gatewayErr := types.NewError(errors.New("insufficient quota"), types.ErrorCodeInsufficientUserQuota)
	emptyErr := types.NewError(nil, "")
	upstreamErr := types.WithOpenAIError(types.OpenAIError{Message: "bad", Type: "invalid_request_error", Code: "bad"}, http.StatusBadRequest)
	// Another New API gateway as the upstream; its Messages errors have no code.
	upstreamGatewayErrs := []*types.NewAPIError{
		types.WithOpenAIError(types.OpenAIError{Message: "bad", Type: "new_api_error"}, http.StatusBadRequest),
		types.WithClaudeError(types.ClaudeError{Message: "bad", Type: "new_api_error"}, http.StatusBadRequest),
	}

	assert.Equal(t, "new_api_error", gatewayErr.ToOpenAIError().Type)

	cfg := config.GlobalConfig.Get("api_error")
	require.NotNil(t, cfg)
	require.NoError(t, config.UpdateConfigFromMap(cfg, map[string]string{"type_name": "xxx_api_error"}))

	assert.Equal(t, "xxx_api_error", gatewayErr.ToOpenAIError().Type)
	assert.Equal(t, "xxx_api_error", gatewayErr.ToClaudeError().Type)
	assert.Equal(t, "xxx_api_error", emptyErr.ToOpenAIError().Message)
	assert.Equal(t, "xxx_api_error", types.ClientErrorType(types.ErrorTypeNewAPIError))
	assert.Equal(t, types.ErrorTypeNewAPIError, gatewayErr.GetErrorType())
	assert.Equal(t, "invalid_request_error", upstreamErr.ToOpenAIError().Type)
	for _, err := range upstreamGatewayErrs {
		assert.Equal(t, "xxx_api_error", err.ToOpenAIError().Type)
		assert.Equal(t, "xxx_api_error", err.ToClaudeError().Type)
	}
	assert.Equal(t, "upstream_error", types.ClientErrorType(types.ErrorTypeUpstreamError))

	// A value written to the database by hand that fails validation is ignored.
	apiErrorSettings.TypeName = "bad name"
	assert.Equal(t, "new_api_error", gatewayErr.ToOpenAIError().Type)
}

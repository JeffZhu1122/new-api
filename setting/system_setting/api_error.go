package system_setting

import (
	"regexp"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/setting/config"
)

const ApiErrorTypeNameOptionKey = "api_error.type_name"

// apiErrorTypeNamePattern keeps the name a plain identifier, so clients that
// match on the type and the upstream-address masking both leave it alone.
var apiErrorTypeNamePattern = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_-]{0,63}$`)

// ApiErrorSettings rename the type of the gateway's own errors (new_api_error)
// in the error bodies sent to API clients. Logs, retry rules and other internal
// checks keep new_api_error.
type ApiErrorSettings struct {
	// TypeName replaces new_api_error. Empty keeps new_api_error.
	TypeName string `json:"type_name"`
}

var apiErrorSettings ApiErrorSettings

func init() {
	config.GlobalConfig.Register("api_error", &apiErrorSettings)
	types.SetClientErrorTypeName(clientApiErrorTypeName)
}

// clientApiErrorTypeName returns the stored name, or new_api_error when none
// is set or a hand-edited database holds one that fails validation.
func clientApiErrorTypeName() string {
	name := apiErrorSettings.TypeName
	if !apiErrorTypeNamePattern.MatchString(name) {
		return string(types.ErrorTypeNewAPIError)
	}
	return name
}

func ValidateApiErrorOption(key string, value string) error {
	if key != ApiErrorTypeNameOptionKey || value == "" || apiErrorTypeNamePattern.MatchString(value) {
		return nil
	}
	return common.NewMessage("The error type name must start with a letter and use only letters, digits, _ or -, up to 64 characters.")
}

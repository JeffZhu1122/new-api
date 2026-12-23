package system_setting

import (
	"regexp"
	"sync/atomic"

	"github.com/QuantumNous/new-api/common"
)

const (
	RequestIdHeaderOptionKey = "RequestIdHeader"

	maxRequestIdHeaderLength = 64
)

// requestIdHeaderPattern only takes names that end in Request-Id, so the
// setting cannot replace a header that clients or proxies act on, such as
// Content-Type, Set-Cookie or X-Accel-Redirect.
var requestIdHeaderPattern = regexp.MustCompile(`(?i)^([a-z0-9]+-)*request-id$`)

// requestIdHeader is read by every request while the options are being
// reloaded.
var requestIdHeader atomic.Pointer[string]

// RequestIdHeader returns the response header that carries the request id:
// the configured name, or common.RequestIdKey when none is set.
func RequestIdHeader() string {
	if name := requestIdHeader.Load(); name != nil && *name != "" {
		return *name
	}
	return common.RequestIdKey
}

// SetRequestIdHeader applies the stored name; empty restores the default. An
// invalid name keeps the current one.
func SetRequestIdHeader(name string) error {
	if err := ValidateRequestIdHeaderOption(RequestIdHeaderOptionKey, name); err != nil {
		return err
	}
	requestIdHeader.Store(&name)
	return nil
}

func ValidateRequestIdHeaderOption(key string, value string) error {
	if key != RequestIdHeaderOptionKey || value == "" ||
		len(value) <= maxRequestIdHeaderLength && requestIdHeaderPattern.MatchString(value) {
		return nil
	}
	return common.NewMessage("The header name must end with Request-Id and use only letters, digits and -, up to 64 characters.")
}

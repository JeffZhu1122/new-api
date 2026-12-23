package system_setting

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setSiteAddresses(t *testing.T, main string, extras string, special string) {
	t.Helper()
	previous := ServerAddress
	t.Cleanup(func() {
		ServerAddress = previous
		require.NoError(t, SetExtraServerAddresses(""))
		require.NoError(t, SetSpecialDomains(""))
	})
	ServerAddress = main
	require.NoError(t, SetExtraServerAddresses(extras))
	require.NoError(t, SetSpecialDomains(special))
}

func TestServerAddressForUsesOnlyConfiguredAddresses(t *testing.T) {
	const main = "https://main.example.com/"
	setSiteAddresses(t, main, `["https://SG.example.com/","https://hk.example.com:8443","http://intra.example.com"]`, "")

	for _, tc := range []struct{ host, want string }{
		{"main.example.com", main},
		{"sg.example.com", "https://sg.example.com"},
		{"SG.Example.com", "https://sg.example.com"},
		{"sg.example.com:443", "https://sg.example.com"},
		{"hk.example.com:8443", "https://hk.example.com:8443"},
		{"intra.example.com", "http://intra.example.com"},
		// Anything else, forged or not, gets the main address.
		{"hk.example.com", main},
		{"sg.example.com:8080", main},
		{"sg.example.com.evil.test", main},
		{"evil.test", main},
		{"sg.example.com@evil.test", main},
		{"sg.example.com/path", main},
		{"", main},
	} {
		t.Run(tc.host, func(t *testing.T) { assert.Equal(t, tc.want, ServerAddressFor(tc.host)) })
	}

	// An address listed twice stays the main one.
	require.NoError(t, SetExtraServerAddresses(`["https://main.example.com"]`))
	_, extra := ExtraServerAddressFor("main.example.com")
	assert.False(t, extra)
}

func TestIsServerAddressOriginNeedsThePageToCallItsOwnAddress(t *testing.T) {
	setSiteAddresses(t, "https://main.example.com/console", `["https://sg.example.com","http://intra.example.com"]`, "")

	assert.True(t, IsServerAddressOrigin("sg.example.com", "https://sg.example.com"))
	assert.True(t, IsServerAddressOrigin("main.example.com", "https://main.example.com"))
	// One server address is not trusted to act on the sessions of another.
	assert.False(t, IsServerAddressOrigin("main.example.com", "https://sg.example.com"))
	assert.False(t, IsServerAddressOrigin("intra.example.com", "http://intra.example.com"))
	assert.False(t, IsServerAddressOrigin("evil.test", "https://evil.test"))

	require.NoError(t, SetExtraServerAddresses("[]"))
	assert.False(t, IsServerAddressOrigin("main.example.com", "https://main.example.com"), "a single address keeps the environment setting as the only source")
}

func TestSpecialDomainType(t *testing.T) {
	setSiteAddresses(t, "https://main.example.com", `["https://sg.example.com"]`,
		`[{"domain":"API.example.com","type":"blank"},{"domain":"main.example.com","type":"blank"},{"domain":"sg.example.com","type":"blank"}]`)

	for _, tc := range []struct{ host, want string }{
		{"api.example.com", SpecialDomainBlank},
		{"API.example.com:8443", SpecialDomainBlank},
		{"api.example.com.", SpecialDomainBlank},
		{"www.api.example.com", ""},
		{"example.com", ""},
		{"", ""},
		// A server address wins, so the console cannot be locked away.
		{"main.example.com", ""},
		{"sg.example.com", ""},
	} {
		t.Run(tc.host, func(t *testing.T) { assert.Equal(t, tc.want, SpecialDomainType(tc.host)) })
	}
}

func TestValidateSiteAddressOption(t *testing.T) {
	setSiteAddresses(t, "https://main.example.com", `["https://sg.example.com"]`, `[{"domain":"api.example.com","type":"blank"}]`)

	for _, tc := range []struct {
		name, key, value string
		ok               bool
	}{
		{"no extra address", ExtraServerAddressesOptionKey, `[]`, true},
		{"extra addresses", ExtraServerAddressesOptionKey, `["https://hk.example.com","http://10.0.0.1:3000/"]`, true},
		{"address with a path", ExtraServerAddressesOptionKey, `["https://hk.example.com/v1"]`, false},
		{"address without a scheme", ExtraServerAddressesOptionKey, `["hk.example.com"]`, false},
		{"address with a wildcard", ExtraServerAddressesOptionKey, `["https://*.example.com"]`, false},
		{"address that is not a list", ExtraServerAddressesOptionKey, `"https://hk.example.com"`, false},
		{"address on a special domain", ExtraServerAddressesOptionKey, `["https://api.example.com"]`, false},
		{"main address", ServerAddressOptionKey, "https://new.example.com", true},
		{"main address cleared", ServerAddressOptionKey, "", true},
		{"main address on a special domain", ServerAddressOptionKey, "https://api.example.com:8443", false},
		{"special domain", SpecialDomainsOptionKey, `[{"domain":"cdn.example.com","type":"blank"}]`, true},
		{"special domain that is a URL", SpecialDomainsOptionKey, `[{"domain":"https://cdn.example.com","type":"blank"}]`, false},
		{"empty special domain", SpecialDomainsOptionKey, `[{"domain":"","type":"blank"}]`, false},
		{"unknown special type", SpecialDomainsOptionKey, `[{"domain":"cdn.example.com","type":"other"}]`, false},
		{"special domain on the main address", SpecialDomainsOptionKey, `[{"domain":"main.example.com","type":"blank"}]`, false},
		{"special domain on an extra address", SpecialDomainsOptionKey, `[{"domain":"sg.example.com","type":"blank"}]`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := ValidateSiteAddressOption(tc.key, tc.value)
			if tc.ok {
				assert.NoError(t, err)
			} else {
				assert.Error(t, err)
			}
		})
	}

	// A value that cannot be read keeps the addresses in use.
	require.Error(t, SetExtraServerAddresses("not json"))
	assert.Equal(t, []string{"https://sg.example.com"}, ExtraServerAddresses())
}

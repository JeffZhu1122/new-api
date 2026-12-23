package system_setting

import (
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync/atomic"

	"github.com/QuantumNous/new-api/common"
)

const (
	ServerAddressOptionKey        = "ServerAddress"
	ExtraServerAddressesOptionKey = "ExtraServerAddresses"
	SpecialDomainsOptionKey       = "SpecialDomains"

	// SpecialDomainBlank answers every web page of the domain with an empty
	// page. Its API paths work as usual.
	SpecialDomainBlank = "blank"
)

// SpecialDomain is a domain that reaches this server but does not show the
// site. Type says what it does instead.
type SpecialDomain struct {
	Domain string `json:"domain"`
	Type   string `json:"type"`
}

var specialDomainTypes = []string{SpecialDomainBlank}

var domainPattern = regexp.MustCompile(`^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$`)

// Both lists are replaced as a whole and never changed in place, since every
// request may read them while the options are being reloaded.
var (
	extraServerAddresses atomic.Pointer[[]string]
	specialDomains       atomic.Pointer[[]SpecialDomain]
)

// ExtraServerAddresses returns the origins that serve the site besides
// ServerAddress. Callers must not change the slice.
func ExtraServerAddresses() []string {
	if addresses := extraServerAddresses.Load(); addresses != nil {
		return *addresses
	}
	return nil
}

// SetExtraServerAddresses applies the stored JSON array. An invalid value
// keeps the current list.
func SetExtraServerAddresses(value string) error {
	addresses, err := parseExtraServerAddresses(value)
	if err != nil {
		return err
	}
	extraServerAddresses.Store(&addresses)
	return nil
}

// SetSpecialDomains applies the stored JSON array. An invalid value keeps the
// current list.
func SetSpecialDomains(value string) error {
	domains, err := parseSpecialDomains(value)
	if err != nil {
		return err
	}
	specialDomains.Store(&domains)
	return nil
}

// ExtraServerAddressFor returns the extra server address a request came in on,
// from its Host. The answer is always one of the configured addresses, never
// the Host itself, so a forged Host cannot put another site into a password
// reset link or an OAuth callback.
func ExtraServerAddressFor(host string) (string, bool) {
	extras := ExtraServerAddresses()
	if len(extras) == 0 || originServesHost(originOf(ServerAddress), host) {
		return "", false
	}
	for _, address := range extras {
		if originServesHost(address, host) {
			return address, true
		}
	}
	return "", false
}

// ServerAddressFor returns the configured server address a request came in on.
// A Host that is not configured gets the main one, ServerAddress.
func ServerAddressFor(host string) string {
	if address, ok := ExtraServerAddressFor(host); ok {
		return address
	}
	return ServerAddress
}

// IsServerAddressOrigin reports whether origin is the https server address that
// a request to host came in on, that is, whether a page of this site is calling
// its own address. Without extra addresses it is always false, and only
// SESSION_COOKIE_TRUSTED_URL decides.
func IsServerAddressOrigin(host string, origin string) bool {
	extras := ExtraServerAddresses()
	if len(extras) == 0 || !strings.HasPrefix(origin, "https://") || !originServesHost(origin, host) {
		return false
	}
	return origin == originOf(ServerAddress) || slices.Contains(extras, origin)
}

// SpecialDomainType returns what the domain in host does instead of showing the
// site, or "" for an ordinary one. A server address is always ordinary, so that
// a special domain cannot take the console away.
func SpecialDomainType(host string) string {
	domains := specialDomains.Load()
	if domains == nil || len(*domains) == 0 {
		return ""
	}
	name := hostnameOf("http://" + host)
	for _, domain := range *domains {
		if domain.Domain == name && !isServerAddressHostname(name) {
			return domain.Type
		}
	}
	return ""
}

// ValidateSiteAddressOption checks the server address and special domain
// options before they are stored.
func ValidateSiteAddressOption(key string, value string) error {
	switch key {
	case ServerAddressOptionKey:
		return refuseSpecialDomain(value)
	case ExtraServerAddressesOptionKey:
		addresses, err := parseExtraServerAddresses(value)
		if err != nil {
			return err
		}
		for _, address := range addresses {
			if err := refuseSpecialDomain(address); err != nil {
				return err
			}
		}
	case SpecialDomainsOptionKey:
		domains, err := parseSpecialDomains(value)
		if err != nil {
			return err
		}
		for _, domain := range domains {
			if isServerAddressHostname(domain.Domain) {
				return common.NewMessage("{{domain}} is a server address, so it cannot be a special domain.", map[string]any{"domain": domain.Domain})
			}
		}
	}
	return nil
}

// SpecialDomainsInclude reports whether the option value makes the domain in
// host special.
func SpecialDomainsInclude(value string, host string) bool {
	domains, err := parseSpecialDomains(value)
	if err != nil {
		return false
	}
	name := hostnameOf("http://" + host)
	return slices.ContainsFunc(domains, func(domain SpecialDomain) bool { return domain.Domain == name })
}

func parseExtraServerAddresses(value string) ([]string, error) {
	addresses := []string{}
	if strings.TrimSpace(value) == "" {
		return addresses, nil
	}
	if err := common.UnmarshalJsonStr(value, &addresses); err != nil {
		return nil, common.NewMessage("Invalid parameters")
	}
	for i, address := range addresses {
		origin, err := common.NormalizeOrigin(address)
		if err != nil {
			return nil, common.NewMessage("{{address}} is not a valid server address. Enter one like https://example.com, without a path.", map[string]any{"address": address})
		}
		addresses[i] = origin
	}
	return addresses, nil
}

func parseSpecialDomains(value string) ([]SpecialDomain, error) {
	domains := []SpecialDomain{}
	if strings.TrimSpace(value) == "" {
		return domains, nil
	}
	if err := common.UnmarshalJsonStr(value, &domains); err != nil {
		return nil, common.NewMessage("Invalid parameters")
	}
	for i, domain := range domains {
		name := strings.ToLower(strings.TrimSpace(domain.Domain))
		if !domainPattern.MatchString(name) {
			return nil, common.NewMessage("{{domain}} is not a valid domain. Enter one like api.example.com.", map[string]any{"domain": domain.Domain})
		}
		if !slices.Contains(specialDomainTypes, domain.Type) {
			return nil, common.NewMessage("Invalid parameters")
		}
		domains[i].Domain = name
	}
	return domains, nil
}

func refuseSpecialDomain(address string) error {
	name := hostnameOf(address)
	domains := specialDomains.Load()
	if name == "" || domains == nil {
		return nil
	}
	if slices.ContainsFunc(*domains, func(domain SpecialDomain) bool { return domain.Domain == name }) {
		return common.NewMessage("{{domain}} is a special domain. Remove it from the special domains first.", map[string]any{"domain": name})
	}
	return nil
}

func isServerAddressHostname(name string) bool {
	return hostnameOf(ServerAddress) == name ||
		slices.ContainsFunc(ExtraServerAddresses(), func(address string) bool { return hostnameOf(address) == name })
}

// originServesHost compares with the origin's own scheme, because a request
// behind a TLS-terminating proxy does not show which scheme the visitor used.
func originServesHost(origin string, host string) bool {
	scheme, _, ok := strings.Cut(origin, "://")
	if !ok {
		return false
	}
	requested, err := common.NormalizeOrigin(scheme + "://" + host)
	return err == nil && requested == origin
}

// originOf returns the normalized origin of address, which may have a path.
func originOf(address string) string {
	parsed, err := url.Parse(strings.TrimSpace(address))
	if err != nil {
		return ""
	}
	origin, err := common.NormalizeOrigin(parsed.Scheme + "://" + parsed.Host)
	if err != nil {
		return ""
	}
	return origin
}

func hostnameOf(address string) string {
	parsed, err := url.Parse(strings.TrimSpace(address))
	if err != nil {
		return ""
	}
	return strings.TrimSuffix(strings.ToLower(parsed.Hostname()), ".")
}

package system_setting

import (
	"net/url"
	"slices"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/config"
)

const (
	InterfaceDefaultLanguageOptionKey  = "interface.default_language"
	InterfaceChineseDisabledOptionKey  = "interface.chinese_disabled"
	InterfaceHomePageStyleOptionKey    = "interface.home_page_style"
	InterfaceHomePageDisabledOptionKey = "interface.home_page_disabled"
	InterfaceHomePageLinkOptionKey     = "interface.home_page_link"
	InterfacePageLayoutOptionKey       = "interface.page_layout"

	HomePageStyleClassic = "classic"
	HomePageStyleModern  = "modern"
	HomePageStyleKraft   = "kraft"

	PageLayoutClassic = "classic"
	PageLayoutCompact = "compact"
)

// HomePageStyles are the built-in styles, the default first.
var HomePageStyles = []string{HomePageStyleClassic, HomePageStyleModern, HomePageStyleKraft}

// PageLayouts are the arrangements of the user pages and the console around
// them. Both are maintained; every feature has to work in each.
var PageLayouts = []string{PageLayoutClassic, PageLayoutCompact}

// InterfaceLanguages are the web interface languages, written the way the
// frontend stores them (zhCN and zhTW rather than BCP 47 tags).
var InterfaceLanguages = []string{"en", "zhCN", "zhTW", "fr", "ru", "ja", "vi"}

// InterfaceSettings are site-wide choices for the web interface. They change
// what the browser shows; backend messages still follow DEFAULT_LANGUAGE and
// each reader's own language.
type InterfaceSettings struct {
	// DefaultLanguage is the interface language of a visitor who has not
	// picked one. Empty follows the browser.
	DefaultLanguage string `json:"default_language"`
	// ChineseDisabled removes Simplified and Traditional Chinese from the
	// interface. DISABLE_CHINESE forces it on.
	ChineseDisabled bool `json:"chinese_disabled"`
	// HomePageStyle picks the built-in home page shown when no custom home
	// page content is set.
	HomePageStyle string `json:"home_page_style"`
	// HomePageDisabled leaves the site without a home page: the web
	// interface sends "/" to HomePageLink when set, otherwise to sign-in,
	// which sends a signed-in user on to the console. Other public pages keep
	// their own header navigation switches.
	HomePageDisabled bool `json:"home_page_disabled"`
	// HomePageLink is an absolute http(s) address "/" leads to while the home
	// page is off. Empty means sign-in.
	HomePageLink string `json:"home_page_link"`
	// StatusAPIHidden makes GET /api/status answer like an unknown path unless
	// the request comes from the site's own pages, and leaves the version out
	// of it. The pages need the endpoint to load, so it cannot be turned off.
	StatusAPIHidden bool `json:"status_api_hidden"`
	// PageLayout picks how the user pages and the console around them are
	// arranged, for everyone on the site. Colors follow HomePageStyle.
	PageLayout string `json:"page_layout"`
}

var interfaceSettings = InterfaceSettings{
	HomePageStyle: HomePageStyleClassic,
	PageLayout:    PageLayoutCompact,
}

func init() {
	config.GlobalConfig.Register("interface", &interfaceSettings)
}

func GetInterfaceSettings() *InterfaceSettings {
	return &interfaceSettings
}

// IsChineseDisabled reports whether the interface offers no Chinese, from the
// option or from DISABLE_CHINESE.
func IsChineseDisabled() bool {
	return common.ChineseDisabledByEnv || interfaceSettings.ChineseDisabled
}

// EffectiveHomePageStyle returns the stored style, or classic for a value an
// older or hand-edited database holds that this version does not know.
func EffectiveHomePageStyle() string {
	if slices.Contains(HomePageStyles, interfaceSettings.HomePageStyle) {
		return interfaceSettings.HomePageStyle
	}
	return HomePageStyleClassic
}

// EffectivePageLayout returns the stored layout, or compact for a value this
// version does not know.
func EffectivePageLayout() string {
	if slices.Contains(PageLayouts, interfaceSettings.PageLayout) {
		return interfaceSettings.PageLayout
	}
	return PageLayoutCompact
}

func ValidateInterfaceOption(key string, value string) error {
	switch key {
	case InterfaceDefaultLanguageOptionKey:
		if value == "" || slices.Contains(InterfaceLanguages, value) {
			return nil
		}
		return common.NewMessage("Unsupported interface language: {{language}}", map[string]any{"language": value})
	case InterfaceHomePageStyleOptionKey:
		if slices.Contains(HomePageStyles, value) {
			return nil
		}
		return common.NewMessage("Unsupported home page style: {{style}}", map[string]any{"style": value})
	case InterfacePageLayoutOptionKey:
		if slices.Contains(PageLayouts, value) {
			return nil
		}
		return common.NewMessage("Unsupported page layout: {{layout}}", map[string]any{"layout": value})
	case InterfaceHomePageLinkOptionKey:
		if value == "" {
			return nil
		}
		link, err := url.Parse(value)
		if err != nil || (link.Scheme != "http" && link.Scheme != "https") || link.Host == "" {
			return common.NewMessage("URL must start with http:// or https://")
		}
	}
	return nil
}

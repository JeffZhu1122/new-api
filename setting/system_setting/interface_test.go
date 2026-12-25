package system_setting

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestValidateInterfaceOption(t *testing.T) {
	cases := []struct {
		key   string
		value string
		ok    bool
	}{
		{InterfaceDefaultLanguageOptionKey, "", true},
		{InterfaceDefaultLanguageOptionKey, "en", true},
		{InterfaceDefaultLanguageOptionKey, "zhCN", true},
		{InterfaceDefaultLanguageOptionKey, "zhTW", true},
		{InterfaceDefaultLanguageOptionKey, "zh-CN", false},
		{InterfaceDefaultLanguageOptionKey, "de", false},
		{InterfaceHomePageStyleOptionKey, HomePageStyleClassic, true},
		{InterfaceHomePageStyleOptionKey, HomePageStyleModern, true},
		{InterfaceHomePageStyleOptionKey, HomePageStyleKraft, true},
		{InterfaceHomePageStyleOptionKey, "", false},
		{InterfaceHomePageStyleOptionKey, "retro", false},
		{InterfacePageLayoutOptionKey, PageLayoutClassic, true},
		{InterfacePageLayoutOptionKey, PageLayoutCompact, true},
		{InterfacePageLayoutOptionKey, "", false},
		{InterfacePageLayoutOptionKey, "wide", false},
		{InterfaceChineseDisabledOptionKey, "true", true},
		{InterfaceHomePageDisabledOptionKey, "true", true},
		{InterfaceHomePageLinkOptionKey, "", true},
		{InterfaceHomePageLinkOptionKey, "https://example.com", true},
		{InterfaceHomePageLinkOptionKey, "http://example.com/start?ref=api", true},
		{InterfaceHomePageLinkOptionKey, "example.com", false},
		{InterfaceHomePageLinkOptionKey, "/pricing", false},
		{InterfaceHomePageLinkOptionKey, "javascript:alert(1)", false},
		{InterfaceHomePageLinkOptionKey, "https://", false},
	}
	for _, tc := range cases {
		t.Run(tc.key+"="+tc.value, func(t *testing.T) {
			err := ValidateInterfaceOption(tc.key, tc.value)
			if tc.ok {
				assert.NoError(t, err)
			} else {
				assert.Error(t, err)
			}
		})
	}
}

// Options are saved as "interface.<field>" keys and reach the settings through
// the config manager, the same path updateOptionMap takes.
func TestInterfaceOptionsApplyThroughConfigManager(t *testing.T) {
	previous := interfaceSettings
	previousEnv := common.ChineseDisabledByEnv
	t.Cleanup(func() {
		interfaceSettings = previous
		common.ChineseDisabledByEnv = previousEnv
	})
	interfaceSettings = InterfaceSettings{
		HomePageStyle: HomePageStyleClassic,
		PageLayout:    PageLayoutCompact,
	}
	common.ChineseDisabledByEnv = false

	cfg := config.GlobalConfig.Get("interface")
	require.NotNil(t, cfg)
	require.NoError(t, config.UpdateConfigFromMap(cfg, map[string]string{
		"default_language":   "ja",
		"chinese_disabled":   "true",
		"home_page_style":    HomePageStyleModern,
		"home_page_disabled": "true",
		"home_page_link":     "https://example.com",
		"status_api_hidden":  "true",
		"page_layout":        PageLayoutClassic,
	}))

	assert.Equal(t, "ja", GetInterfaceSettings().DefaultLanguage)
	assert.True(t, IsChineseDisabled())
	assert.Equal(t, HomePageStyleModern, EffectiveHomePageStyle())
	assert.True(t, GetInterfaceSettings().HomePageDisabled)
	assert.Equal(t, "https://example.com", GetInterfaceSettings().HomePageLink)
	assert.True(t, GetInterfaceSettings().StatusAPIHidden)
	assert.Equal(t, PageLayoutClassic, EffectivePageLayout())
}

func TestChineseDisabledByEnvOverridesOption(t *testing.T) {
	previous := interfaceSettings
	previousEnv := common.ChineseDisabledByEnv
	t.Cleanup(func() {
		interfaceSettings = previous
		common.ChineseDisabledByEnv = previousEnv
	})

	interfaceSettings.ChineseDisabled = false
	common.ChineseDisabledByEnv = false
	assert.False(t, IsChineseDisabled())

	common.ChineseDisabledByEnv = true
	assert.True(t, IsChineseDisabled())
}

func TestEffectiveHomePageStyleFallsBackToClassic(t *testing.T) {
	previous := interfaceSettings
	t.Cleanup(func() { interfaceSettings = previous })

	cases := map[string]string{
		"":                   HomePageStyleClassic,
		"retro":              HomePageStyleClassic,
		HomePageStyleClassic: HomePageStyleClassic,
		HomePageStyleModern:  HomePageStyleModern,
		HomePageStyleKraft:   HomePageStyleKraft,
	}
	for stored, want := range cases {
		interfaceSettings.HomePageStyle = stored
		assert.Equal(t, want, EffectiveHomePageStyle(), stored)
	}
}

func TestEffectivePageLayoutFallsBackToCompact(t *testing.T) {
	previous := interfaceSettings
	t.Cleanup(func() { interfaceSettings = previous })

	assert.Equal(t, PageLayoutCompact, interfaceSettings.PageLayout, "initial value")
	cases := map[string]string{
		"":                PageLayoutCompact,
		"wide":            PageLayoutCompact,
		PageLayoutClassic: PageLayoutClassic,
		PageLayoutCompact: PageLayoutCompact,
	}
	for stored, want := range cases {
		interfaceSettings.PageLayout = stored
		assert.Equal(t, want, EffectivePageLayout(), stored)
	}
}

/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
export const INTERFACE_LANGUAGE_OPTIONS = [
  { code: 'zhCN', label: '简体中文' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'ru', label: 'Русский' },
  { code: 'ja', label: '日本語' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'zhTW', label: '繁體中文' },
] as const

export type InterfaceLanguageCode =
  (typeof INTERFACE_LANGUAGE_OPTIONS)[number]['code']

export function normalizeInterfaceLanguage(value?: string | null): string {
  if (!value) return 'en'

  let normalized = value.trim().replaceAll('_', '-').toLowerCase()
  if (
    value === 'zh-TW' ||
    value === 'zh-HK' ||
    value === 'zh-MO' ||
    value === 'zhTW'
  ) {
    normalized = 'zhTW'
  }
  if (value === 'zh-CN' || value === 'zh-Hans' || value === 'zhCN') {
    normalized = 'zhCN'
  }

  return INTERFACE_LANGUAGE_OPTIONS.some((lang) => lang.code === normalized)
    ? normalized
    : 'en'
}

/**
 * Map a browser-detected locale onto the interface language codes this project
 * uses with i18next (`zhCN` / `zhTW`).
 *
 * Browsers report standard BCP-47 tags (`zh-CN`, `zh-TW`, `zh-Hant`, `zh`, ...),
 * but `supportedLngs`/resources use the non-standard camelCase codes, so without
 * this mapping a Chinese browser would never match and fall back to English.
 * Non-Chinese codes are returned unchanged so i18next's own `supportedLngs`
 * matching still applies (e.g. `fr-FR` -> `fr`, `ja` -> `ja`).
 */
export function convertDetectedLanguage(value: string): string {
  const lower = value.trim().replaceAll('_', '-').toLowerCase()
  if (!lower.startsWith('zh')) return value
  if (
    lower === 'zhtw' ||
    lower === 'zh-tw' ||
    lower === 'zh-hk' ||
    lower === 'zh-mo' ||
    lower.startsWith('zh-hant')
  ) {
    return 'zhTW'
  }
  return 'zhCN'
}

/**
 * Convert an interface language code (the values i18next uses, such as `zhCN` /
 * `zhTW`) into a valid BCP-47 locale tag that the `Intl.*` APIs accept.
 *
 * `new Intl.NumberFormat('zhCN')` throws `RangeError: Invalid language tag`, so
 * any locale derived from `i18n.language` / `i18n.resolvedLanguage` MUST be run
 * through this before it reaches an `Intl` constructor. Unknown values fall back
 * to `undefined`, which makes `Intl` use the runtime default locale.
 */
export function toIntlLocale(value?: string | null): string | undefined {
  if (!value) return undefined
  switch (value) {
    case 'zhCN':
      return 'zh-CN'
    case 'zhTW':
      return 'zh-TW'
    default:
      break
  }
  try {
    return Intl.getCanonicalLocales(value)[0]
  } catch {
    return undefined
  }
}

/** Site-wide language rules from `/api/status`, set by the administrator. */
export type InterfaceLanguagePolicy = {
  /** Language for visitors who have not picked one; empty follows the browser. */
  defaultLanguage?: string
  /** Removes Simplified and Traditional Chinese from the interface. */
  chineseDisabled?: boolean
}

/** How the current language was set: picked by the visitor, applied from the admin default, or detected. */
export type InterfaceLanguageSource = 'user' | 'default' | null

const CHINESE_INTERFACE_LANGUAGES: ReadonlySet<string> = new Set([
  'zhCN',
  'zhTW',
])

export function isInterfaceLanguageAllowed(
  code: string | null | undefined,
  policy: InterfaceLanguagePolicy
): boolean {
  if (!code) return false
  if (!INTERFACE_LANGUAGE_OPTIONS.some((lang) => lang.code === code)) {
    return false
  }
  return !(policy.chineseDisabled && CHINESE_INTERFACE_LANGUAGES.has(code))
}

export function getInterfaceLanguageOptions(policy: InterfaceLanguagePolicy) {
  return INTERFACE_LANGUAGE_OPTIONS.filter((lang) =>
    isInterfaceLanguageAllowed(lang.code, policy)
  )
}

/** Map a browser locale such as `fr-FR` or `zh-HK` onto an interface code, or null. */
function matchBrowserLanguage(value: string): string | null {
  const converted = convertDetectedLanguage(value)
  if (INTERFACE_LANGUAGE_OPTIONS.some((lang) => lang.code === converted)) {
    return converted
  }
  const base = converted.split('-')[0]?.toLowerCase()
  return INTERFACE_LANGUAGE_OPTIONS.some((lang) => lang.code === base)
    ? (base as string)
    : null
}

/**
 * Pick the interface language under the site's rules. In order: a language
 * the visitor picked here, the signed-in user's saved language, the admin
 * default, a language detected before (so sites that set no default keep
 * today's behaviour), the browser's languages, then English. Chinese is
 * skipped at every step while it is disabled.
 */
export function resolveInterfaceLanguage(input: {
  current: string
  source: InterfaceLanguageSource
  savedLanguage?: string | null
  browserLanguages: readonly string[]
  policy: InterfaceLanguagePolicy
}): { language: string; source: InterfaceLanguageSource } {
  const allowed = (code: string | null | undefined) =>
    isInterfaceLanguageAllowed(code, input.policy)

  if (input.source === 'user' && allowed(input.current)) {
    return { language: input.current, source: 'user' }
  }
  if (input.savedLanguage) {
    const saved = normalizeInterfaceLanguage(input.savedLanguage)
    if (allowed(saved)) return { language: saved, source: 'user' }
  }
  if (allowed(input.policy.defaultLanguage)) {
    return {
      language: input.policy.defaultLanguage as string,
      source: 'default',
    }
  }
  if (input.source === null && allowed(input.current)) {
    return { language: input.current, source: null }
  }
  for (const browserLanguage of input.browserLanguages) {
    const matched = matchBrowserLanguage(browserLanguage)
    if (allowed(matched)) return { language: matched as string, source: null }
  }
  return { language: 'en', source: null }
}

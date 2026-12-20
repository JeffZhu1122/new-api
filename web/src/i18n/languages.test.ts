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
import { describe, expect, test } from 'vitest'

import {
  convertDetectedLanguage,
  getInterfaceLanguageOptions,
  resolveInterfaceLanguage,
} from './languages'

describe('convertDetectedLanguage', () => {
  test('maps browser BCP-47 Chinese tags onto interface codes', () => {
    expect(convertDetectedLanguage('zh-TW')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-HK')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-MO')).toBe('zhTW')
    expect(convertDetectedLanguage('zh-Hant-TW')).toBe('zhTW')
    expect(convertDetectedLanguage('zh')).toBe('zhCN')
    expect(convertDetectedLanguage('zh-CN')).toBe('zhCN')
    expect(convertDetectedLanguage('zh-Hans')).toBe('zhCN')
  })

  test('keeps already-normalized interface codes stable (localStorage round-trip)', () => {
    // i18next caches `zhTW`/`zhCN` (the supportedLngs codes) to localStorage,
    // and the detector runs this converter on the cached value at every page
    // load — if `zhTW` does not survive the round-trip, a user who picked
    // Traditional Chinese is flipped to Simplified on the next load and the
    // cache is overwritten, making the flip permanent.
    expect(convertDetectedLanguage('zhTW')).toBe('zhTW')
    expect(convertDetectedLanguage('zhCN')).toBe('zhCN')
  })

  test('passes non-Chinese values through unchanged', () => {
    expect(convertDetectedLanguage('en')).toBe('en')
    expect(convertDetectedLanguage('fr-FR')).toBe('fr-FR')
    expect(convertDetectedLanguage('ja')).toBe('ja')
  })
})

describe('resolveInterfaceLanguage', () => {
  const noPolicy = {}

  test('keeps a detected language when the site sets no default', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'ja',
        source: null,
        browserLanguages: ['fr-FR'],
        policy: noPolicy,
      })
    ).toEqual({ language: 'ja', source: null })
  })

  test('applies the admin default to a visitor who picked nothing', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'zhCN',
        source: null,
        browserLanguages: ['zh-CN'],
        policy: { defaultLanguage: 'en' },
      })
    ).toEqual({ language: 'en', source: 'default' })
  })

  test('keeps the visitor pick over the admin default', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'fr',
        source: 'user',
        savedLanguage: 'ja',
        browserLanguages: [],
        policy: { defaultLanguage: 'en' },
      })
    ).toEqual({ language: 'fr', source: 'user' })
  })

  test('uses the signed-in user saved language over the admin default', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'en',
        source: 'default',
        savedLanguage: 'zh-TW',
        browserLanguages: [],
        policy: { defaultLanguage: 'en' },
      })
    ).toEqual({ language: 'zhTW', source: 'user' })
  })

  test('returns to the browser language once a default it applied is cleared', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'en',
        source: 'default',
        browserLanguages: ['de-DE', 'ru-RU'],
        policy: noPolicy,
      })
    ).toEqual({ language: 'ru', source: null })
  })

  test('moves Chinese visitors to the default language when Chinese is off', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'zhCN',
        source: 'user',
        savedLanguage: 'zhCN',
        browserLanguages: ['zh-CN'],
        policy: { chineseDisabled: true, defaultLanguage: 'ja' },
      })
    ).toEqual({ language: 'ja', source: 'default' })
  })

  test('skips Chinese browser languages and a Chinese default when Chinese is off', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'zhTW',
        source: null,
        browserLanguages: ['zh-HK', 'vi-VN'],
        policy: { chineseDisabled: true, defaultLanguage: 'zhCN' },
      })
    ).toEqual({ language: 'vi', source: null })
  })

  test('falls back to English when nothing else is allowed', () => {
    expect(
      resolveInterfaceLanguage({
        current: 'zhCN',
        source: null,
        browserLanguages: ['zh-CN', 'de'],
        policy: { chineseDisabled: true },
      })
    ).toEqual({ language: 'en', source: null })
  })
})

describe('getInterfaceLanguageOptions', () => {
  test('lists every language while Chinese is on', () => {
    expect(getInterfaceLanguageOptions({}).map((lang) => lang.code)).toEqual([
      'zhCN',
      'en',
      'fr',
      'ru',
      'ja',
      'vi',
      'zhTW',
    ])
  })

  test('drops Simplified and Traditional Chinese while Chinese is off', () => {
    expect(
      getInterfaceLanguageOptions({ chineseDisabled: true }).map(
        (lang) => lang.code
      )
    ).toEqual(['en', 'fr', 'ru', 'ja', 'vi'])
  })
})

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
import i18n from 'i18next'
import { useEffect, useMemo } from 'react'

import { getSavedLanguage } from '@/features/auth/lib/auth-redirect'
import { useAuthStore } from '@/stores/auth-store'
import { useSystemConfigStore } from '@/stores/system-config-store'

import {
  getInterfaceLanguageOptions,
  isInterfaceLanguageAllowed,
  normalizeInterfaceLanguage,
  resolveInterfaceLanguage,
  type InterfaceLanguagePolicy,
  type InterfaceLanguageSource,
} from './languages'

/** Records how the cached `i18nextLng` was set, so an admin default never overrides a visitor's pick. */
export const LANGUAGE_SOURCE_STORAGE_KEY = 'i18nextLngSource'

function readLanguageSource(): InterfaceLanguageSource {
  try {
    const value = window.localStorage.getItem(LANGUAGE_SOURCE_STORAGE_KEY)
    return value === 'user' || value === 'default' ? value : null
  } catch {
    return null
  }
}

function writeLanguageSource(source: InterfaceLanguageSource): void {
  try {
    if (source) {
      window.localStorage.setItem(LANGUAGE_SOURCE_STORAGE_KEY, source)
    } else {
      window.localStorage.removeItem(LANGUAGE_SOURCE_STORAGE_KEY)
    }
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

function readBrowserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return []
  if (navigator.languages?.length) return navigator.languages
  return navigator.language ? [navigator.language] : []
}

function currentInterfaceLanguage(): string {
  return i18n.resolvedLanguage || i18n.language || 'en'
}

function readInterfaceLanguagePolicy(): InterfaceLanguagePolicy {
  const config = useSystemConfigStore.getState().config
  return {
    defaultLanguage: config.defaultLanguage,
    chineseDisabled: config.chineseDisabled,
  }
}

/**
 * Switch to a language the visitor picked and remember that they picked it.
 * Returns false, changing nothing, when the site does not offer the language.
 */
export async function chooseInterfaceLanguage(code: string): Promise<boolean> {
  const language = normalizeInterfaceLanguage(code)
  if (!isInterfaceLanguageAllowed(language, readInterfaceLanguagePolicy())) {
    return false
  }
  writeLanguageSource('user')
  if (language !== currentInterfaceLanguage()) {
    await i18n.changeLanguage(language)
  }
  return true
}

/** Bring the current language in line with the site's language rules. */
export async function applyInterfaceLanguagePolicy(
  savedLanguage?: string | null
): Promise<void> {
  const current = currentInterfaceLanguage()
  const result = resolveInterfaceLanguage({
    current,
    source: readLanguageSource(),
    savedLanguage,
    browserLanguages: readBrowserLanguages(),
    policy: readInterfaceLanguagePolicy(),
  })
  writeLanguageSource(result.source)
  if (result.language !== current) {
    await i18n.changeLanguage(result.language)
  }
}

/** Re-apply the language rules whenever they or the signed-in user's saved language change. */
export function useInterfaceLanguagePolicy(): void {
  const defaultLanguage = useSystemConfigStore((s) => s.config.defaultLanguage)
  const chineseDisabled = useSystemConfigStore((s) => s.config.chineseDisabled)
  const savedLanguage = useAuthStore((s) =>
    s.auth.user ? getSavedLanguage(s.auth.user) : undefined
  )

  useEffect(() => {
    void applyInterfaceLanguagePolicy(savedLanguage)
  }, [defaultLanguage, chineseDisabled, savedLanguage])
}

/** The interface languages this site offers. */
export function useInterfaceLanguageOptions() {
  const chineseDisabled = useSystemConfigStore((s) => s.config.chineseDisabled)
  return useMemo(
    () => getInterfaceLanguageOptions({ chineseDisabled }),
    [chineseDisabled]
  )
}

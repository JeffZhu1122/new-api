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
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18next from 'i18next'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { LANGUAGE_SOURCE_STORAGE_KEY } from '@/i18n/interface-language'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { LanguageSwitcher } from '../language-switcher'

beforeEach(async () => {
  window.localStorage.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  await i18next.changeLanguage('en')
})

afterEach(async () => {
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  window.localStorage.clear()
  await i18next.changeLanguage('en')
})

async function openMenu() {
  render(<LanguageSwitcher />)
  await userEvent.click(screen.getByRole('button', { name: 'Change language' }))
  return screen.findAllByRole('menuitem')
}

describe('LanguageSwitcher', () => {
  it('offers both Chinese variants while Chinese is on', async () => {
    const items = await openMenu()

    expect(items.map((item) => item.textContent)).toEqual(
      expect.arrayContaining(['简体中文', '繁體中文', 'English'])
    )
  })

  it('hides Simplified and Traditional Chinese while Chinese is off', async () => {
    useSystemConfigStore.getState().setConfig({ chineseDisabled: true })

    const items = await openMenu()

    expect(items.map((item) => item.textContent)).toEqual([
      'English',
      'Français',
      'Русский',
      '日本語',
      'Tiếng Việt',
    ])
  })

  it('switches language and remembers the pick as the visitor choice', async () => {
    await openMenu()

    await userEvent.click(screen.getByRole('menuitem', { name: '日本語' }))

    expect(i18next.language).toBe('ja')
    expect(window.localStorage.getItem(LANGUAGE_SOURCE_STORAGE_KEY)).toBe(
      'user'
    )
  })
})

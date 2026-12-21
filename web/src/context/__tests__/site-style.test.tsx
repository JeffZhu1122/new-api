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
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  ThemeCustomizationProvider,
  useThemeCustomization,
} from '@/context/theme-customization-provider'

// The modern site style restyles every page through one mark on <body>
// (data-site-style, read by src/styles/modern.css). A color preset the user
// picked keeps its own look, so the mark is only set on the default preset.

function PresetButtons() {
  const customization = useThemeCustomization()
  return (
    <>
      <button
        type='button'
        onClick={() => customization.setPreset('rose-garden')}
      >
        Rose Garden preset
      </button>
      <button type='button' onClick={() => customization.setPreset('default')}>
        Default preset
      </button>
    </>
  )
}

function renderWithSiteStyle(siteStyle: 'classic' | 'modern') {
  return render(
    <ThemeCustomizationProvider siteStyle={siteStyle}>
      <PresetButtons />
    </ThemeCustomizationProvider>
  )
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  for (const name of document.body.getAttributeNames()) {
    if (name.startsWith('data-')) document.body.removeAttribute(name)
  }
})

describe('site style mark', () => {
  it('marks the page modern when the site style is modern on the default preset', () => {
    renderWithSiteStyle('modern')

    expect(document.body).toHaveAttribute('data-site-style', 'modern')
  })

  it('leaves the mark off when the site style is classic', () => {
    renderWithSiteStyle('classic')

    expect(document.body).not.toHaveAttribute('data-site-style')
  })

  it('leaves the mark off when a saved color preset is in use', () => {
    localStorage.setItem('newapi:theme:v1:preset', 'rose-garden')

    renderWithSiteStyle('modern')

    expect(document.body).toHaveAttribute('data-theme-preset', 'rose-garden')
    expect(document.body).not.toHaveAttribute('data-site-style')
  })

  it('follows the user switching to a color preset and back to the default', async () => {
    const user = userEvent.setup()
    renderWithSiteStyle('modern')

    await user.click(screen.getByRole('button', { name: 'Rose Garden preset' }))
    expect(document.body).not.toHaveAttribute('data-site-style')

    await user.click(screen.getByRole('button', { name: 'Default preset' }))
    expect(document.body).toHaveAttribute('data-site-style', 'modern')
  })

  it('drops the mark when the site style changes to classic', () => {
    const view = renderWithSiteStyle('modern')

    view.rerender(
      <ThemeCustomizationProvider siteStyle='classic'>
        <PresetButtons />
      </ThemeCustomizationProvider>
    )

    expect(document.body).not.toHaveAttribute('data-site-style')
  })
})

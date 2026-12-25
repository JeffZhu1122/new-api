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
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import { removeCookie } from '@/lib/cookies'
import type { PageLayout } from '@/lib/page-layout'

import { LayoutProvider, useLayout } from '../layout-provider'
import { PageLayoutProvider } from '../page-layout-provider'

afterEach(() => {
  removeCookie('layout_variant')
  removeCookie('layout_collapsible')
})

function layoutIn(layout: PageLayout) {
  return renderHook(() => useLayout(), {
    wrapper: (props) => (
      <PageLayoutProvider value={layout}>
        <LayoutProvider>{props.children}</LayoutProvider>
      </PageLayoutProvider>
    ),
  }).result
}

it.each<[PageLayout, string]>([
  ['classic', 'inset'],
  ['compact', 'sidebar'],
])(
  'the %s layout starts with the %s sidebar and returns to it on reset',
  (layout, variant) => {
    const result = layoutIn(layout)
    expect(result.current.variant).toBe(variant)

    act(() => result.current.setVariant('floating'))
    expect(result.current.variant).toBe('floating')
    // The choice is the user's own, so it outlives a reload.
    expect(layoutIn(layout).current.variant).toBe('floating')

    act(() => result.current.resetLayout())
    expect(result.current.variant).toBe(variant)
    expect(layoutIn(layout).current.variant).toBe(variant)
  }
)

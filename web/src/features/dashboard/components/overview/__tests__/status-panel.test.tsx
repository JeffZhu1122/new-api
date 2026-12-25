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
import { expect, it } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import type { PageLayout } from '@/lib/page-layout'

import { StatusPanel } from '../status-panel'

function renderPanel(layout: PageLayout, empty: boolean) {
  return render(
    <PageLayoutProvider value={layout}>
      <StatusPanel
        title='FAQ'
        description='Common questions'
        icon={<svg />}
        iconTone='info'
        loading={false}
        empty={empty}
        emptyMessage='No entries'
        size='md'
      >
        First answer
      </StatusPanel>
    </PageLayoutProvider>
  )
}

it('keeps an empty panel in place in the classic layout only', () => {
  const classic = renderPanel('classic', true)
  expect(screen.getByText('FAQ')).toBeVisible()
  expect(screen.getByText('No entries')).toBeVisible()
  classic.unmount()

  const { container } = renderPanel('compact', true)
  expect(container).toBeEmptyDOMElement()
})

it.each<PageLayout>(['classic', 'compact'])(
  'shows the content in the %s layout',
  (layout) => {
    renderPanel(layout, false)
    expect(screen.getByText('FAQ')).toBeVisible()
    expect(screen.getByText('First answer')).toBeVisible()
  }
)

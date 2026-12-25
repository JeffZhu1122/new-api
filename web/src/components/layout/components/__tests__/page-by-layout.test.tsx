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
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { act, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import type { PageLayout } from '@/lib/page-layout'

import { CompactOnlyPage } from '../compact-only-page'
import { pageByLayout } from '../page-by-layout'

it('downloads only the page of the layout in use and follows a change of layout', async () => {
  const classic = vi.fn(async () => ({ default: () => <p>Classic page</p> }))
  const compact = vi.fn(async () => ({ default: () => <p>Compact page</p> }))
  const Page = pageByLayout({ classic, compact })
  const page = (layout: PageLayout) => (
    <PageLayoutProvider value={layout}>
      <Page />
    </PageLayoutProvider>
  )

  const view = await act(async () => render(page('classic')))
  expect(await screen.findByText('Classic page')).toBeVisible()
  expect(compact).not.toHaveBeenCalled()

  await act(async () => view.rerender(page('compact')))
  expect(await screen.findByText('Compact page')).toBeVisible()
  expect(screen.queryByText('Classic page')).not.toBeInTheDocument()
})

it.each<[PageLayout, string]>([
  ['compact', '/wallet/billing'],
  ['classic', '/wallet'],
])(
  'in the %s layout a compact-only page ends up at %s',
  async (layout, path) => {
    const root = createRootRoute()
    const router = createRouter({
      routeTree: root.addChildren([
        createRoute({ getParentRoute: () => root, path: '/wallet' }),
        createRoute({
          getParentRoute: () => root,
          path: '/wallet/billing',
          component: () => (
            <CompactOnlyPage classic={{ to: '/wallet' }}>
              Billing
            </CompactOnlyPage>
          ),
        }),
      ]),
      history: createMemoryHistory({ initialEntries: ['/wallet/billing'] }),
    })
    render(
      <PageLayoutProvider value={layout}>
        <RouterProvider router={router as never} />
      </PageLayoutProvider>
    )

    await vi.waitFor(() => expect(router.state.location.pathname).toBe(path))
    if (layout === 'compact') {
      expect(await screen.findByText('Billing')).toBeVisible()
    }
  }
)

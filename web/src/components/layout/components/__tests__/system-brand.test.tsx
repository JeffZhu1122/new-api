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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { SystemBrand } from '../system-brand'

let client: QueryClient

async function renderInlineBrand(status: Record<string, unknown>) {
  client.setQueryData(STATUS_QUERY_KEY, status)
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <SystemBrand variant='inline' />,
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  window.localStorage.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

afterEach(() => {
  client.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  window.localStorage.clear()
})

describe('SystemBrand inline', () => {
  it('links to the home page while the home page is on', async () => {
    await renderInlineBrand({ system_name: 'Aurora Gateway' })

    expect(
      await screen.findByRole('link', { name: 'Go to home' })
    ).toHaveAttribute('href', '/')
  })

  it('links to the sign-in page when the home page is off with no link', async () => {
    await renderInlineBrand({
      system_name: 'Aurora Gateway',
      home_page_disabled: true,
    })

    expect(
      await screen.findByRole('link', { name: 'Go to home' })
    ).toHaveAttribute('href', '/sign-in')
  })

  it('links to the home page link when one is set', async () => {
    await renderInlineBrand({
      system_name: 'Aurora Gateway',
      home_page_disabled: true,
      home_page_link: 'https://example.com/',
    })

    expect(
      await screen.findByRole('link', { name: 'Go to home' })
    ).toHaveAttribute('href', 'https://example.com/')
  })

  it('ignores a saved link while the home page is on', async () => {
    await renderInlineBrand({
      system_name: 'Aurora Gateway',
      home_page_link: 'https://example.com/',
    })

    expect(
      await screen.findByRole('link', { name: 'Go to home' })
    ).toHaveAttribute('href', '/')
  })
})

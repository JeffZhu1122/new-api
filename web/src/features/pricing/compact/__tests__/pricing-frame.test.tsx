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
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '@/context/direction-provider'
import { ThemeCustomizationProvider } from '@/context/theme-customization-provider'
import { ThemeProvider } from '@/context/theme-provider'
import { api } from '@/lib/api'
import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { useAuthStore } from '@/stores/auth-store'

import { Pricing } from '../pricing'

vi.mock('@visactor/react-vchart', () => ({ VChart: () => null }))
vi.mock('@visactor/vchart', () => ({
  ThemeManager: { setCurrentTheme: vi.fn() },
}))

let client: QueryClient

beforeEach(() => {
  window.localStorage.clear()
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(STATUS_QUERY_KEY, {})
})

afterEach(() => {
  client.clear()
  useAuthStore.setState(useAuthStore.getInitialState(), true)
  vi.restoreAllMocks()
  window.localStorage.clear()
})

// Only /api/pricing varies per test; the public header's own requests get
// empty successful payloads.
function mockPricingResponse(pricing: () => Promise<unknown>) {
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/pricing') return pricing()
    return { data: { success: true, data: '' } }
  })
}

async function renderPricing() {
  const rootRoute = createRootRoute()
  const pricingRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/pricing/',
    component: Pricing,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([pricingRoute]),
    history: createMemoryHistory({ initialEntries: ['/pricing'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <ThemeCustomizationProvider>
          <DirectionProvider>
            <RouterProvider router={router} />
          </DirectionProvider>
        </ThemeCustomizationProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

function mockEmptyCatalog() {
  mockPricingResponse(async () => ({
    data: {
      success: true,
      data: [],
      vendors: [],
      group_ratio: {},
      usable_group: {},
    },
  }))
}

describe('pricing page frame', () => {
  it('keeps the heading and shows a busy placeholder while pricing loads', async () => {
    mockPricingResponse(() => new Promise(() => undefined))

    const { container } = await renderPricing()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Model Square' })
    ).toBeVisible()
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })

  it('shows visitors the site header and the page introduction', async () => {
    mockEmptyCatalog()

    await renderPricing()

    expect(await screen.findByText(/^Discover curated AI models/)).toBeVisible()
    expect(await screen.findByText('⌘K')).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Rankings' })).toBeNull()
  })

  it('opens inside the console for signed-in users, with Rankings one tab away', async () => {
    useAuthStore.getState().auth.setUser({ id: 1, username: 'alice', role: 1 })
    mockEmptyCatalog()

    await renderPricing()

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Model Square' })
    ).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Model Square' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(screen.getByRole('tab', { name: 'Rankings' })).toHaveAttribute(
      'href',
      '/rankings'
    )
    expect(screen.queryByText(/^Discover curated AI models/)).toBeNull()
  })
})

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
import { render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import { useSidebarData } from '@/hooks/use-sidebar-data'
import type { AdminPermissionMatrix } from '@/lib/admin-permissions'
import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { Route as RedemptionCodesRoute } from '@/routes/_authenticated/redemption-codes/index'
import { Route as SubscriptionsRoute } from '@/routes/_authenticated/subscriptions/index'
import { useAuthStore } from '@/stores/auth-store'

const LAYOUTS = ['classic', 'compact'] as const
const CODE_ACTIONS = ['Create Code', 'Delete Invalid', 'Edit', 'Open menu']
const PLAN_ACTIONS = [
  'Create Plan',
  'Edit',
  'Reset subscription quota',
  'Disable',
]

const code = {
  id: 7,
  user_id: 1,
  name: 'welcome',
  key: 'a'.repeat(32),
  status: 1,
  quota: 100,
  created_time: 1,
  redeemed_time: 0,
  expired_time: 0,
  used_user_id: 0,
}
const plan = {
  id: 3,
  title: 'Monthly',
  price_amount: 10,
  currency: 'USD',
  duration_unit: 'month',
  duration_value: 1,
  quota_reset_period: 'never',
  enabled: true,
  sort_order: 0,
  max_purchase_per_user: 0,
  total_amount: 0,
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.getState().auth.reset()
})

function signIn(role: number, granted: AdminPermissionMatrix = {}) {
  useAuthStore.getState().auth.setUser({
    id: 1,
    username: 'alice',
    role,
    permissions: { admin_permissions: granted },
  })
}

/** Opens one of the two pages; a refused visitor lands on "No access". */
async function openPage(
  path: '/redemption-codes/' | '/subscriptions/',
  layout: (typeof LAYOUTS)[number]
) {
  const get = vi.spyOn(api, 'get').mockImplementation(async (url) => {
    let data: unknown = []
    if (url.startsWith('/api/redemption')) data = { items: [code], total: 1 }
    else if (url.startsWith('/api/subscription')) data = [{ plan }]
    return { data: { success: true, data } }
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const root = createRootRoute()
  // The table looks its route up by this ID.
  const authenticated = createRoute({
    getParentRoute: () => root,
    id: '/_authenticated',
  })
  const page =
    path === '/redemption-codes/' ? RedemptionCodesRoute : SubscriptionsRoute
  authenticated.addChildren([
    createRoute({
      getParentRoute: () => authenticated,
      path,
      component: page.options.component,
      validateSearch: page.options.validateSearch as never,
      beforeLoad: page.options.beforeLoad as never,
    }),
  ] as never)
  const forbidden = createRoute({
    getParentRoute: () => root,
    path: '/403',
    component: () => <p>No access</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([authenticated, forbidden]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(
    <PageLayoutProvider value={layout}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>
    </PageLayoutProvider>
  )
  return get
}

function menuUrls(layout: (typeof LAYOUTS)[number]) {
  const client = new QueryClient()
  function Wrapper(props: { children: ReactNode }) {
    return (
      <PageLayoutProvider value={layout}>
        <QueryClientProvider client={client}>
          {props.children}
        </QueryClientProvider>
      </PageLayoutProvider>
    )
  }
  const { result } = renderHook(() => useSidebarData(), { wrapper: Wrapper })
  return result.current.navGroups.flatMap((group) =>
    group.items.map((item) => ('url' in item ? item.url : undefined))
  )
}

describe.each(LAYOUTS)('%s layout', (layout) => {
  it('keeps redemption codes away from an admin root has not granted them to', async () => {
    signIn(ROLE.ADMIN)
    expect(menuUrls(layout)).not.toContain('/redemption-codes')
    expect(menuUrls(layout)).toContain('/subscriptions')

    const get = await openPage('/redemption-codes/', layout)
    expect(await screen.findByText('No access')).toBeVisible()
    expect(get).not.toHaveBeenCalled()
  })

  it('lets an admin who may only view codes see them without changing them', async () => {
    signIn(ROLE.ADMIN, { redemption: { read: true, write: false } })
    expect(menuUrls(layout)).toContain('/redemption-codes')

    await openPage('/redemption-codes/', layout)
    expect(await screen.findByText('welcome')).toBeVisible()
    for (const name of CODE_ACTIONS) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })

  it.each([
    ['root', ROLE.SUPER_ADMIN, {}],
    [
      'a granted admin',
      ROLE.ADMIN,
      { redemption: { read: true, write: true } },
    ],
  ])('lets %s manage codes', async (_who, role, granted) => {
    signIn(role, granted)
    await openPage('/redemption-codes/', layout)
    expect(await screen.findByText('welcome')).toBeVisible()
    for (const name of CODE_ACTIONS) {
      expect(screen.getByRole('button', { name })).toBeVisible()
    }
  })

  it('shows plans to every admin and lets only a granted one change them', async () => {
    signIn(ROLE.ADMIN)
    const get = await openPage('/subscriptions/', layout)
    expect(await screen.findByText('Monthly')).toBeVisible()
    for (const name of PLAN_ACTIONS) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
    // Only root may read the system settings.
    expect(get.mock.calls.map(([url]) => url)).not.toContain('/api/option/')
  })

  it('lets a granted admin manage plans', async () => {
    signIn(ROLE.ADMIN, { subscription_plan: { write: true } })
    await openPage('/subscriptions/', layout)
    expect(await screen.findByText('Monthly')).toBeVisible()
    for (const name of PLAN_ACTIONS) {
      expect(screen.getByRole('button', { name })).toBeEnabled()
    }
  })
})

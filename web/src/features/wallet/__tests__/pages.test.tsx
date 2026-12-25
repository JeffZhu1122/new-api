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
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import { api } from '@/lib/api'
import type { PageLayout } from '@/lib/page-layout'
import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { Route as BillingRoute } from '@/routes/_authenticated/wallet/billing'
import { Route as CheckinRoute } from '@/routes/_authenticated/wallet/check-in'
import { Route as RechargeRoute } from '@/routes/_authenticated/wallet/index'
import { Route as ReferralRoute } from '@/routes/_authenticated/wallet/referral'
import { Route as WalletRoute } from '@/routes/_authenticated/wallet/route'
import { Route as SubscriptionsRoute } from '@/routes/_authenticated/wallet/subscriptions'

afterEach(() => vi.restoreAllMocks())

const user = {
  id: 1,
  username: 'alice',
  quota: 0,
  used_quota: 0,
  request_count: 1604,
  aff_quota: 0,
  aff_history_quota: 0,
  aff_count: 0,
}
const replies: Record<string, unknown> = {
  '/api/user/self': user,
  '/api/user/topup/info': { pay_methods: [], amount_options: [], discount: {} },
  '/api/user/aff': 'ABCD',
  '/api/user/checkin': { stats: { records: [] } },
  '/api/subscription/plans': [],
  '/api/subscription/self': { subscriptions: [], all_subscriptions: [] },
}

/** Opens the wallet at an address; any list the test left out is empty. */
async function openWallet(
  address: string,
  status: object = {},
  layout: PageLayout = 'compact'
) {
  const get = vi.spyOn(api, 'get').mockImplementation(async (url) => ({
    data: {
      success: true,
      data: replies[url.split('?')[0]] ?? { items: [], total: 0 },
    },
  }))
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(STATUS_QUERY_KEY, status)
  const root = createRootRoute()
  const wallet = createRoute({
    getParentRoute: () => root,
    path: '/wallet',
    component: WalletRoute.options.component,
  })
  const pages = Object.entries({
    '/': RechargeRoute,
    '/subscriptions': SubscriptionsRoute,
    '/billing': BillingRoute,
    '/check-in': CheckinRoute,
    '/referral': ReferralRoute,
  }).map(([path, page]) =>
    createRoute({
      getParentRoute: () => wallet,
      path,
      component: page.options.component,
      validateSearch: page.options.validateSearch as never,
      beforeLoad: page.options.beforeLoad as never,
    })
  )
  wallet.addChildren(pages as never)
  const router = createRouter({
    routeTree: root.addChildren([wallet]),
    history: createMemoryHistory({ initialEntries: [address] }),
  })
  render(
    <PageLayoutProvider value={layout}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>
    </PageLayoutProvider>
  )
  await (layout === 'compact'
    ? screen.findAllByRole('tab')
    : screen.findByText('Add Funds'))
  return { get, router }
}

function selectedTab() {
  return screen.getByRole('tab', { selected: true }).textContent
}

it('shows one section at a time and keeps the balance in place between tabs', async () => {
  const { get, router } = await openWallet('/wallet', { checkin_enabled: true })
  expect(await screen.findByText('Add Funds')).toBeVisible()
  expect(await screen.findByText('1,604')).toBeVisible()
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'Recharge',
    'Subscriptions',
    'Billing History',
    'Daily Check-in',
    'Referral Program',
  ])
  expect(selectedTab()).toBe('Recharge')

  await userEvent.click(screen.getByRole('tab', { name: 'Billing History' }))

  expect(await screen.findByText('No billing records found')).toBeVisible()
  expect(router.state.location.pathname).toBe('/wallet/billing')
  expect(selectedTab()).toBe('Billing History')
  expect(screen.queryByText('Add Funds')).not.toBeInTheDocument()
  expect(screen.getByText('1,604')).toBeVisible()
  expect(
    get.mock.calls.filter(([url]) => url === '/api/user/self')
  ).toHaveLength(1)
})

it.each([
  ['/wallet?show_history=true', '/wallet/billing'],
  ['/wallet?pay=success', '/wallet/subscriptions'],
  ['/wallet?pay=fail', '/wallet/subscriptions'],
])('a payment returning to %s lands on %s', async (from, to) => {
  const { router } = await openWallet(from)

  expect(router.state.location.href).toBe(to)
})

it('leaves check-in out while the site has it switched off', async () => {
  const { router } = await openWallet('/wallet/check-in', {
    checkin_enabled: false,
  })

  await waitFor(() => expect(router.state.location.pathname).toBe('/wallet'))
  expect(
    screen.queryByRole('tab', { name: 'Daily Check-in' })
  ).not.toBeInTheDocument()
})

it('says so when there is no plan to subscribe to', async () => {
  await openWallet('/wallet/subscriptions')

  expect(await screen.findByText('No plans available')).toBeVisible()
})

it('the classic layout keeps balance, recharge and referral on one page', async () => {
  await openWallet('/wallet', {}, 'classic')

  expect(screen.queryByRole('tab', { name: 'Recharge' })).toBeNull()
  expect(await screen.findByText('Referral Program')).toBeVisible()
  expect(await screen.findByText('1,604')).toBeVisible()
  expect(screen.queryByText('No billing records found')).toBeNull()
})

it.each(['/wallet?show_history=true', '/wallet/billing'])(
  'the classic layout shows the billing history over the wallet for %s',
  async (address) => {
    const { router } = await openWallet(address, {}, 'classic')

    expect(await screen.findByText('No billing records found')).toBeVisible()
    expect(router.state.location.pathname).toBe('/wallet')
  }
)

it.each(['/wallet/subscriptions', '/wallet/referral'])(
  'the classic layout leads %s to the wallet page',
  async (address) => {
    const { router } = await openWallet(address, {}, 'classic')

    expect(router.state.location.pathname).toBe('/wallet')
  }
)

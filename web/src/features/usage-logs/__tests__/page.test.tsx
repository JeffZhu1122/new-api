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
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import type { PageLayout } from '@/lib/page-layout'
import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { useAuthStore } from '@/stores/auth-store'

import { UsageLogs } from '../index'

vi.mock('../components/usage-logs-table', () => ({
  UsageLogsTable: (props: { logCategory: string }) => (
    <p>{`table: ${props.logCategory}`}</p>
  ),
}))

afterEach(() => {
  useAuthStore.setState(useAuthStore.getInitialState(), true)
})

async function openLogs(section: string, layout: PageLayout, admin = {}) {
  useAuthStore.getState().auth.setUser({ id: 1, username: 'alice', role: 1 })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(STATUS_QUERY_KEY, {
    SidebarModulesAdmin: JSON.stringify(admin),
  })
  const root = createRootRoute()
  const auth = createRoute({ getParentRoute: () => root, id: '_authenticated' })
  const logs = createRoute({
    getParentRoute: () => auth,
    path: '/usage-logs/$section',
    component: UsageLogs,
  })
  const router = createRouter({
    routeTree: root.addChildren([auth.addChildren([logs])]),
    history: createMemoryHistory({
      initialEntries: [`/usage-logs/${section}`],
    }),
  })
  render(
    <PageLayoutProvider value={layout}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>
    </PageLayoutProvider>
  )
  await screen.findByText(`table: ${section}`)
  return router
}

const tabNames = () =>
  screen.queryAllByRole('tab').map((tab) => tab.textContent)

it('the compact layout switches between all three logs under one title', async () => {
  await openLogs('common', 'compact')

  expect(screen.getByRole('heading', { name: 'Request Logs' })).toBeVisible()
  expect(tabNames()).toEqual(['Usage Logs', 'Task Logs', 'Drawing Logs'])
  await userEvent.click(screen.getByRole('tab', { name: 'Task Logs' }))
  expect(await screen.findByText('table: task')).toBeVisible()
})

it('the classic layout has a page for usage logs and one for the task logs', async () => {
  await openLogs('common', 'classic')

  expect(screen.getByRole('heading', { name: 'Common Logs' })).toBeVisible()
  expect(tabNames()).toEqual([])
})

it('the classic task page switches between drawing and task logs', async () => {
  const router = await openLogs('drawing', 'classic')

  expect(screen.getByRole('heading', { name: 'Task Logs' })).toBeVisible()
  expect(tabNames()).toEqual(['Drawing Logs', 'Task Logs'])
  await userEvent.click(screen.getByRole('tab', { name: 'Task Logs' }))
  expect(await screen.findByText('table: task')).toBeVisible()
  expect(router.state.location.pathname).toBe('/usage-logs/task')
})

it('the classic task page shows no switch when only one log is visible', async () => {
  await openLogs('task', 'classic', {
    console: { enabled: true, midjourney: false },
  })

  expect(tabNames()).toEqual([])
})

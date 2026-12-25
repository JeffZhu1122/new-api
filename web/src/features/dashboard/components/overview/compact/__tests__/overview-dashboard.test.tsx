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
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getUserOverview } from '@/features/dashboard/api'
import type { UserOverview } from '@/features/dashboard/types'
import { useAuthStore } from '@/stores/auth-store'

import {
  buildTrendBuckets,
  getChangePercent,
  getOverviewPeriod,
  getRunwayDays,
} from '../../../../lib/overview'
import { OverviewDashboard } from '../overview-dashboard'

const site = vi.hoisted(() => ({ status: {} as Record<string, unknown> }))

vi.mock('@/hooks/use-status', () => ({
  useStatus: () => ({ status: site.status, loading: false }),
}))
vi.mock('@/hooks/use-self-balance', () => ({
  SELF_BALANCE_QUERY_KEY: ['balance'],
  useSelfBalance: () => 5_000_000,
}))
vi.mock('@/features/dashboard/api', () => ({
  getUserOverview: vi.fn(),
  getUptimeStatus: vi.fn(async () => ({ success: true, data: [] })),
}))
vi.mock('@/features/usage-logs/api', () => ({
  getRecentUserLogs: vi.fn(async () => ({ success: true, data: [] })),
}))
vi.mock('../usage-trend-chart', () => ({ UsageTrendChart: () => null }))

const overview: UserOverview = {
  usage: {
    total: { quota: 500_000, count: 12, token_used: 3400 },
    previous: { quota: 250_000, count: 24, token_used: 0 },
    trend: [],
    models: [
      { model_name: 'qwen3-max', quota: 500_000, count: 12, token_used: 3400 },
    ],
  },
  keys: {
    total: 3,
    usable: 2,
    attention: [
      {
        id: 7,
        name: 'batch',
        reason: 'exhausted',
        expired_time: -1,
        remain_quota: 0,
      },
    ],
    top: [{ id: 8, name: 'web', quota: 500_000, count: 12 }],
  },
  tasks: { running: 0, succeeded: 0, failed: 0 },
  subscriptions: [],
}

async function renderOverview(data: UserOverview) {
  vi.mocked(getUserOverview).mockResolvedValue({ success: true, data })
  const router = createRouter({
    routeTree: createRootRoute({ component: OverviewDashboard }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>
  )
  await screen.findByText('Recent requests')
}

describe('OverviewDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    site.status = {}
    useAuthStore.setState((state) => ({
      auth: {
        ...state.auth,
        user: {
          id: 1,
          username: 'alice',
          role: 1,
          used_quota: 1_000_000,
          request_count: 77,
        } as never,
      },
    }))
  })

  it('sums up usage and names the keys to look at', async () => {
    await renderOverview(overview)

    expect(screen.getByText('2 of 3 usable')).toBeInTheDocument()
    const stopped = screen.getByText('batch').closest('li') as HTMLElement
    expect(within(stopped).getByText('Out of quota')).toBeInTheDocument()
    expect(screen.getByText('qwen3-max')).toBeInTheDocument()
    // Spending doubled, requests halved, and tokens have nothing before them.
    expect(screen.getAllByText('vs. previous')).toHaveLength(2)
  })

  it('leaves out panels that have nothing to show', async () => {
    await renderOverview(overview)

    for (const title of [
      'Task Logs',
      'My Subscriptions',
      'API Info',
      'Announcements',
      'FAQ',
      'Uptime',
      'Performance health',
    ]) {
      expect(screen.queryByText(title)).not.toBeInTheDocument()
    }
  })

  it('shows all-time figures instead of zeros while usage is not collected', async () => {
    await renderOverview({ ...overview, usage: null })

    expect(screen.getByText('Total Usage')).toBeInTheDocument()
    expect(screen.getByText('77')).toBeInTheDocument()
    expect(screen.queryByText('Usage trend')).not.toBeInTheDocument()
  })

  it('offers only ranges the site lets users search', async () => {
    site.status = { log_max_range_days: 7 }
    await renderOverview(overview)

    const ranges = screen.getByRole('group', { name: 'Time range' })
    expect(within(ranges).getAllByRole('button')).toHaveLength(2)

    await userEvent.click(
      within(ranges).getByRole('button', { name: '24 hours' })
    )
    const { start_timestamp, end_timestamp } =
      vi.mocked(getUserOverview).mock.lastCall?.[0] ?? {}
    expect(Number(end_timestamp) - Number(start_timestamp)).toBeLessThan(86400)
  })

  it('sends a user without keys to create one', async () => {
    await renderOverview({
      ...overview,
      keys: { total: 0, usable: 0, attention: [], top: [] },
    })

    expect(
      screen.getByRole('button', { name: 'Create API Key' })
    ).toHaveAttribute('href', '/keys')
  })
})

describe('overview figures', () => {
  it('puts hourly points into whole local days and keeps empty days', () => {
    const now = new Date(2026, 11, 24, 15, 30)
    const period = getOverviewPeriod('7d', now)
    const at = (day: number, hour: number) =>
      new Date(2026, 11, day, hour).getTime() / 1000
    const point = { quota: 1, count: 2, token_used: 3 }

    const buckets = buildTrendBuckets(
      [
        { created_at: at(18, 0), ...point },
        { created_at: at(18, 23), ...point },
        { created_at: at(24, 15), ...point },
      ],
      period
    )

    expect(period.start).toBe(at(18, 0))
    expect(buckets.map((bucket) => bucket.count)).toEqual([4, 0, 0, 0, 0, 0, 2])
  })

  it('compares only with a period that had usage', () => {
    expect(getChangePercent(150, 100)).toBe(50)
    expect(getChangePercent(0, 100)).toBe(-100)
    expect(getChangePercent(5, 0)).toBeNull()
  })

  it('estimates how long the balance lasts', () => {
    const period = { range: '7d' as const, start: 0, end: 7 * 86400 }
    expect(getRunwayDays(1000, 700, period)).toBe(10)
    expect(getRunwayDays(1000, 0, period)).toBeNull()
    expect(getRunwayDays(0, 700, period)).toBeNull()
  })
})

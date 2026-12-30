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
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import { api } from '@/lib/api'
import type { PageLayout } from '@/lib/page-layout'

import type { LogStatistics } from '../../types'
import { CommonLogsStats } from '../common-logs-stats'
import { UsageLogsProvider } from '../usage-logs-provider'

const clients: QueryClient[] = []

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  for (const client of clients.splice(0)) client.clear()
})

function renderStats(
  rate: Partial<LogStatistics>,
  layout: PageLayout = 'compact',
  loadQuota: (url: string) => number | Promise<number> = () => 1000
) {
  const get = vi.spyOn(api, 'get').mockImplementation(async (url) => {
    const rateOnly = String(url).includes('rate_only=true')
    return {
      data: {
        success: true,
        data: rateOnly
          ? { quota: 0, rpm: 0, tpm: 0, ...rate }
          : {
              quota: await loadQuota(String(url)),
              rpm: 0,
              tpm: 0,
              rate_source: 'redis',
            },
      },
    }
  })
  const root = createRootRoute()
  const auth = createRoute({ getParentRoute: () => root, id: '_authenticated' })
  const logs = createRoute({
    getParentRoute: () => auth,
    path: '/usage-logs/$section',
    component: () => (
      <UsageLogsProvider>
        <CommonLogsStats />
      </UsageLogsProvider>
    ),
    validateSearch: (search: Record<string, unknown>) => search,
  })
  const router = createRouter({
    routeTree: root.addChildren([auth.addChildren([logs])]),
    history: createMemoryHistory({
      initialEntries: ['/usage-logs/common?model=gpt-4o'],
    }),
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  clients.push(client)
  render(
    <PageLayoutProvider value={layout}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </PageLayoutProvider>
  )
  const selectRange = (startTime: number, endTime: number) =>
    act(() =>
      router.navigate({
        to: '/usage-logs/$section',
        params: { section: 'common' },
        search: { startTime, endTime },
      })
    )
  return { get, selectRange }
}

function badgeValue(label: string) {
  return screen.getByText(label).parentElement
}

/** The TPM opens into its parts; each part's value follows its label. */
async function openTokenSplit() {
  await userEvent.click(await screen.findByRole('button', { name: /^TPM/ }))
  await screen.findByText('Input TPM')
  return (label: string) => screen.getByText(label).nextElementSibling
}

it('shows the live token split from a rate-only poll with the same filters', async () => {
  const { get } = renderStats({
    rpm: 12,
    tpm: 1500,
    tpm_input: 1000,
    tpm_cache_read: 300,
    tpm_cache_write: 100,
    tpm_output: 100,
    rate_source: 'redis',
  })

  await screen.findByText('RPM')
  await vi.waitFor(() => expect(badgeValue('RPM')).toHaveTextContent('12'))
  expect(badgeValue('TPM')).toHaveTextContent('1,500')
  const part = await openTokenSplit()
  expect(part('Input TPM')).toHaveTextContent('1,000')
  expect(part('Cache read TPM')).toHaveTextContent('300')
  expect(part('Cache write TPM')).toHaveTextContent('100')
  expect(part('Output TPM')).toHaveTextContent('100')

  const urls = get.mock.calls.map(([url]) => String(url))
  const ratePoll = urls.find((url) => url.includes('rate_only=true'))
  // The model search box is a contains match, sent as %gpt-4o%.
  expect(ratePoll).toContain('model_name=%25gpt-4o%25')
  expect(urls.some((url) => !url.includes('rate_only'))).toBe(true)
})

it('shows dashes when the live statistics are unavailable', async () => {
  renderStats({ rpm: 0, tpm: 0, rate_source: 'unavailable' })

  await screen.findByText('RPM')
  await vi.waitFor(() => expect(badgeValue('RPM')).toHaveTextContent('-'))
  const part = await openTokenSplit()
  expect(part('Input TPM')).toHaveTextContent('-')
})

it('notes counts that cover this server instance only', async () => {
  renderStats({ rpm: 3, tpm: 30, tpm_input: 30, rate_source: 'memory' })

  expect(
    await screen.findByText('Counted on this server instance only.')
  ).toBeInTheDocument()
  expect(badgeValue('RPM')).toHaveTextContent('3')
})

it('explains the dashes when a metric filter narrows the logs', async () => {
  renderStats({ rpm: 0, tpm: 0, rate_source: 'filter_unsupported' })

  expect(
    await screen.findByText(
      'Live RPM / TPM cannot apply the token, use time, TTFT, status code, stream mode, response model or request processing filters.'
    )
  ).toBeInTheDocument()
  expect(badgeValue('RPM')).toHaveTextContent('-')
  const part = await openTokenSplit()
  expect(part('Output TPM')).toHaveTextContent('-')
})

it('shows the token split beside the other figures in the classic layout', async () => {
  renderStats(
    {
      rpm: 12,
      tpm: 1500,
      tpm_input: 1000,
      tpm_cache_read: 300,
      tpm_cache_write: 100,
      tpm_output: 100,
      rate_source: 'memory',
    },
    'classic'
  )

  await screen.findByText('Input TPM')
  await vi.waitFor(() => expect(badgeValue('RPM')).toHaveTextContent('12'))
  expect(badgeValue('TPM')).toHaveTextContent('1,500')
  expect(badgeValue('Input TPM')).toHaveTextContent('1,000')
  expect(badgeValue('Cache read TPM')).toHaveTextContent('300')
  expect(badgeValue('Cache write TPM')).toHaveTextContent('100')
  expect(badgeValue('Output TPM')).toHaveTextContent('100')
  expect(
    screen.getByText('Counted on this server instance only.')
  ).toBeInTheDocument()
})

const december = { startTime: 1_796_054_400_000, endTime: 1_798_214_299_000 }

it.each(['compact', 'classic'] as const)(
  'shows the usage as loading until the newly selected range is summed in the %s layout',
  async (layout) => {
    let finishMonth = (_quota: number) => {}
    const month = new Promise<number>((resolve) => {
      finishMonth = resolve
    })
    const { selectRange } = renderStats(
      { rpm: 12, tpm: 1500, rate_source: 'redis' },
      layout,
      (url) => (url.includes('start_timestamp=1796054400') ? month : 500_000)
    )
    await screen.findByText('Usage')
    await vi.waitFor(() => expect(badgeValue('Usage')).toHaveTextContent('$1'))

    await selectRange(december.startTime, december.endTime)

    expect(badgeValue('Usage')).toHaveTextContent('Loading...')
    expect(badgeValue('Usage')).not.toHaveTextContent('$')
    expect(badgeValue('RPM')).toHaveTextContent('12')

    await act(async () => finishMonth(25_000_000))
    await vi.waitFor(() => expect(badgeValue('Usage')).toHaveTextContent('$50'))
  }
)

it.each(['compact', 'classic'] as const)(
  'shows a dash instead of an amount when the usage cannot be summed in the %s layout',
  async (layout) => {
    const { selectRange } = renderStats(
      { rpm: 12, tpm: 1500, rate_source: 'redis' },
      layout,
      (url) => {
        if (!url.includes('start_timestamp=1796054400')) return 500_000
        throw new Error('timeout')
      }
    )
    await screen.findByText('Usage')
    await vi.waitFor(() => expect(badgeValue('Usage')).toHaveTextContent('$1'))

    await selectRange(december.startTime, december.endTime)

    await vi.waitFor(() =>
      expect(badgeValue('Usage')).toHaveTextContent(/^Usage-$/)
    )
    expect(badgeValue('RPM')).toHaveTextContent('12')
  }
)

it.each(['compact', 'classic'] as const)(
  'hides the cached amount while a revisited range refreshes and after it fails in the %s layout',
  async (layout) => {
    let month: number | Promise<number> = 25_000_000
    const { selectRange } = renderStats(
      { rpm: 12, tpm: 1500, rate_source: 'redis' },
      layout,
      (url) => (url.includes('start_timestamp=1796054400') ? month : 0)
    )
    await screen.findByText('Usage')
    await selectRange(december.startTime, december.endTime)
    await screen.findByText('$50')
    await selectRange(december.startTime + 86_400_000, december.endTime)
    await screen.findByText('$0')

    let failRefresh!: (error: Error) => void
    month = new Promise<number>((_, reject) => {
      failRefresh = reject
    })
    await selectRange(december.startTime, december.endTime)

    expect.soft(badgeValue('Usage')).toHaveTextContent(/^UsageLoading\.\.\.$/)
    await act(async () => failRefresh(new Error('timeout')))
    await vi.waitFor(() =>
      expect(badgeValue('Usage')).toHaveTextContent(/^Usage-$/)
    )
    expect(badgeValue('RPM')).toHaveTextContent('12')
  }
)

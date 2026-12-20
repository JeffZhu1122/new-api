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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { Footer } from '../footer'

let client: QueryClient

beforeEach(() => {
  window.localStorage.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  // The footer only reads the shared /api/status cache.
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    throw new Error(`Unexpected footer request: ${url}`)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  client.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  window.localStorage.clear()
})

async function renderFooter(
  status: Record<string, unknown> = {},
  footerProps: {
    showProjectAttribution?: boolean
    contentClassName?: string
    align?: 'start' | 'center'
  } = {}
) {
  client.setQueryData(STATUS_QUERY_KEY, status)
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <Footer {...footerProps} />,
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

describe('Footer', () => {
  it('in the default footer keeps the project attribution link opening in a new tab', async () => {
    await renderFooter()

    const attribution = await screen.findByRole('link', { name: 'New API' })
    expect(attribution).toHaveAttribute(
      'href',
      'https://github.com/QuantumNous/new-api'
    )
    expect(attribution).toHaveAttribute('target', '_blank')
  })

  it('with legal pages enabled links both from the copyright row', async () => {
    await renderFooter({
      user_agreement_enabled: true,
      privacy_policy_enabled: true,
    })

    expect(
      await screen.findByRole('link', { name: 'User Agreement' })
    ).toHaveAttribute('href', '/user-agreement')
    expect(
      screen.getByRole('link', { name: 'Privacy Policy' })
    ).toHaveAttribute('href', '/privacy-policy')
  })

  it('with custom footer HTML drops scripts and event handlers but keeps new-tab links', async () => {
    useSystemConfigStore.getState().setConfig({
      footerHtml:
        '<a href="https://beian.example/1" target="_blank">ICP 1</a>' +
        '<img src="x" onerror="window.__footerXss = 1">' +
        '<script>window.__footerXss = 2</script>' +
        '<a href="javascript:window.__footerXss = 3">bad link</a>',
    })
    const { container } = await renderFooter()

    const filing = await screen.findByRole('link', { name: 'ICP 1' })
    expect(filing).toHaveAttribute('href', 'https://beian.example/1')
    expect(filing).toHaveAttribute('target', '_blank')
    expect(filing.getAttribute('rel')?.split(' ')).toEqual(
      expect.arrayContaining(['noopener', 'noreferrer'])
    )
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('[onerror]')).toBeNull()
    expect(screen.getByText('bad link')).not.toHaveAttribute('href')
  })

  it('with the project attribution turned off renders no attribution link', async () => {
    await renderFooter({}, { showProjectAttribution: false })

    expect(await screen.findByText(/^© \d{4} New API\./)).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'New API' })
    ).not.toBeInTheDocument()
  })

  it('with custom footer HTML and the attribution turned off keeps only the custom footer', async () => {
    useSystemConfigStore.getState().setConfig({
      footerHtml: '<span>Shimmer footer</span>',
    })
    const { container } = await renderFooter(
      {},
      { showProjectAttribution: false }
    )

    expect(await screen.findByText('Shimmer footer')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'New API' })
    ).not.toBeInTheDocument()
    expect(container.querySelector('footer')?.textContent).not.toContain(
      'Designed and developed'
    )
  })

  it('with a content class applies it to the column holding the brand and copyright', async () => {
    const { container } = await renderFooter(
      {},
      { showProjectAttribution: false, contentClassName: 'max-w-[83rem]' }
    )

    const copyright = await screen.findByText(/^© \d{4} New API\./)
    const column = container.querySelector('footer > .max-w-\\[83rem\\]')
    expect(column).toContainElement(copyright)
    expect(column?.querySelector('img')).toHaveAttribute('alt', 'New API')
  })

  it('by default puts the brand on the left and the copyright row across', async () => {
    await renderFooter()

    const copyright = await screen.findByText(/^© \d{4} New API\./)
    const row = copyright.closest('footer')?.querySelector('.border-t')
    expect(row).toHaveClass('justify-between', 'sm:flex-row')
    expect(copyright.parentElement).toHaveClass('sm:justify-start')
  })

  it('centred stacks the brand and the copyright on the centre line', async () => {
    await renderFooter({}, { showProjectAttribution: false, align: 'center' })

    const copyright = await screen.findByText(/^© \d{4} New API\./)
    const row = copyright.closest('footer')?.querySelector('.border-t')
    expect(row).toHaveClass('justify-center')
    expect(row).not.toHaveClass('sm:flex-row')
    expect(copyright.parentElement).not.toHaveClass('sm:justify-start')
    const brand = screen
      .getByRole('img', { name: 'New API' })
      .closest('a')?.parentElement
    expect(brand).toHaveClass('items-center')
    expect(brand?.parentElement).toHaveClass('items-center', 'text-center')
    expect(brand?.parentElement).not.toHaveClass('md:flex-row')
  })

  it('centred with custom footer HTML keeps the custom footer on the centre line', async () => {
    useSystemConfigStore.getState().setConfig({
      footerHtml: '<span>Shimmer footer</span>',
    })
    await renderFooter({}, { align: 'center' })

    const html = (await screen.findByText('Shimmer footer')).closest(
      '.custom-footer'
    )
    expect(html).toHaveClass('text-center')
    expect(html).not.toHaveClass('sm:text-left')
    expect(html?.parentElement).not.toHaveClass('sm:flex-row')
  })

  it('with legal pages disabled renders no legal links', async () => {
    await renderFooter()

    await screen.findByRole('link', { name: 'New API' })
    expect(
      screen.queryByRole('link', { name: 'User Agreement' })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Privacy Policy' })
    ).not.toBeInTheDocument()
  })
})

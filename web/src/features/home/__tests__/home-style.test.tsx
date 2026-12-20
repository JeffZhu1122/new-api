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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { Home } from '..'

let client: QueryClient

beforeEach(() => {
  window.localStorage.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/home_page_content') {
      return { data: { success: true, data: '' } }
    }
    throw new Error(`Unexpected home request: ${url}`)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  client.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  window.localStorage.clear()
})

async function renderHome(status: Record<string, unknown>) {
  client.setQueryData(STATUS_QUERY_KEY, status)
  const router = createRouter({
    routeTree: createRootRoute({ component: Home }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

describe('home page style', () => {
  it('shows the classic home page when no style is set', async () => {
    await renderHome({})

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Unified API Gateway for/,
      })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Every major open model, behind one API.',
      })
    ).not.toBeInTheDocument()
  })

  it('shows the modern home page when the style is modern', async () => {
    await renderHome({ home_page_style: 'modern' })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Every major open model, behind one API.',
      })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /Unified API Gateway for/ })
    ).not.toBeInTheDocument()
  })

  it('leaves the project attribution out of the modern home page footer', async () => {
    const { container } = await renderHome({ home_page_style: 'modern' })

    await screen.findByRole('heading', {
      level: 1,
      name: 'Every major open model, behind one API.',
    })
    const footer = container.querySelector('footer') as HTMLElement
    expect(within(footer).getByText(/^© \d{4} New API\./)).toBeInTheDocument()
    expect(
      container.querySelector(
        'a[href="https://github.com/QuantumNous/new-api"]'
      )
    ).toBeNull()
  })

  it('lists only open models, those outside mainland China first', async () => {
    const { container } = await renderHome({ home_page_style: 'modern' })

    const heading = await screen.findByRole('heading', {
      name: 'Open model families, one request format',
    })
    const list = within(heading.closest('section') as HTMLElement).getByRole(
      'list'
    )
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual([
      'LlamaMeta',
      'MistralMistral AI',
      'GemmaGoogle',
      'gpt-ossOpenAI',
      'DeepSeekDeepSeek',
      'QwenAlibaba Cloud',
      'KimiMoonshot AI',
      'GLMZ.ai',
    ])
    expect(container.textContent).not.toMatch(
      /\b(GPT|Claude|Gemini|Doubao|Anthropic|ByteDance)\b/
    )
  })

  it('links the signed-out modern actions to sign-up and pricing', async () => {
    await renderHome({ home_page_style: 'modern' })

    const getStarted = await screen.findAllByRole('button', {
      name: 'Get Started',
    })
    expect(getStarted.map((el) => el.getAttribute('href'))).toEqual([
      '/sign-up',
      '/sign-up',
    ])
    const pricing = screen.getAllByRole('button', { name: 'View Pricing' })
    expect(pricing.map((el) => el.getAttribute('href'))).toEqual([
      '/pricing',
      '/pricing',
    ])
  })

  it('builds the example request from the configured server address', async () => {
    await renderHome({
      home_page_style: 'modern',
      server_address: 'https://api.example.com/',
    })

    const quickStart = (
      await screen.findByRole('heading', {
        name: 'From sign-up to the first request',
      })
    ).closest('section') as HTMLElement
    expect(
      within(quickStart).getByText(
        'curl https://api.example.com/v1/chat/completions \\'
      )
    ).toBeInTheDocument()
  })
})

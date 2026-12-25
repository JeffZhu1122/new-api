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
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { PageLayoutProvider } from '@/context/page-layout-provider'
import { api } from '@/lib/api'
import type { PageLayout } from '@/lib/page-layout'
import { useAuthStore } from '@/stores/auth-store'

import { Playground } from '../../../index'

function mockScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)' && wide,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function renderPlayground(layout: PageLayout = 'compact') {
  return render(
    <PageLayoutProvider value={layout}>
      <QueryClientProvider client={new QueryClient()}>
        <Playground />
      </QueryClientProvider>
    </PageLayoutProvider>
  )
}

beforeEach(() => {
  localStorage.clear()
  useAuthStore.setState((state) => ({
    auth: { ...state.auth, user: { id: 7, username: 'alice', role: 1 } },
  }))
  vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: [] } })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  useAuthStore.getState().auth.reset()
})

it('keeps the parameters beside the conversation and remembers that they were closed', async () => {
  mockScreen(true)
  const first = renderPlayground()
  const name = { name: 'Parameter settings' }
  expect(screen.getByRole('complementary', name)).toBeVisible()
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Parameters' })).toBeEnabled()
  )
  await userEvent.click(screen.getByRole('button', { name: 'Parameters' }))
  expect(screen.queryByRole('complementary', name)).not.toBeInTheDocument()

  first.unmount()
  renderPlayground()
  expect(screen.queryByRole('complementary', name)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Parameters' }))
  expect(screen.getByRole('complementary', name)).toBeVisible()
})

it('opens the parameters in a sheet where there is no room beside the conversation', async () => {
  mockScreen(false)
  renderPlayground()
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Parameters' }))
  expect(
    await screen.findByRole('dialog', { name: 'Parameter settings' })
  ).toBeVisible()
})

it('opens the parameters in a popover on wide screens in the classic layout', async () => {
  mockScreen(true)
  renderPlayground('classic')
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  const button = screen.getByRole('button', { name: 'Parameters' })
  await waitFor(() => expect(button).toBeEnabled())
  await userEvent.click(button)
  const popover = await screen.findByRole('dialog')
  expect(popover).toHaveAttribute('data-slot', 'popover-content')
  expect(popover).toHaveTextContent(
    'Only enabled parameters are sent with the request.'
  )
})

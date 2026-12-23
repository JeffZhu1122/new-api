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
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

import { SettingsPageProvider } from '../../components/settings-page-context'
import { ApiErrorSection } from '../api-error-section'

function Fixture(props: { typeName: string; requestIdHeader: string }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={setContainer} />
      <SettingsPageProvider actionsContainer={container}>
        <ApiErrorSection
          typeName={props.typeName}
          requestIdHeader={props.requestIdHeader}
        />
      </SettingsPageProvider>
    </>
  )
}

async function renderSection(typeName: string, requestIdHeader = '') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <Fixture typeName={typeName} requestIdHeader={requestIdHeader} />
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return screen.findByRole('textbox', { name: 'Error type name' })
}

beforeEach(() => {
  vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true } })
})

afterEach(() => {
  vi.restoreAllMocks()
})

test('saving a new error type name sends it trimmed', async () => {
  const user = userEvent.setup()
  const input = await renderSection('')

  await user.type(input, ' xxx_api_error ')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/option/', {
      key: 'api_error.type_name',
      value: 'xxx_api_error',
    })
  )
})

test('an empty name reads as the default without spelling it out', async () => {
  // Visitors download the scripts of this page too, so the built-in name, which
  // gives away the software, stays out of them.
  const input = await renderSection('')

  expect(input).toHaveAttribute('placeholder', 'Default')
  expect(input).toHaveAccessibleDescription(
    /Leave empty to use the default name\.$/
  )
})

test('an invalid error type name shows the rule and is not saved', async () => {
  const user = userEvent.setup()
  const input = await renderSection('')

  await user.type(input, 'my api.error')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  expect(
    await screen.findByText(/must start with a letter and use only letters/)
  ).toBeInTheDocument()
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(api.put).not.toHaveBeenCalled()
})

test('clearing a saved name saves an empty value to restore the default', async () => {
  const user = userEvent.setup()
  const input = await renderSection('xxx_api_error')

  await user.clear(input)
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/option/', {
      key: 'api_error.type_name',
      value: '',
    })
  )
})

test('saving a request ID header name sends only that setting, trimmed', async () => {
  const user = userEvent.setup()
  await renderSection('xxx_api_error')
  const input = screen.getByRole('textbox', { name: 'Request ID header' })
  expect(input).toHaveAttribute('placeholder', 'Default')

  await user.type(input, ' X-xxx-request-id ')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/option/', {
      key: 'RequestIdHeader',
      value: 'X-xxx-request-id',
    })
  )
  expect(api.put).toHaveBeenCalledTimes(1)
})

test('a request ID header that does not end with Request-Id is not saved', async () => {
  const user = userEvent.setup()
  await renderSection('', 'X-Example-Request-Id')
  const input = screen.getByRole('textbox', { name: 'Request ID header' })

  await user.clear(input)
  await user.type(input, 'Content-Type')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  expect(
    await screen.findByText(/must end with Request-Id and use only letters/)
  ).toBeInTheDocument()
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(api.put).not.toHaveBeenCalled()
})

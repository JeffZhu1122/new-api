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
import { STATUS_QUERY_KEY } from '@/lib/status-query'

import { SettingsPageProvider } from '../../components/settings-page-context'
import { InterfaceSection } from '../interface-section'

type Defaults = {
  home_page_disabled: boolean
  home_page_link: string
  home_page_style: string
  page_layout?: string
  default_language: string
  chinese_disabled: boolean
  status_api_hidden?: boolean
}

function Fixture(props: { defaults: Defaults }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={setContainer} />
      <SettingsPageProvider actionsContainer={container}>
        <InterfaceSection
          defaultValues={{
            status_api_hidden: false,
            page_layout: 'compact',
            ...props.defaults,
          }}
        />
      </SettingsPageProvider>
    </>
  )
}

async function renderSection(
  defaults: Defaults,
  status: Record<string, unknown> = {}
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  client.setQueryData(STATUS_QUERY_KEY, status)
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <Fixture defaults={defaults} />,
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return screen.findByRole('switch', { name: 'Turn off Chinese' })
}

beforeEach(() => {
  window.localStorage.clear()
  vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true } })
})

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

test('turning Chinese off clears a Chinese default language and saves both', async () => {
  const user = userEvent.setup()
  const toggle = await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'classic',
    default_language: 'zhCN',
    chinese_disabled: false,
  })

  await user.click(toggle)
  expect(toggle).toBeChecked()
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/option/', {
      key: 'interface.chinese_disabled',
      value: true,
    })
  )
  expect(api.put).toHaveBeenCalledWith('/api/option/', {
    key: 'interface.default_language',
    value: '',
  })
  expect(api.put).not.toHaveBeenCalledWith(
    '/api/option/',
    expect.objectContaining({ key: 'interface.home_page_style' })
  )
})

test('DISABLE_CHINESE shows Chinese as off and locks the switch', async () => {
  const toggle = await renderSection(
    {
      home_page_disabled: false,
      home_page_link: '',
      home_page_style: 'classic',
      default_language: '',
      chinese_disabled: false,
    },
    { chinese_disabled_by_env: true }
  )

  expect(toggle).toBeChecked()
  expect(toggle).toHaveAttribute('aria-disabled', 'true')
  expect(
    screen.getByText(/Turned off by the DISABLE_CHINESE environment variable/)
  ).toBeInTheDocument()
})

test('hiding the status endpoint saves only that option', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'classic',
    default_language: '',
    chinese_disabled: false,
  })
  const toggle = screen.getByRole('switch', {
    name: 'Hide the public status endpoint',
  })
  expect(toggle).not.toBeChecked()

  await user.click(toggle)
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(api.put).toHaveBeenCalled())
  expect(vi.mocked(api.put).mock.calls).toEqual([
    ['/api/option/', { key: 'interface.status_api_hidden', value: true }],
  ])
})

async function chooseHomePage(
  user: ReturnType<typeof userEvent.setup>,
  option: string
) {
  await user.click(screen.getByRole('combobox', { name: 'Home page' }))
  await user.click(await screen.findByRole('option', { name: option }))
}

test('opening the sign-in page turns the home page off and saves only that option', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'modern',
    default_language: '',
    chinese_disabled: false,
  })

  await chooseHomePage(user, 'Open the sign-in page')
  expect(
    screen.queryByRole('textbox', { name: 'Home page link' })
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/option/', {
      key: 'interface.home_page_disabled',
      value: true,
    })
  )
  expect(api.put).toHaveBeenCalledTimes(1)
})

test('going to a link saves the link, then turns the home page off', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'modern',
    default_language: '',
    chinese_disabled: false,
  })

  await chooseHomePage(user, 'Go to a link')
  await user.type(
    screen.getByRole('textbox', { name: 'Home page link' }),
    ' https://example.com/start '
  )
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
  expect(vi.mocked(api.put).mock.calls).toEqual([
    [
      '/api/option/',
      { key: 'interface.home_page_link', value: 'https://example.com/start' },
    ],
    ['/api/option/', { key: 'interface.home_page_disabled', value: true }],
  ])
})

test('a link that is not an http address is refused before saving', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'modern',
    default_language: '',
    chinese_disabled: false,
  })

  await chooseHomePage(user, 'Go to a link')
  const link = screen.getByRole('textbox', { name: 'Home page link' })
  await user.type(link, 'example.com')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  expect(
    await screen.findByText(
      'Enter a full address starting with http:// or https://'
    )
  ).toBeInTheDocument()
  expect(link).toHaveAttribute('aria-invalid', 'true')
  expect(api.put).not.toHaveBeenCalled()
})

test('a saved link shows as going to a link, and showing the home page clears it', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: true,
    home_page_link: 'https://example.com',
    home_page_style: 'modern',
    default_language: '',
    chinese_disabled: false,
  })

  expect(screen.getByRole('textbox', { name: 'Home page link' })).toHaveValue(
    'https://example.com'
  )
  await chooseHomePage(user, 'Show the home page')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
  expect(vi.mocked(api.put).mock.calls).toEqual([
    ['/api/option/', { key: 'interface.home_page_link', value: '' }],
    ['/api/option/', { key: 'interface.home_page_disabled', value: false }],
  ])
})

test('choosing the kraft style saves only that option', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'classic',
    default_language: '',
    chinese_disabled: false,
  })

  await user.click(screen.getByRole('combobox', { name: 'Home page style' }))
  await user.click(await screen.findByRole('option', { name: 'Kraft' }))
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(api.put).toHaveBeenCalled())
  expect(vi.mocked(api.put).mock.calls).toEqual([
    ['/api/option/', { key: 'interface.home_page_style', value: 'kraft' }],
  ])
})

test('choosing the classic layout saves only that option', async () => {
  const user = userEvent.setup()
  await renderSection({
    home_page_disabled: false,
    home_page_link: '',
    home_page_style: 'classic',
    default_language: '',
    chinese_disabled: false,
  })

  const layout = screen.getByRole('combobox', { name: 'Page layout' })
  expect(layout).toHaveTextContent('Kraft layout')
  await user.click(layout)
  await user.click(
    await screen.findByRole('option', { name: 'Classic layout' })
  )
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(api.put).toHaveBeenCalled())
  expect(vi.mocked(api.put).mock.calls).toEqual([
    ['/api/option/', { key: 'interface.page_layout', value: 'classic' }],
  ])
})

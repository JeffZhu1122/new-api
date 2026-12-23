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
import { createInstance, type i18n } from 'i18next'
import { useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

import { SettingsPageProvider } from '../../components/settings-page-context'
import { SpecialDomainsSection } from '../special-domains-section'
import { SystemInfoSection } from '../system-info-section'

let testI18n: i18n

function Fixture(props: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={setContainer} />
      <SettingsPageProvider actionsContainer={container}>
        {props.children}
      </SettingsPageProvider>
    </>
  )
}

async function renderSection(section: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <Fixture>{section}</Fixture>,
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(
    <I18nextProvider i18n={testI18n}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>
  )
  await screen.findByRole('button', { name: 'Save Changes' })
}

const save = () => screen.getByRole('button', { name: 'Save Changes' })

beforeEach(async () => {
  window.localStorage.clear()
  // As in the app, so that the https:// in a message is plain text.
  testI18n = createInstance()
  await testI18n.init({
    lng: 'en',
    resources: { en: { translation: {} } },
    nsSeparator: false,
    interpolation: { escapeValue: false },
  })
  vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true } })
})

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('other server addresses', () => {
  const renderAddresses = (extra: string) =>
    renderSection(
      <SystemInfoSection
        defaultValues={{
          SystemName: 'Site',
          ServerAddress: 'https://main.example',
          ExtraServerAddresses: extra,
          TaskPublicAddress: '',
          general_setting: { docs_link: '' },
          legal: {},
        }}
      />
    )
  const row = (number: number) =>
    screen.getByRole('textbox', { name: `Server address ${number}` })

  test('adds addresses and saves only their option, without paths or blank rows', async () => {
    const user = userEvent.setup()
    await renderAddresses('["https://eu.example"]')
    expect(row(2)).toHaveValue('https://eu.example')

    await user.click(screen.getByRole('button', { name: 'Add address' }))
    await user.type(row(3), ' https://SG.example/ ')
    await user.click(screen.getByRole('button', { name: 'Add address' }))
    await user.click(save())

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1))
    expect(api.put).toHaveBeenCalledWith('/api/option/', {
      key: 'ExtraServerAddresses',
      value: '["https://eu.example","https://sg.example"]',
    })
  })

  test('removes the chosen address', async () => {
    const user = userEvent.setup()
    await renderAddresses('["https://eu.example","https://sg.example"]')

    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0])
    expect(row(2)).toHaveValue('https://sg.example')
    await user.click(save())

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/api/option/', {
        key: 'ExtraServerAddresses',
        value: '["https://sg.example"]',
      })
    )
  })

  test.each([
    ['sg.example', 'sg.example is not a valid server address.'],
    ['https://sg.example/v1', 'https://sg.example/v1 is not a valid'],
    ['https://sg.example?a=1', 'https://sg.example?a=1 is not a valid'],
    ['ftp://sg.example', 'ftp://sg.example is not a valid'],
    ['https://*.example', 'https://*.example is not a valid'],
    ['http://main.example', 'main.example is listed more than once.'],
  ])('refuses %s and saves nothing', async (address, message) => {
    const user = userEvent.setup()
    await renderAddresses('[]')

    await user.click(screen.getByRole('button', { name: 'Add address' }))
    await user.type(row(2), address)
    await user.click(save())

    expect(
      await screen.findByText((text) => text.startsWith(message))
    ).toBeInTheDocument()
    expect(api.put).not.toHaveBeenCalled()
  })
})

describe('special domains', () => {
  const domains = () => screen.getAllByRole('textbox', { name: 'Domain' })

  test('picks what a domain does from a list and saves the bare domain', async () => {
    const user = userEvent.setup()
    await renderSection(<SpecialDomainsSection defaultValue='' />)
    expect(screen.queryByRole('textbox', { name: 'Domain' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Add domain' }))
    await user.type(domains()[0], 'https://API.example.com/path')
    const type = screen.getByRole('combobox', { name: 'What the domain does' })
    expect(type).toHaveTextContent('Blank page')
    await user.click(type)
    expect(await screen.findAllByRole('option')).toHaveLength(1)
    await user.click(screen.getByRole('option', { name: 'Blank page' }))
    await user.click(save())

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/api/option/', {
        key: 'SpecialDomains',
        value: '[{"domain":"api.example.com","type":"blank"}]',
      })
    )
  })

  test('removes the chosen domain', async () => {
    const user = userEvent.setup()
    await renderSection(
      <SpecialDomainsSection defaultValue='[{"domain":"a.example","type":"blank"},{"domain":"b.example","type":"blank"}]' />
    )
    expect(domains()).toHaveLength(2)

    await user.click(screen.getAllByRole('button', { name: 'Remove' })[0])
    await user.click(save())

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/api/option/', {
        key: 'SpecialDomains',
        value: '[{"domain":"b.example","type":"blank"}]',
      })
    )
  })

  test.each([
    ['bad domain', 'bad domain is not a valid domain.'],
    ['*.example.com', '*.example.com is not a valid domain.'],
    ['A.example', 'a.example is listed more than once.'],
  ])('refuses %s and saves nothing', async (domain, message) => {
    const user = userEvent.setup()
    await renderSection(
      <SpecialDomainsSection defaultValue='[{"domain":"a.example","type":"blank"}]' />
    )

    await user.click(screen.getByRole('button', { name: 'Add domain' }))
    await user.type(domains()[1], domain)
    await user.click(save())

    expect(
      await screen.findByText((text) => text.startsWith(message))
    ).toBeInTheDocument()
    expect(api.put).not.toHaveBeenCalled()
  })
})

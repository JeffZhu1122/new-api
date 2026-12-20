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
import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { STATUS_QUERY_KEY, STATUS_STORAGE_KEY } from '@/lib/status-query'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { resolveHomePageRedirect } from '../lib/home-page-off'

let client: QueryClient

beforeEach(() => {
  window.localStorage.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

afterEach(() => {
  vi.restoreAllMocks()
  client.clear()
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
  window.localStorage.clear()
})

describe('resolveHomePageRedirect', () => {
  it('keeps the home page when the home page is on', async () => {
    client.setQueryData(STATUS_QUERY_KEY, { home_page_style: 'modern' })

    await expect(resolveHomePageRedirect(client, '')).resolves.toBeNull()
  })

  it('sends the visitor to sign-in when the home page is off', async () => {
    client.setQueryData(STATUS_QUERY_KEY, { home_page_disabled: true })

    await expect(resolveHomePageRedirect(client, '')).resolves.toBe('/sign-in')
  })

  it('carries the query string to sign-in so a referral code is kept', async () => {
    client.setQueryData(STATUS_QUERY_KEY, { home_page_disabled: true })

    await expect(resolveHomePageRedirect(client, '?aff=AB12')).resolves.toBe(
      '/sign-in?aff=AB12'
    )
  })

  it('sends the visitor to the home page link when one is set', async () => {
    client.setQueryData(STATUS_QUERY_KEY, {
      home_page_disabled: true,
      home_page_link: ' https://example.com/start ',
    })

    await expect(resolveHomePageRedirect(client, '?aff=AB12')).resolves.toBe(
      'https://example.com/start'
    )
  })

  it('keeps the home page while it is on, even with a link saved', async () => {
    client.setQueryData(STATUS_QUERY_KEY, {
      home_page_link: 'https://example.com',
    })

    await expect(resolveHomePageRedirect(client, '')).resolves.toBeNull()
  })

  it('falls back to sign-in for a link that is not an http address', async () => {
    client.setQueryData(STATUS_QUERY_KEY, {
      home_page_disabled: true,
      home_page_link: 'javascript:alert(1)',
    })

    await expect(resolveHomePageRedirect(client, '')).resolves.toBe('/sign-in')
  })

  it("falls back to sign-in for a link to this site's own home page, which would loop", async () => {
    client.setQueryData(STATUS_QUERY_KEY, {
      home_page_disabled: true,
      home_page_link: `${window.location.origin}/?ref=x`,
    })

    await expect(resolveHomePageRedirect(client, '')).resolves.toBe('/sign-in')
  })

  it('with a failed status request follows the last status this browser saw', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('offline'))
    window.localStorage.setItem(
      STATUS_STORAGE_KEY,
      JSON.stringify({ home_page_disabled: true })
    )

    await expect(resolveHomePageRedirect(client, '')).resolves.toBe('/sign-in')
  })

  it('with a failed status request and no saved status keeps the home page', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('offline'))

    await expect(resolveHomePageRedirect(client, '')).resolves.toBeNull()
  })
})

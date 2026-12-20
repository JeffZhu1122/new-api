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
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { STATUS_QUERY_KEY } from '@/lib/status-query'

import { useTopNavLinks } from '../use-top-nav-links'

let client: QueryClient

function wrapper(props: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>{props.children}</QueryClientProvider>
  )
}

beforeEach(() => {
  window.localStorage.clear()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

afterEach(() => {
  client.clear()
  window.localStorage.clear()
})

describe('useTopNavLinks', () => {
  it('lists the home page first while the home page is on', async () => {
    client.setQueryData(STATUS_QUERY_KEY, {})
    const { result } = renderHook(() => useTopNavLinks(), { wrapper })

    await waitFor(() => expect(result.current[0]?.href).toBe('/'))
  })

  it('leaves the home page out when the home page is off', async () => {
    client.setQueryData(STATUS_QUERY_KEY, { home_page_disabled: true })
    const { result } = renderHook(() => useTopNavLinks(), { wrapper })

    await waitFor(() => expect(result.current[0]?.href).toBe('/dashboard'))
    expect(result.current.map((link) => link.href)).not.toContain('/')
  })
})

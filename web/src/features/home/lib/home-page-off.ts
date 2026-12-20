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
import type { QueryClient } from '@tanstack/react-query'

import { getHomePageLink } from '@/lib/home-page-link'
import { readCachedStatus, statusQueryOptions } from '@/lib/status-query'

/**
 * Where "/" sends a visitor when the site has no home page
 * (`interface.home_page_disabled`), or null while the home page is on.
 *
 * With a home page link set (`interface.home_page_link`) that is the link.
 * Otherwise the site starts at sign-in, which sends a signed-in user on to
 * the console; the query string goes along, so a referral link such as
 * `/?aff=X` still records its code. A failed status read falls back to the
 * last status this browser saw.
 */
export async function resolveHomePageRedirect(
  queryClient: QueryClient,
  searchStr: string
): Promise<string | null> {
  const status = await queryClient
    .fetchQuery(statusQueryOptions)
    .catch(() => readCachedStatus())
  if (status?.home_page_disabled !== true) return null
  return getHomePageLink(status) ?? `/sign-in${searchStr}`
}

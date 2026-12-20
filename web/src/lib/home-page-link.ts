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
import type { StatusData } from '@/lib/status-query'

/**
 * The address "/" leads to when the home page is off and an admin set a link
 * for it (`interface.home_page_disabled` with `interface.home_page_link`), or
 * null when it leads to sign-in instead.
 *
 * Only an absolute http(s) address counts. One that comes back to this site's
 * own "/" would redirect to itself forever, so it counts as no link.
 */
export function getHomePageLink(
  status: StatusData | null | undefined,
  origin: string = window.location.origin
): string | null {
  if (status?.home_page_disabled !== true) return null
  const raw =
    typeof status.home_page_link === 'string'
      ? status.home_page_link.trim()
      : ''
  if (!raw) return null

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.origin === origin && url.pathname === '/') return null
  return url.href
}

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

/**
 * Built-in site styles, the values of interface.home_page_style: each has its
 * own home page, sign-in screens and look for the other pages.
 */
export const SITE_STYLES = ['classic', 'modern', 'kraft'] as const

export type SiteStyle = (typeof SITE_STYLES)[number]

/** The style the server reports, or classic for one this version lacks. */
export function resolveSiteStyle(value: unknown): SiteStyle {
  return SITE_STYLES.find((style) => style === value) ?? 'classic'
}

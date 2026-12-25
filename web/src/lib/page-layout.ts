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
 * Page layouts, the values of interface.page_layout: how the user pages and
 * the console around them are arranged. Both are maintained, so a feature has
 * to work in each. Colors are a separate choice, see `site-style.ts`.
 */
export const PAGE_LAYOUTS = ['classic', 'compact'] as const

export type PageLayout = (typeof PAGE_LAYOUTS)[number]

export const DEFAULT_PAGE_LAYOUT: PageLayout = 'compact'

/** The layout the server reports, or the default for one this version lacks. */
export function resolvePageLayout(value: unknown): PageLayout {
  return PAGE_LAYOUTS.find((layout) => layout === value) ?? DEFAULT_PAGE_LAYOUT
}

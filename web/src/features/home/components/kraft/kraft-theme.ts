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
 * Root class of the kraft style: warm off-white, clay and kraft board
 * (src/styles/kraft.css). It carries the palette itself, so the home page
 * and the sign-in screens keep it when a user picked a color preset.
 */
export const KRAFT_THEME_CLASS = 'kraft-theme'

/** The column every kraft section lines up on: the header's content width. */
export const KRAFT_COLUMN_CLASS = 'mx-auto w-full max-w-[76rem]'

/** Section title size; pair it with `kraft-display`. */
export const KRAFT_TITLE_CLASS =
  'kraft-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] text-balance'

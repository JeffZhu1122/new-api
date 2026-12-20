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
import { cn } from '@/lib/utils'

/**
 * Root class of the modern style: white paper, black ink, warm grey panels
 * and near-black cards (src/styles/modern.css). Wrapping the public layout,
 * it also turns the shared header's primary colour and call-to-action to
 * this palette on this page only.
 */
export const MODERN_THEME_CLASS = 'modern-theme'

const PILL_BASE =
  'h-11 rounded-full px-5 text-[15px] font-medium shadow-none transition-[background-color,opacity] duration-300'

/** Ink pill: the main action on paper. */
export const INK_PILL_CLASS = cn(
  PILL_BASE,
  'bg-(--home-ink) text-(--home-paper) hover:bg-(--home-ink)/85'
)

/** White pill: the main action on a dark card. */
export const LIGHT_PILL_CLASS = cn(
  PILL_BASE,
  'bg-white text-[#111111] hover:bg-white/85'
)

/** Smoked pill: the second action on a dark card. */
export const SMOKE_PILL_CLASS = cn(
  PILL_BASE,
  'bg-white/12 text-white hover:bg-white/20'
)

/** Text link with a trailing arrow: the second action on paper. */
export const ARROW_LINK_CLASS =
  'group inline-flex items-center gap-1.5 text-[15px] font-medium text-(--home-ink) transition-opacity hover:opacity-70'

/** The column every modern section lines up on. */
export const MODERN_COLUMN_CLASS = 'mx-auto w-full max-w-7xl'

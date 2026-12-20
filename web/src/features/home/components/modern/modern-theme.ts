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
 * Root class of the modern style: warm neutrals, black ink and six accents
 * (src/styles/modern.css). Wrapping the public layout, it also turns the
 * shared header's primary colour, call-to-action and glass to this palette
 * on this page only.
 */
export const MODERN_THEME_CLASS = 'modern-theme'

const ACTION_BASE =
  'h-11 rounded-md px-5 font-mono text-xs font-semibold tracking-[0.12em] uppercase'

export const INK_ACTION_CLASS = cn(
  ACTION_BASE,
  'bg-(--home-ink) text-(--home-paper) shadow-[0_10px_28px_-14px_var(--glow-color)] transition-[background-color,box-shadow] hover:bg-(--home-ink)/85 hover:shadow-[0_16px_40px_-14px_var(--glow-color)]'
)

export const LINE_ACTION_CLASS = cn(
  ACTION_BASE,
  'border border-(--home-ink) bg-(--home-paper)/40 text-(--home-ink) backdrop-blur-sm hover:bg-(--home-ink)/5'
)

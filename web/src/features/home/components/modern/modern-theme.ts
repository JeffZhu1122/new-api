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
 * Colour tokens of the modern home page. Light mode is a white page with warm
 * grey panels and black ink; dark mode keeps the same warm hues on near black.
 * Wrapping the public layout, it also turns the shared header's primary
 * colour and call-to-action to ink on this page only.
 */
export const MODERN_THEME_CLASS = cn(
  '[--home-paper:#ffffff] [--home-panel:#f2f1ec] [--home-ink:#111111] [--home-body:#3f3f3f] [--home-muted:#6f6a63] [--home-line:rgb(17_17_17/0.12)]',
  '[--home-night:#111111] [--home-night-ink:#ede8de] [--home-night-muted:#a29d95] [--home-night-line:rgb(237_232_222/0.14)]',
  'dark:[--home-paper:#0a0a0a] dark:[--home-panel:#161614] dark:[--home-ink:#ede8de] dark:[--home-body:#cdc8be] dark:[--home-muted:#97928a] dark:[--home-line:rgb(237_232_222/0.14)]',
  'dark:[--home-night:#1c1c1a]',
  '[--primary:var(--home-ink)] [--primary-foreground:var(--home-paper)] [--cta-from:var(--home-ink)] [--cta-to:var(--home-ink)] [--cta-foreground:var(--home-paper)] [--glow-cta:none] [--glow-cta-hover:none]',
  'bg-(--home-paper) text-(--home-body)'
)

const ACTION_BASE =
  'h-11 rounded-md px-5 font-mono text-xs font-semibold tracking-[0.12em] uppercase'

export const INK_ACTION_CLASS = cn(
  ACTION_BASE,
  'bg-(--home-ink) text-(--home-paper) hover:bg-(--home-ink)/85'
)

export const LINE_ACTION_CLASS = cn(
  ACTION_BASE,
  'border border-(--home-ink) bg-transparent text-(--home-ink) hover:bg-(--home-ink)/5'
)

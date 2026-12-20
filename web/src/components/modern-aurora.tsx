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

export type ModernAuroraVariant = 'hero' | 'band' | 'night' | 'auth'

/** Blobs per variant; their colours and paths live in src/styles/modern.css. */
const BLOB_COUNT: Record<ModernAuroraVariant, number> = {
  hero: 6,
  band: 3,
  night: 2,
  auth: 4,
}

type ModernAuroraProps = {
  variant: ModernAuroraVariant
  className?: string
}

/**
 * Drifting accent light of the modern style, shown behind its glass panels.
 * Decorative and non-interactive; the parent must be a stacking context
 * (`relative isolate`) inside `.modern-theme`. It stands still when the
 * reader prefers reduced motion.
 */
export function ModernAurora(props: ModernAuroraProps) {
  return (
    <div
      aria-hidden='true'
      data-modern-aurora={props.variant}
      className={cn('modern-aurora', props.className)}
    >
      {Array.from({ length: BLOB_COUNT[props.variant] }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}

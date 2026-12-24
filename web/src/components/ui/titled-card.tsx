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
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/** A panel with its title, and what can be done with it, in a slim header. */
export function TitledCard(props: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  children?: ReactNode
  className?: string
  contentClassName?: string
}) {
  return (
    <div
      className={cn(
        'brand-surface min-w-0 overflow-hidden rounded-2xl',
        props.className
      )}
    >
      <div className='flex min-h-13 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-5'>
        <div className='flex min-w-0 flex-col gap-0.5'>
          <div className='text-sm font-semibold'>{props.title}</div>
          {props.description != null && (
            <div className='text-muted-foreground text-xs'>
              {props.description}
            </div>
          )}
        </div>
        {props.action}
      </div>
      <div className={cn('p-4 sm:p-5', props.contentClassName)}>
        {props.children}
      </div>
    </div>
  )
}

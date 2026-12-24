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

/**
 * One part of an account settings page: its name beside the panel it heads,
 * above it on narrow screens.
 */
export function AccountSection(props: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={props.id}
      className='grid gap-3 lg:grid-cols-[13rem_minmax(0,48rem)] lg:gap-8'
    >
      <div className='space-y-1 lg:pt-3.5'>
        <h3 id={props.id} className='text-sm font-semibold'>
          {props.title}
        </h3>
        {props.description && (
          <p className='text-muted-foreground text-xs text-pretty'>
            {props.description}
          </p>
        )}
      </div>
      {props.children}
    </section>
  )
}

/** The surface a section's rows sit on, with a line between rows. */
export function AccountPanel(props: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'brand-surface min-w-0 divide-y overflow-hidden rounded-2xl',
        props.className
      )}
    >
      {props.children}
    </div>
  )
}

/** One setting: what it is, how it stands, and its control at the end. */
export function AccountRow(props: {
  title: ReactNode
  badges?: ReactNode
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5'>
      <div className='min-w-0 flex-1 basis-44 space-y-0.5'>
        <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          <span className='text-sm font-medium'>{props.title}</span>
          {props.badges}
        </div>
        {props.description != null && (
          <div className='text-muted-foreground text-xs'>
            {props.description}
          </div>
        )}
      </div>
      {props.children != null && (
        <div className='flex shrink-0 flex-wrap items-center gap-2'>
          {props.children}
        </div>
      )}
    </div>
  )
}

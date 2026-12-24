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

import { Skeleton } from '@/components/ui/skeleton'

/** A labelled number with a line below it; no value yet shows a skeleton. */
export function Figure(props: {
  label: string
  value: string | undefined
  title?: string
  note?: ReactNode
}) {
  return (
    <div className='flex min-w-0 flex-col gap-1 lg:px-5'>
      <div className='text-muted-foreground text-xs'>{props.label}</div>
      <div
        title={props.title}
        className='font-display text-lg font-semibold tracking-tight break-all tabular-nums sm:text-2xl'
      >
        {props.value ?? <Skeleton className='h-7 w-24 sm:h-8' />}
      </div>
      {'note' in props && (
        <div className='text-muted-foreground min-h-4 text-xs'>
          {props.note}
        </div>
      )}
    </div>
  )
}

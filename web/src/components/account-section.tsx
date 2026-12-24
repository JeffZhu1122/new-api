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
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { TitledCard } from '@/components/ui/titled-card'
import { cn } from '@/lib/utils'

/** One part of the account settings: a full-width card headed by its name. */
export function AccountSection(props: {
  id: string
  title: string
  icon?: LucideIcon
  description?: string
  /** What stands or can be done at the end of the header. */
  action?: ReactNode
  children: ReactNode
}) {
  const Icon = props.icon
  return (
    <section aria-labelledby={props.id}>
      <TitledCard
        title={
          <h3 id={props.id} className='flex items-center gap-2'>
            {Icon && (
              <Icon
                className='text-muted-foreground size-4 shrink-0'
                aria-hidden='true'
              />
            )}
            {props.title}
          </h3>
        }
        description={props.description}
        action={props.action}
        contentClassName='divide-y p-0 sm:p-0'
      >
        {props.children}
      </TitledCard>
    </section>
  )
}

/** A card without a header, for settings whose rows already say what they are. */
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

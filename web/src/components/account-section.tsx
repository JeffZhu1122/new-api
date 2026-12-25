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

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { IconBadge } from '@/components/ui/icon-badge'
import { TitledCard } from '@/components/ui/titled-card'
import { usePageLayout } from '@/context/page-layout-provider'
import { cn } from '@/lib/utils'

/**
 * One part of the account settings, headed by its name. The classic layout has
 * its buttons in the header; the compact one closes the card with them.
 */
export function AccountSection(props: {
  id: string
  title: string
  icon?: LucideIcon
  description?: string
  /** A figure at the end of the compact header. */
  headerNote?: ReactNode
  /** Buttons for the section as a whole. */
  actions?: ReactNode
  /** Why one of the actions is not available. */
  actionsNote?: string | null
  /** Content that brings no inner spacing of its own. */
  padded?: boolean
  children: ReactNode
}) {
  const compact = usePageLayout() === 'compact'
  if (!compact) {
    return (
      <Card data-card-hover='false'>
        <CardHeader>
          <CardTitle>{props.title}</CardTitle>
          {props.description && (
            <CardDescription>{props.description}</CardDescription>
          )}
          {props.actions && (
            <CardAction className='flex flex-wrap justify-end gap-2'>
              {props.actions}
            </CardAction>
          )}
        </CardHeader>
        <CardContent className='space-y-2'>
          {props.actionsNote && (
            <p className='text-muted-foreground text-xs'>{props.actionsNote}</p>
          )}
          {props.children}
        </CardContent>
      </Card>
    )
  }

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
        action={props.headerNote}
        contentClassName='divide-y p-0 sm:p-0'
      >
        {props.padded ? (
          <div className='px-4 py-2 sm:px-5'>{props.children}</div>
        ) : (
          props.children
        )}
        {props.actions && (
          <div className='flex flex-wrap items-center justify-end gap-2 px-4 py-3 sm:px-5'>
            {props.actionsNote && (
              <p className='text-muted-foreground me-auto text-xs'>
                {props.actionsNote}
              </p>
            )}
            {props.actions}
          </div>
        )}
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

/**
 * One setting: what it is, how it stands, and its control at the end. A row of
 * the surrounding card in the compact layout, a card of its own in the classic
 * one, where it also shows its icon.
 */
export function AccountRow(props: {
  title: ReactNode
  badges?: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  destructive?: boolean
  children?: ReactNode
}) {
  const compact = usePageLayout() === 'compact'
  if (!compact) {
    const Icon = props.icon
    return (
      <Card
        data-card-hover='false'
        className={cn('gap-0 py-0', props.destructive && 'ring-destructive/30')}
      >
        <div className='flex items-center gap-3 px-3 py-2.5 sm:px-4'>
          {Icon && (
            <IconBadge tone='neutral' size='sm'>
              <Icon />
            </IconBadge>
          )}
          <div className='min-w-0 flex-1 space-y-0.5'>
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
          {props.children}
        </div>
      </Card>
    )
  }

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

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

import { IconBadge, type IconBadgeTone } from '@/components/ui/icon-badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TitledCard } from '@/components/ui/titled-card'
import { usePageLayout } from '@/context/page-layout-provider'

import { PanelWrapper } from '../ui/panel-wrapper'

interface StatusPanelProps {
  title: string
  description: string
  icon: ReactNode
  iconTone: IconBadgeTone
  loading: boolean
  empty: boolean
  emptyMessage: string
  /** How much of a long list shows before it scrolls. */
  size: 'md' | 'lg'
  actions?: ReactNode
  children: ReactNode
}

/**
 * An overview panel for what the site has to say. The classic layout always
 * keeps its place; the compact one shows it only when there is something in it.
 */
export function StatusPanel(props: StatusPanelProps) {
  if (usePageLayout() === 'compact') {
    if (props.empty) return null
    return (
      <TitledCard
        title={props.title}
        action={props.actions}
        contentClassName='p-0 sm:p-0'
      >
        <ScrollArea className={props.size === 'md' ? 'max-h-72' : 'max-h-80'}>
          {props.children}
        </ScrollArea>
      </TitledCard>
    )
  }

  const height = props.size === 'md' ? 'h-72' : 'h-80'
  return (
    <PanelWrapper
      title={
        <span className='flex items-center gap-2'>
          <IconBadge tone={props.iconTone} size='sm'>
            {props.icon}
          </IconBadge>
          {props.title}
        </span>
      }
      description={props.description}
      loading={props.loading}
      empty={props.empty}
      emptyMessage={props.emptyMessage}
      height={height}
      contentClassName='p-0'
      headerActions={props.actions}
    >
      <ScrollArea className={height}>{props.children}</ScrollArea>
    </PanelWrapper>
  )
}

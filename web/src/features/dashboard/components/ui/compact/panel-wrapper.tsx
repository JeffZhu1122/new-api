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
import { useTranslation } from 'react-i18next'

import { Skeleton } from '@/components/ui/skeleton'
import { TitledCard } from '@/components/ui/titled-card'
import { cn } from '@/lib/utils'

interface PanelWrapperProps {
  title: ReactNode
  description?: ReactNode
  loading?: boolean
  empty?: boolean
  emptyMessage?: string
  height?: string
  className?: string
  contentClassName?: string
  headerActions?: ReactNode
  children?: ReactNode
}

/** A titled panel that also knows how to look while loading and when empty. */
export function PanelWrapper(props: PanelWrapperProps) {
  const { t } = useTranslation()
  const height = props.height ?? 'h-64'
  const frame = {
    title: props.title,
    description: props.description,
    className: props.className,
  }

  if (props.loading) {
    return (
      <TitledCard {...frame} contentClassName={props.contentClassName}>
        <Skeleton className={cn('w-full', height)} />
      </TitledCard>
    )
  }

  if (props.empty) {
    return (
      <TitledCard
        {...frame}
        contentClassName={cn(
          'text-muted-foreground flex items-center justify-center py-0 text-sm sm:py-0',
          height,
          props.contentClassName
        )}
      >
        {props.emptyMessage ?? t('No data available')}
      </TitledCard>
    )
  }

  return (
    <TitledCard
      {...frame}
      action={props.headerActions}
      contentClassName={props.contentClassName}
    >
      {props.children}
    </TitledCard>
  )
}

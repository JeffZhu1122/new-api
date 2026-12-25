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
import { ShieldAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { AccountRow } from '@/components/account-section'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { IconBadge, type IconBadgeTone } from '@/components/ui/icon-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { usePageLayout } from '@/context/page-layout-provider'

type VerificationMethodProps = {
  title: string
  description: string
  /** What the classic card calls the method under its heading. */
  methodTitle: string
  icon: LucideIcon
  iconTone: IconBadgeTone
  enabled: boolean
  /** Status badges after Enabled or Disabled. */
  badges?: ReactNode
  /** How the method stands, such as when it was last used. */
  status: ReactNode
  notice?: { title: string; text: string }
  /** Buttons: one to turn the method on, or those that manage it. */
  children: ReactNode
}

/**
 * One way to confirm it is really the user: a card in the classic layout, a
 * settings row in the compact one.
 */
export function VerificationMethod(props: VerificationMethodProps) {
  const { t } = useTranslation()
  const compact = usePageLayout() === 'compact'
  const badges = (
    <>
      <StatusBadge
        label={props.enabled ? t('Enabled') : t('Disabled')}
        variant={props.enabled ? 'success' : 'neutral'}
        showDot
        copyable={false}
      />
      {props.badges}
    </>
  )

  if (compact) {
    return (
      <AccountRow
        title={props.title}
        badges={badges}
        description={
          <>
            <p>{props.enabled ? props.status : props.description}</p>
            {props.notice && (
              <>
                <p className='text-warning mt-1'>{props.notice.title}</p>
                <p>{props.notice.text}</p>
              </>
            )}
          </>
        }
      >
        {props.children}
      </AccountRow>
    )
  }

  const Icon = props.icon
  return (
    <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
      <CardHeader className='p-3 sm:p-5'>
        <CardTitle className='text-lg tracking-tight sm:text-xl'>
          {props.title}
        </CardTitle>
        <CardDescription className='text-xs sm:text-sm'>
          {props.description}
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-6 p-3 sm:p-5'>
        <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between xl:flex-col 2xl:flex-row'>
          <div className='flex items-start gap-4'>
            <IconBadge tone={props.iconTone} size='sm'>
              <Icon />
            </IconBadge>
            <div className='space-y-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <p className='font-medium'>{props.methodTitle}</p>
                {badges}
              </div>
              <p className='text-muted-foreground text-sm'>{props.status}</p>
            </div>
          </div>
          {!props.enabled && (
            <div className='flex shrink-0 [&>button]:w-full sm:[&>button]:w-auto xl:[&>button]:w-full 2xl:[&>button]:w-auto'>
              {props.children}
            </div>
          )}
        </div>
        {props.enabled && (
          <div className='flex flex-col gap-3 border-t pt-6 sm:flex-row xl:flex-col 2xl:flex-row [&>button]:flex-1'>
            {props.children}
          </div>
        )}
        {props.notice && (
          <div className='bg-muted/60 text-muted-foreground flex items-start gap-3 rounded-md p-4 text-sm'>
            <ShieldAlert className='mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500' />
            <div>
              <p className='text-foreground font-medium'>
                {props.notice.title}
              </p>
              <p>{props.notice.text}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/** Stands in for a method while its status loads or cannot be read. */
export function VerificationMethodPlaceholder(props: {
  title: string
  /** Without an error the method is still loading. */
  error?: string
  onRetry: () => void
}) {
  const { t } = useTranslation()
  const compact = usePageLayout() === 'compact'

  if (compact) {
    return (
      <AccountRow
        title={props.title}
        description={
          props.error ? (
            <span role='alert'>{props.error}</span>
          ) : (
            <Skeleton className='mt-1 h-4 w-48' />
          )
        }
      >
        {props.error ? (
          <Button size='sm' variant='outline' onClick={props.onRetry}>
            {t('Retry')}
          </Button>
        ) : null}
      </AccountRow>
    )
  }

  if (props.error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{props.title}</CardTitle>
        </CardHeader>
        <CardContent className='space-y-3'>
          <p role='alert'>{props.error}</p>
          <Button onClick={props.onRetry}>{t('Retry')}</Button>
        </CardContent>
      </Card>
    )
  }
  return (
    <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
      <CardHeader className='p-3 sm:p-5'>
        <Skeleton className='h-6 w-48' />
        <Skeleton className='mt-2 h-4 w-64' />
      </CardHeader>
      <CardContent className='p-3 sm:p-5'>
        <Skeleton className='h-20 w-full' />
      </CardContent>
    </Card>
  )
}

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
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CheckinButton } from '@/features/profile/components/checkin-button'
import { useSelfBalance } from '@/hooks/use-self-balance'
import { toIntlLocale } from '@/i18n/languages'
import {
  formatCompactNumber,
  formatNumber,
  formatPercent,
  formatQuota,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import {
  getChangePercent,
  getRunwayDays,
  type OverviewPeriod,
} from '../../lib/overview'
import type { UserOverview } from '../../types'

/** Balance and what the period used, each figure beside the last period. */
export function AccountFigures(props: {
  usage: UserOverview['usage'] | undefined
  period: OverviewPeriod | undefined
  loading: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { usage } = props

  return (
    <div className='brand-surface divide-hairline grid grid-cols-3 gap-x-4 gap-y-5 rounded-2xl p-4 sm:p-5 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-0 lg:divide-x lg:px-0'>
      <BalanceFigure
        spent={usage?.total.quota ?? 0}
        period={props.period}
        loading={props.loading}
      />
      {usage === null ? (
        <LifetimeFigures />
      ) : (
        <>
          <Figure
            label={t('Cost')}
            value={usage && formatQuota(usage.total.quota)}
            note={
              usage && (
                <Change
                  current={usage.total.quota}
                  previous={usage.previous.quota}
                />
              )
            }
          />
          <Figure
            label={t('Requests')}
            value={usage && formatNumber(usage.total.count, locale)}
            note={
              usage && (
                <Change
                  current={usage.total.count}
                  previous={usage.previous.count}
                />
              )
            }
          />
          <Figure
            label={t('Tokens')}
            value={usage && formatCompactNumber(usage.total.token_used, locale)}
            title={usage && formatNumber(usage.total.token_used, locale)}
            note={
              usage && (
                <Change
                  current={usage.total.token_used}
                  previous={usage.previous.token_used}
                />
              )
            }
          />
        </>
      )}
    </div>
  )
}

function Figure(props: {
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
      <div className='text-muted-foreground min-h-4 text-xs'>{props.note}</div>
    </div>
  )
}

function BalanceFigure(props: {
  spent: number
  period: OverviewPeriod | undefined
  loading: boolean
}) {
  const { t } = useTranslation()
  const balance = useSelfBalance()
  const days = props.period
    ? getRunwayDays(balance, props.spent, props.period)
    : null

  let note = ''
  if (balance <= 0) note = t('Balance depleted')
  else if (days === 0) note = t('Less than 1 day left')
  else if (days !== null && days > 999) note = t('More than 999 days left')
  else if (days !== null) note = t('About {{days}} days left', { days })

  return (
    <div className='col-span-3 flex min-w-0 flex-wrap items-center justify-between gap-3 border-b pb-4 lg:col-span-1 lg:border-b-0 lg:px-5 lg:pb-0'>
      <div className='flex min-w-0 flex-col gap-1'>
        <div className='text-muted-foreground text-xs'>{t('Balance')}</div>
        <div className='font-display text-2xl font-semibold tracking-tight break-all tabular-nums sm:text-3xl'>
          {formatQuota(balance)}
        </div>
        <div
          className={cn(
            'text-muted-foreground min-h-4 text-xs',
            // Under three days the balance needs attention now.
            (balance <= 0 || (days !== null && days < 3)) && 'text-warning'
          )}
        >
          {!props.loading && note}
        </div>
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        <CheckinButton variant='outline' />
        <Button size='sm' nativeButton={false} render={<Link to='/wallet' />}>
          {t('Recharge')}
        </Button>
      </div>
    </div>
  )
}

/** All-time figures, for sites that do not collect usage by hour. */
function LifetimeFigures() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const user = useAuthStore((state) => state.auth.user)
  return (
    <>
      <Figure
        label={t('Total Usage')}
        value={formatQuota(Number(user?.used_quota ?? 0))}
      />
      <Figure
        label={t('Total requests')}
        value={formatNumber(Number(user?.request_count ?? 0), locale)}
      />
    </>
  )
}

/** More or less than last period; neither is good or bad, so no colour. */
function Change(props: { current: number; previous: number }) {
  const { t } = useTranslation()
  const percent = getChangePercent(props.current, props.previous)
  if (percent === null) return null
  const Icon = percent < 0 ? ArrowDown : ArrowUp
  return (
    <span className='inline-flex items-center gap-1'>
      {percent !== 0 && <Icon className='size-3' aria-hidden='true' />}
      <span>
        {/* The sign tells screen readers what the arrow shows. */}
        <span className='sr-only'>{percent < 0 ? '-' : '+'}</span>
        {percent > 999 ? '>999%' : formatPercent(Math.round(Math.abs(percent)))}
      </span>
      <span>{t('vs. previous')}</span>
    </span>
  )
}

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
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { TitledCard } from '@/components/ui/titled-card'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useStatus } from '@/hooks/use-status'
import { toIntlLocale } from '@/i18n/languages'
import { formatQuotaWithCurrency } from '@/lib/currency'
import dayjs from '@/lib/dayjs'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { checkinStatusQueryOptions } from '../../lib/checkin'
import { CheckinButton } from '../checkin-button'

const DAY_CLASS =
  'mx-auto flex size-8 items-center justify-center rounded-full text-xs tabular-nums lg:size-10 lg:text-sm'

/** The month's check-ins and what they brought. Hidden while check-in is off. */
export function CheckinCalendarCard(props: { onCheckedIn?: () => void }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { status } = useStatus()
  const enabled = status?.checkin_enabled === true
  const [month, setMonth] = useState(() => dayjs().startOf('month'))
  const { data } = useQuery({
    ...checkinStatusQueryOptions(month.format('YYYY-MM')),
    enabled,
  })

  if (!enabled) return null

  const rewards = new Map(
    data?.stats?.records?.map((record) => [
      record.checkin_date,
      record.quota_awarded,
    ])
  )
  let monthReward = 0
  for (const reward of rewards.values()) monthReward += reward

  const monthLabel = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
  }).format(month.toDate())
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'narrow' })
  // The first week of the grid, whichever month those days belong to.
  const weekStart = month.startOf('week').day(0)
  const today = dayjs().format('YYYY-MM-DD')
  const figures = [
    [
      t('Total check-ins'),
      formatNumber(data?.stats?.total_checkins ?? 0, locale),
    ],
    [monthLabel, formatQuotaWithCurrency(monthReward)],
    [t('Total earned'), formatQuotaWithCurrency(data?.stats?.total_quota ?? 0)],
  ]

  return (
    <TitledCard
      title={t('Daily Check-in')}
      description={t('Check in daily to receive random quota rewards')}
      action={<CheckinButton onCheckedIn={props.onCheckedIn} />}
      contentClassName='grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-6'
    >
      <div className='min-w-0 space-y-2'>
        <div className='flex items-center justify-between'>
          <h4 className='text-sm font-medium'>{monthLabel}</h4>
          <div className='flex'>
            <Button
              variant='ghost'
              size='icon-sm'
              aria-label={t('Previous month')}
              onClick={() => setMonth(month.subtract(1, 'month'))}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant='ghost'
              size='icon-sm'
              aria-label={t('Next month')}
              disabled={month.isSame(dayjs(), 'month')}
              onClick={() => setMonth(month.add(1, 'month'))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className='grid grid-cols-7 gap-y-1'>
          {Array.from({ length: 7 }, (_, index) => {
            const day = weekStart.add(index, 'day')
            return (
              <div
                key={day.day()}
                className='text-muted-foreground flex h-7 items-center justify-center text-xs'
              >
                {weekday.format(day.toDate())}
              </div>
            )
          })}
          {Array.from({ length: month.daysInMonth() }, (_, index) => {
            const day = month.add(index, 'day')
            const date = day.format('YYYY-MM-DD')
            const reward = rewards.get(date)
            const style = index === 0 ? { gridColumnStart: day.day() + 1 } : {}
            const className = cn(
              DAY_CLASS,
              date === today && 'ring-primary ring-1 ring-inset',
              reward === undefined
                ? 'text-muted-foreground'
                : 'bg-primary/12 text-primary font-semibold'
            )
            if (reward === undefined) {
              return (
                <div key={date} style={style}>
                  <span className={className}>{index + 1}</span>
                </div>
              )
            }
            const earned = `+${formatQuotaWithCurrency(reward)}`
            return (
              <div key={date} style={style}>
                <Tooltip>
                  <TooltipTrigger
                    aria-label={`${date} ${t('Checked in')} ${earned}`}
                    className={className}
                  >
                    {index + 1}
                  </TooltipTrigger>
                  <TooltipContent>{earned}</TooltipContent>
                </Tooltip>
              </div>
            )
          })}
        </div>
      </div>
      <dl className='grid grid-cols-3 gap-3 border-t pt-4 lg:grid-cols-1 lg:content-center lg:gap-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6'>
        {figures.map(([label, value]) => (
          <div key={label} className='min-w-0'>
            <dt
              className='text-muted-foreground truncate text-xs'
              title={label}
            >
              {label}
            </dt>
            <dd className='truncate text-sm font-semibold tabular-nums lg:text-2xl'>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </TitledCard>
  )
}

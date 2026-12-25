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
import { lazy, Suspense, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota } from '@/lib/format'
import { formatChartTime } from '@/lib/time'

import {
  buildTrendBuckets,
  type OverviewPeriod,
  type UsageMetric,
} from '../../../lib/overview'
import type { UserOverview } from '../../../types'
import { PanelWrapper } from '../../ui/compact/panel-wrapper'

const LazyUsageTrendChart = lazy(() =>
  import('./usage-trend-chart').then((module) => ({
    default: module.UsageTrendChart,
  }))
)

const METRICS: { id: UsageMetric; labelKey: string }[] = [
  { id: 'quota', labelKey: 'Cost' },
  { id: 'count', labelKey: 'Requests' },
  { id: 'token_used', labelKey: 'Tokens' },
]

export function UsageTrendPanel(props: {
  usage: NonNullable<UserOverview['usage']>
  period: OverviewPeriod
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [metric, setMetric] = useState<UsageMetric>('quota')
  const { usage, period } = props
  const buckets = useMemo(
    () => buildTrendBuckets(usage.trend, period),
    [period, usage.trend]
  )
  const hourly = period.range === '24h'

  return (
    <PanelWrapper
      title={t('Usage trend')}
      height='h-64'
      empty={usage.total.count === 0 && usage.total.quota === 0}
      emptyMessage={t('No usage in this period')}
      headerActions={
        <ToggleGroup
          value={[metric]}
          onValueChange={(values) => {
            const next = METRICS.find((item) => item.id === values[0])
            // Pressing the selected measure again keeps it selected.
            if (next) setMetric(next.id)
          }}
          variant='outline'
          size='sm'
          aria-label={t('Usage trend')}
        >
          {METRICS.map((item) => (
            <ToggleGroupItem key={item.id} value={item.id}>
              {t(item.labelKey)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <div className='h-64' aria-hidden='true'>
        <Suspense fallback={<Skeleton className='h-full w-full' />}>
          <LazyUsageTrendChart
            buckets={buckets}
            metric={metric}
            hourly={hourly}
          />
        </Suspense>
      </div>
      {/* A canvas says nothing to screen readers, so the figures follow. */}
      <table className='sr-only'>
        <caption>{t('Usage trend')}</caption>
        <thead>
          <tr>
            <th scope='col'>{t('Time')}</th>
            {METRICS.map((item) => (
              <th key={item.id} scope='col'>
                {t(item.labelKey)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.start}>
              <th scope='row'>
                {formatChartTime(bucket.start, hourly ? 'hour' : 'day')}
              </th>
              <td>{formatQuota(bucket.quota)}</td>
              <td>{formatNumber(bucket.count, locale)}</td>
              <td>{formatNumber(bucket.token_used, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PanelWrapper>
  )
}

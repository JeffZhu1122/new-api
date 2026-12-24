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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Figure } from '@/components/ui/figure'
import { getUserQuotaDates } from '@/features/dashboard/api'
import {
  buildQueryParams,
  calculateDashboardStats,
  getDefaultDays,
  safeDivide,
} from '@/features/dashboard/lib'
import type {
  QuotaDataItem,
  DashboardFilters,
} from '@/features/dashboard/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatCompactNumber, formatNumber, formatQuota } from '@/lib/format'
import { computeTimeRange } from '@/lib/time'
import { useAuthStore } from '@/stores/auth-store'

interface LogStatCardsProps {
  filters?: DashboardFilters
  onDataUpdate?: (data: QuotaDataItem[], loading: boolean) => void
}

export function LogStatCards(props: LogStatCardsProps) {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.auth.user)
  const isAdmin = !!(user?.role && user.role >= 10)
  const [stats, setStats] = useState<ReturnType<
    typeof calculateDashboardStats
  > | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const [timeRangeMinutes, setTimeRangeMinutes] = useState(0)

  const { filters, onDataUpdate } = props

  useEffect(() => {
    const abortController = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)

    setError(false)
    onDataUpdate?.([], true)

    const timeRange = computeTimeRange(
      getDefaultDays(filters?.time_granularity),
      filters?.start_timestamp,
      filters?.end_timestamp
    )
    const timeDiff = (timeRange.end_timestamp - timeRange.start_timestamp) / 60
    setTimeRangeMinutes(timeDiff)

    void getUserQuotaDates(buildQueryParams(timeRange, filters), isAdmin)
      .then((res) => {
        if (abortController.signal.aborted) return
        const data = res?.data || []
        setStats(calculateDashboardStats(data))
        onDataUpdate?.(data, false)
      })
      .catch(() => {
        if (abortController.signal.aborted) return
        setStats(null)
        setError(true)
        onDataUpdate?.([], false)
      })
      .finally(() => {
        if (!abortController.signal.aborted) {
          setLoading(false)
        }
      })

    return () => {
      abortController.abort()
    }
  }, [filters, isAdmin, onDataUpdate])

  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const count = (value: number | undefined) =>
    formatCompactNumber(value ?? 0, locale)
  const exact = (value: number | undefined) => formatNumber(value ?? 0, locale)
  const show = (value: string) => {
    if (loading) return undefined
    return error ? '--' : value
  }

  return (
    <div className='brand-surface divide-hairline grid grid-cols-2 gap-x-4 gap-y-5 rounded-2xl p-4 sm:p-5 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:px-0'>
      <Figure
        label={t('Cost')}
        value={show(formatQuota(stats?.totalQuota ?? 0))}
      />
      <Figure
        label={t('Requests')}
        value={show(count(stats?.totalCount))}
        title={exact(stats?.totalCount)}
        note={
          stats &&
          `${t('Average RPM')} ${formatNumber(safeDivide(stats.totalCount, timeRangeMinutes), locale)}`
        }
      />
      <Figure
        label={t('Tokens')}
        value={show(count(stats?.totalTokens))}
        title={exact(stats?.totalTokens)}
        note={
          stats &&
          `${t('Average TPM')} ${count(safeDivide(stats.totalTokens, timeRangeMinutes))}`
        }
      />
      <Figure
        label={t('Cache Read')}
        value={show(count(stats?.totalCacheReadTokens))}
        title={exact(stats?.totalCacheReadTokens)}
        note={
          stats &&
          `${t('Cache Write')} ${count(stats.totalCacheCreationTokens)}`
        }
      />
    </div>
  )
}

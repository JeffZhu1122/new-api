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
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getFlowQuotaDates } from '@/features/dashboard/api'
import { buildQueryParams, getDefaultDays } from '@/features/dashboard/lib'
import type {
  DashboardFilters,
  FlowQuotaDataItem,
} from '@/features/dashboard/types'
import { toIntlLocale } from '@/i18n/languages'
import {
  formatCompactNumber,
  formatNumber,
  formatPercent,
  formatQuota,
} from '@/lib/format'
import { requireServerSuccess } from '@/lib/server-error-message'
import { computeTimeRange } from '@/lib/time'

import { PanelLink } from '../../overview/compact/panel-link'
import { PanelWrapper } from '../../ui/compact/panel-wrapper'

interface KeyUsage {
  id: number
  name: string
  quota: number
  count: number
  tokens: number
}

/** Usage per key, the costliest first. */
function sumByKey(rows: FlowQuotaDataItem[]): KeyUsage[] {
  const keys = new Map<number, KeyUsage>()
  for (const row of rows) {
    const id = row.token_id ?? 0
    const key = keys.get(id) ?? {
      id,
      name: row.token_name ?? '',
      quota: 0,
      count: 0,
      tokens: 0,
    }
    key.quota += row.quota ?? 0
    key.count += row.count ?? 0
    key.tokens += row.token_used ?? 0
    keys.set(id, key)
  }
  return [...keys.values()].sort(
    (a, b) => b.quota - a.quota || b.count - a.count
  )
}

export function KeyUsagePanel(props: { filters: DashboardFilters }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { filters } = props
  const params = useMemo(
    () =>
      buildQueryParams(
        computeTimeRange(
          getDefaultDays(filters.time_granularity),
          filters.start_timestamp,
          filters.end_timestamp
        ),
        filters
      ),
    [filters]
  )
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'key-usage', params],
    queryFn: async () =>
      requireServerSuccess(await getFlowQuotaDates(params)).data ?? [],
    select: sumByKey,
    staleTime: 60 * 1000,
  })
  const keys = data ?? []
  const total = keys.reduce((sum, key) => sum + key.quota, 0)

  return (
    <PanelWrapper
      title={t('Usage by API key')}
      height='h-40'
      loading={isLoading}
      empty={keys.length === 0}
      emptyMessage={t('No usage in this period')}
      headerActions={<PanelLink to='/keys' label={t('Manage')} />}
      contentClassName='p-0 sm:p-0'
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className='ps-4 sm:ps-5'>{t('API Key')}</TableHead>
            <TableHead className='text-end max-sm:hidden'>
              {t('Requests')}
            </TableHead>
            <TableHead className='text-end max-sm:hidden'>
              {t('Tokens')}
            </TableHead>
            <TableHead className='text-end'>{t('Cost')}</TableHead>
            <TableHead className='w-1/4 pe-4 sm:pe-5'>{t('Share')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className='[&>tr]:h-12'>
          {keys.map((key) => {
            const share = total > 0 ? (key.quota / total) * 100 : 0
            return (
              <TableRow key={key.id}>
                <TableCell className='max-w-40 truncate ps-4 font-medium sm:ps-5'>
                  {key.name || `#${key.id}`}
                </TableCell>
                <TableCell className='text-end tabular-nums max-sm:hidden'>
                  {formatNumber(key.count, locale)}
                </TableCell>
                <TableCell
                  className='text-end tabular-nums max-sm:hidden'
                  title={formatNumber(key.tokens, locale)}
                >
                  {formatCompactNumber(key.tokens, locale)}
                </TableCell>
                <TableCell className='text-end font-medium tabular-nums'>
                  {formatQuota(key.quota)}
                </TableCell>
                <TableCell className='pe-4 sm:pe-5'>
                  <div className='flex items-center gap-3'>
                    <div className='bg-muted h-1.5 min-w-8 flex-1 overflow-hidden rounded-full'>
                      <div
                        className='bg-chart-1 h-full rounded-full'
                        style={{ width: `${share}%` }}
                      />
                    </div>
                    <span className='text-muted-foreground w-10 text-end text-xs tabular-nums'>
                      {formatPercent(Math.round(share))}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </PanelWrapper>
  )
}

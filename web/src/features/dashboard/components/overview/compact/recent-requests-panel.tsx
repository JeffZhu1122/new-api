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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getRecentUserLogs } from '@/features/usage-logs/api'
import { LOG_TYPE_ENUM } from '@/features/usage-logs/constants'
import type { UsageLog } from '@/features/usage-logs/data/schema'
import { logTokenName } from '@/features/usage-logs/lib/format'
import { toIntlLocale } from '@/i18n/languages'
import {
  formatLogQuota,
  formatNumber,
  formatTimestampRelative,
  formatTimestampToDate,
  formatUseTime,
} from '@/lib/format'
import { requireServerSuccess } from '@/lib/server-error-message'
import { useAuthStore } from '@/stores/auth-store'

import { PanelWrapper } from '../../ui/compact/panel-wrapper'
import { ModelLabel } from './model-label'
import { PanelLink } from './panel-link'

export function RecentRequestsPanel() {
  const { t } = useTranslation()
  const userId = useAuthStore((state) => state.auth.user?.id)
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'overview', 'recent-requests', userId],
    queryFn: async () => requireServerSuccess(await getRecentUserLogs()).data,
    staleTime: 30 * 1000,
  })

  return (
    <PanelWrapper
      title={t('Recent requests')}
      height='h-48'
      loading={isLoading}
      empty={!data?.length}
      emptyMessage={t('No requests yet')}
      headerActions={
        <PanelLink
          to='/usage-logs/$section'
          params={{ section: 'common' }}
          label={t('View all')}
        />
      }
      contentClassName='p-0 sm:p-0'
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className='ps-4 sm:ps-5'>{t('Model')}</TableHead>
            <TableHead className='max-md:hidden'>{t('API Key')}</TableHead>
            <TableHead className='text-end max-lg:hidden'>
              {t('Tokens')}
            </TableHead>
            <TableHead className='text-end max-lg:hidden'>
              {t('Duration')}
            </TableHead>
            <TableHead className='text-end'>{t('Cost')}</TableHead>
            <TableHead className='pe-4 text-end max-sm:hidden sm:pe-5'>
              {t('Time')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className='[&>tr]:h-12'>
          {data?.map((log) => (
            <RequestRow key={log.request_id || log.id} log={log} />
          ))}
        </TableBody>
      </Table>
    </PanelWrapper>
  )
}

function RequestRow(props: { log: UsageLog }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { log } = props
  const failed = log.type === LOG_TYPE_ENUM.ERROR
  const time = formatTimestampRelative(log.created_at, 'seconds', locale)

  return (
    <TableRow>
      <TableCell className='max-w-0 min-w-36 ps-4 sm:ps-5'>
        <div className='flex min-w-0 items-center gap-2'>
          <Link
            to='/usage-logs/$section'
            params={{ section: 'common' }}
            // The log page searches a time range, so it has to hold the log.
            search={{
              requestId: log.request_id,
              startTime: (log.created_at - 60) * 1000,
              endTime: (log.created_at + 60) * 1000,
            }}
            className='min-w-0 underline-offset-4 hover:underline'
          >
            <ModelLabel name={log.model_name} />
          </Link>
          {failed && <Badge variant='destructive'>{t('Failed')}</Badge>}
        </div>
        <div className='text-muted-foreground mt-1 truncate ps-7 text-xs sm:hidden'>
          {time}
        </div>
      </TableCell>
      <TableCell className='text-muted-foreground max-w-40 truncate max-md:hidden'>
        {logTokenName(log, t)}
      </TableCell>
      <TableCell className='text-end tabular-nums max-lg:hidden'>
        {failed
          ? '-'
          : formatNumber(log.prompt_tokens + log.completion_tokens, locale)}
      </TableCell>
      <TableCell className='text-end tabular-nums max-lg:hidden'>
        {formatUseTime(log.use_time)}
      </TableCell>
      <TableCell className='text-end font-medium tabular-nums'>
        {failed ? '-' : formatLogQuota(log.quota)}
      </TableCell>
      <TableCell
        title={formatTimestampToDate(log.created_at)}
        className='text-muted-foreground pe-4 text-end max-sm:hidden sm:pe-5'
      >
        {time}
      </TableCell>
    </TableRow>
  )
}

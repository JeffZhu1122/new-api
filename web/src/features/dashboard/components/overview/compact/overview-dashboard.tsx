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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useStatus } from '@/hooks/use-status'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { useDashboardContentVisibility } from '../../../hooks/use-status-data'
import { useUserOverview } from '../../../hooks/use-user-overview'
import { DEFAULT_OVERVIEW_RANGE, OVERVIEW_RANGES } from '../../../lib/overview'
import { AnnouncementsPanel } from '../announcements-panel'
import { ApiInfoPanel } from '../api-info-panel'
import { FAQPanel } from '../faq-panel'
import { PerformanceHealthPanel } from '../performance-health-panel'
import { UptimePanel } from '../uptime-panel'
import { AccountFigures } from './account-figures'
import { KeysPanel } from './keys-panel'
import { ModelCostsPanel } from './model-costs-panel'
import { RecentRequestsPanel } from './recent-requests-panel'
import { SubscriptionsPanel } from './subscriptions-panel'
import { TasksPanel } from './tasks-panel'
import { UsageTrendPanel } from './usage-trend-panel'

const PANEL_ROW_CLASS =
  'grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] [&>*]:min-w-0'

export function OverviewDashboard() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const user = useAuthStore((state) => state.auth.user)
  const { uptimeKuma } = useDashboardContentVisibility()
  const [range, setRange] = useState(DEFAULT_OVERVIEW_RANGE)
  // The site may keep users from searching this far back.
  const maxDays = status?.log_max_range_days || Number.POSITIVE_INFINITY
  const ranges = OVERVIEW_RANGES.filter((item) => item.days <= maxDays)
  const activeRange = ranges.some((item) => item.id === range) ? range : '24h'

  const overviewQuery = useUserOverview(activeRange)
  const period = overviewQuery.data?.period
  const overview = overviewQuery.data?.overview
  const usage = overview?.usage
  const tasks = overview?.tasks
  const hasTasks = !!tasks && tasks.running + tasks.succeeded + tasks.failed > 0

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Overview')}</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <ToggleGroup
          value={[activeRange]}
          onValueChange={(values) => {
            const next = ranges.find((item) => item.id === values[0])
            // Pressing the selected range again keeps it selected.
            if (next) setRange(next.id)
          }}
          variant='outline'
          size='sm'
          aria-label={t('Time range')}
        >
          {ranges.map((item) => (
            <ToggleGroupItem key={item.id} value={item.id}>
              {t(item.labelKey)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        <div
          className='mx-auto flex w-full max-w-7xl flex-col gap-4'
          aria-busy={overviewQuery.isFetching}
        >
          <AccountFigures
            usage={usage}
            period={period}
            loading={overviewQuery.isLoading}
          />

          {overviewQuery.isLoading && (
            <>
              <div className={PANEL_ROW_CLASS}>
                <Skeleton className='h-80 rounded-2xl' />
                <Skeleton className='h-80 rounded-2xl' />
              </div>
              <div className={PANEL_ROW_CLASS}>
                <Skeleton className='h-72 rounded-2xl' />
                <Skeleton className='h-72 rounded-2xl' />
              </div>
            </>
          )}
          {overviewQuery.isError && !overview && (
            <ErrorState
              className='brand-surface min-h-60 rounded-2xl'
              title={t('Failed to load the overview')}
              onRetry={() => void overviewQuery.refetch()}
            />
          )}

          {usage && period && (
            <div className={PANEL_ROW_CLASS}>
              <UsageTrendPanel usage={usage} period={period} />
              <ModelCostsPanel usage={usage} />
            </div>
          )}
          {overview && (
            <div className={PANEL_ROW_CLASS}>
              <RecentRequestsPanel />
              <div className='flex flex-col gap-4 [&>*:last-child]:flex-1'>
                <KeysPanel keys={overview.keys} />
                {hasTasks && <TasksPanel tasks={tasks} />}
              </div>
            </div>
          )}

          {/* Panels without content render nothing, and the rest share the
              rows between them. Each row fills up, the last one included. */}
          <div className='flex flex-wrap gap-4 empty:hidden [&>*]:min-w-0 [&>*]:flex-[1_1_min(100%,20rem)]'>
            {overview && overview.subscriptions.length > 0 && (
              <SubscriptionsPanel subscriptions={overview.subscriptions} />
            )}
            <ApiInfoPanel />
            <AnnouncementsPanel />
            {uptimeKuma && <UptimePanel />}
            <FAQPanel />
          </div>
          {!!user?.role && user.role >= ROLE.ADMIN && (
            <PerformanceHealthPanel />
          )}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

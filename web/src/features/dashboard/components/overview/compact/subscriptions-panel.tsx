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
import { useTranslation } from 'react-i18next'

import { Progress } from '@/components/ui/progress'
import { formatQuota } from '@/lib/format'
import { formatDate } from '@/lib/time'

import type { UserOverview } from '../../../types'
import { PanelWrapper } from '../../ui/compact/panel-wrapper'
import { PanelLink } from './panel-link'

export function SubscriptionsPanel(props: {
  subscriptions: UserOverview['subscriptions']
}) {
  const { t } = useTranslation()

  return (
    <PanelWrapper
      title={t('My Subscriptions')}
      headerActions={
        <PanelLink to='/wallet/subscriptions' label={t('Manage')} />
      }
    >
      <ul className='flex flex-col gap-5'>
        {props.subscriptions.map((subscription) => {
          const limited = subscription.amount_total > 0
          const title = subscription.title || t('Subscription')
          return (
            <li key={subscription.id} className='flex flex-col gap-2'>
              <div className='flex items-baseline justify-between gap-3 text-sm'>
                <span className='truncate font-medium'>{title}</span>
                <span className='text-muted-foreground shrink-0 text-xs'>
                  {t('Expires {{time}}', {
                    time: formatDate(subscription.end_time),
                  })}
                </span>
              </div>
              {limited && (
                <Progress
                  aria-label={title}
                  value={Math.min(
                    100,
                    (subscription.amount_used / subscription.amount_total) * 100
                  )}
                />
              )}
              <div className='text-muted-foreground flex flex-wrap justify-between gap-x-3 text-xs tabular-nums'>
                <span>
                  {limited
                    ? t('{{used}} of {{total}} used', {
                        used: formatQuota(subscription.amount_used),
                        total: formatQuota(subscription.amount_total),
                      })
                    : t('Unlimited')}
                </span>
                {subscription.next_reset_time > 0 && (
                  <span>
                    {t('Resets {{time}}', {
                      time: formatDate(subscription.next_reset_time),
                    })}
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </PanelWrapper>
  )
}

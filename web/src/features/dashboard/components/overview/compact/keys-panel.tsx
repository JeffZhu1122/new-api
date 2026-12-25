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
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatQuota } from '@/lib/format'
import { formatDate } from '@/lib/time'

import type { UserOverview } from '../../../types'
import { PanelWrapper } from '../../ui/compact/panel-wrapper'
import { PanelLink } from './panel-link'

type KeyAttention = UserOverview['keys']['attention'][number]

function describeAttention(key: KeyAttention, t: TFunction): string {
  switch (key.reason) {
    case 'expired':
      return t('Expired')
    case 'exhausted':
      return t('Out of quota')
    case 'expiring':
      return t('Expires {{time}}', { time: formatDate(key.expired_time) })
    case 'low_quota':
      return t('{{quota}} left', { quota: formatQuota(key.remain_quota) })
  }
}

/** Keys to look at first, then the ones that spend the most. */
export function KeysPanel(props: { keys: UserOverview['keys'] }) {
  const { t } = useTranslation()
  const { keys } = props

  if (keys.total === 0) {
    return (
      <PanelWrapper title={t('API Keys')}>
        <div className='flex flex-col items-start gap-3'>
          <p className='text-muted-foreground text-sm'>
            {t('Create an API key to start sending requests.')}
          </p>
          <Button size='sm' nativeButton={false} render={<Link to='/keys' />}>
            {t('Create API Key')}
          </Button>
        </div>
      </PanelWrapper>
    )
  }

  return (
    <PanelWrapper
      title={t('API Keys')}
      description={t('{{usable}} of {{total}} usable', {
        usable: keys.usable,
        total: keys.total,
      })}
      headerActions={<PanelLink to='/keys' label={t('Manage')} />}
      contentClassName='flex flex-col gap-5'
    >
      {keys.attention.length > 0 && (
        <ul className='flex flex-col gap-3'>
          {keys.attention.map((key) => {
            const stopped =
              key.reason === 'expired' || key.reason === 'exhausted'
            return (
              <li
                key={key.id}
                className='flex items-center justify-between gap-3 text-sm'
              >
                <span className='truncate' title={key.name}>
                  {key.name}
                </span>
                <Badge variant={stopped ? 'destructive' : 'warning'}>
                  {describeAttention(key, t)}
                </Badge>
              </li>
            )
          })}
        </ul>
      )}
      {keys.top.length > 0 && (
        <section className='flex flex-col gap-3'>
          <h4 className='text-muted-foreground text-xs'>{t('Most used')}</h4>
          <ul className='flex flex-col gap-3'>
            {keys.top.map((key) => (
              <li
                key={key.id}
                className='flex items-center justify-between gap-3 text-sm'
              >
                <span className='truncate' title={key.name}>
                  {key.name}
                </span>
                <span className='shrink-0 font-medium tabular-nums'>
                  {formatQuota(key.quota)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {keys.attention.length === 0 && keys.top.length === 0 && (
        <p className='text-muted-foreground text-sm'>
          {t('No usage in this period')}
        </p>
      )}
    </PanelWrapper>
  )
}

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

import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'

import type { UserOverview } from '../../../types'
import { PanelWrapper } from '../../ui/compact/panel-wrapper'
import { PanelLink } from './panel-link'

/** Image and video tasks by state. */
export function TasksPanel(props: { tasks: UserOverview['tasks'] }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { tasks } = props

  return (
    <PanelWrapper
      title={t('Task Logs')}
      headerActions={
        <PanelLink
          to='/usage-logs/$section'
          params={{ section: 'task' }}
          label={t('View all')}
        />
      }
    >
      <dl className='grid grid-cols-3 gap-4'>
        {[
          { label: t('Running'), value: tasks.running },
          { label: t('Success'), value: tasks.succeeded },
          { label: t('Failed'), value: tasks.failed },
        ].map((state) => (
          <div key={state.label} className='flex min-w-0 flex-col gap-1'>
            <dt className='text-muted-foreground truncate text-xs'>
              {state.label}
            </dt>
            <dd className='font-display text-xl font-semibold tabular-nums'>
              {formatNumber(state.value, locale)}
            </dd>
          </div>
        ))}
      </dl>
    </PanelWrapper>
  )
}

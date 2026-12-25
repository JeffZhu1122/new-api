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

import { formatQuota } from '@/lib/format'

import type { UserOverview } from '../../../types'
import { PanelWrapper } from '../../ui/compact/panel-wrapper'
import { ModelLabel } from './model-label'
import { PanelLink } from './panel-link'

/** The costliest models, each bar measured against the first. */
export function ModelCostsPanel(props: {
  usage: NonNullable<UserOverview['usage']>
}) {
  const { t } = useTranslation()
  const { models } = props.usage
  const top = Math.max(models[0]?.quota ?? 0, 1)

  return (
    <PanelWrapper
      title={t('Cost by model')}
      height='h-64'
      empty={models.length === 0}
      emptyMessage={t('No usage in this period')}
      headerActions={
        <PanelLink
          to='/dashboard/$section'
          params={{ section: 'models' }}
          label={t('Usage Analytics')}
        />
      }
    >
      <ol className='flex min-h-64 flex-col justify-between gap-4'>
        {models.map((model) => (
          <li key={model.model_name} className='flex flex-col gap-2'>
            <div className='flex items-center justify-between gap-3 text-sm'>
              <ModelLabel name={model.model_name} />
              <span className='shrink-0 font-medium tabular-nums'>
                {formatQuota(model.quota)}
              </span>
            </div>
            <div className='bg-muted h-1.5 overflow-hidden rounded-full'>
              <div
                className='bg-chart-1 h-full rounded-full'
                style={{ width: `${(model.quota / top) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </PanelWrapper>
  )
}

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

import { ActivityTimeCell } from '@/components/activity-time-cell'

import { isStaleApiKey } from '../lib/stale-key'
import type { ApiKey } from '../types'

export { TimestampCell as ApiKeyTimestampCell } from '@/components/activity-time-cell'

export function ApiKeyActivityCell(props: {
  apiKey: ApiKey
  now: number
  layout?: 'rows' | 'columns'
}) {
  const { t } = useTranslation()

  return (
    <ActivityTimeCell
      createdAt={props.apiKey.created_time}
      lastAt={props.apiKey.accessed_time}
      lastLabel={t('Last Used')}
      lastClassName={
        isStaleApiKey(props.apiKey, props.now)
          ? 'text-warning'
          : 'text-muted-foreground'
      }
      now={props.now}
      layout={props.layout}
    />
  )
}

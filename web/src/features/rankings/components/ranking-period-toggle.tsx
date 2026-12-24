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

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import type { RankingPeriod } from '../types'

const PERIODS: { id: RankingPeriod; labelKey: string }[] = [
  { id: 'today', labelKey: 'Today' },
  { id: 'week', labelKey: 'Week' },
  { id: 'month', labelKey: 'Month' },
  { id: 'year', labelKey: 'Year' },
]

export function RankingPeriodToggle(props: {
  period: RankingPeriod
  onPeriodChange: (period: RankingPeriod) => void
}) {
  const { t } = useTranslation()

  return (
    <ToggleGroup
      value={[props.period]}
      onValueChange={(values) => {
        const next = PERIODS.find((period) => period.id === values[0])
        // Pressing the selected period again keeps it selected.
        if (next) props.onPeriodChange(next.id)
      }}
      variant='outline'
      size='sm'
      aria-label={t('Period')}
    >
      {PERIODS.map((period) => (
        <ToggleGroupItem key={period.id} value={period.id} className='h-8 px-3'>
          {t(period.labelKey)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

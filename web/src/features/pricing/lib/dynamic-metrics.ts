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
import type { TFunction } from 'i18next'

import {
  getDynamicPriceUnitLabelKey,
  type DynamicPricingSummary,
} from './dynamic-price'
import { taskUsageUnitLabel } from './task-price-display'

export type PriceMetric = { label: string; value: string }

/** Whether an expression prices whole requests or images, not only tokens. */
export function hasRequestPriceEntry(summary: DynamicPricingSummary): boolean {
  return summary.primaryEntries.some(
    (entry) => entry.unit === 'request' || entry.unit === 'image'
  )
}

/** The leading prices of a dynamic pricing summary as labelled values. */
export function dynamicPriceMetrics(
  summary: DynamicPricingSummary,
  tokenUnitLabel: string,
  t: TFunction,
  language: string
): PriceMetric[] {
  const hasRequestPrice = hasRequestPriceEntry(summary)
  return summary.primaryEntries
    .slice(0, hasRequestPrice ? 3 : 2)
    .map((entry) => {
      const unit = getDynamicPriceUnitLabelKey(entry)
      const unitLabel = taskUsageUnitLabel(entry, language, unit ? t(unit) : '')
      let suffix = unitLabel ? `/${unitLabel}` : ''
      if (hasRequestPrice && entry.unit === 'token') {
        suffix = `/${t('{{unit}} tokens', { unit: tokenUnitLabel })}`
      }
      return {
        label:
          entry.labelKind === 'schema' ? entry.shortLabel : t(entry.shortLabel),
        value: `${entry.formattedRange ?? entry.formatted}${suffix}`,
      }
    })
}

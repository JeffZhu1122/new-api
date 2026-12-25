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
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { DEFAULT_TOKEN_UNIT } from '../../constants'
import { useBillingTime } from '../../hooks/use-billing-time'
import { formatDiscount } from '../../lib/discount'
import {
  dynamicPriceMetrics,
  hasRequestPriceEntry,
  type PriceMetric,
} from '../../lib/dynamic-metrics'
import {
  getDynamicPricingSummary,
  isUnconfiguredTaskUsageModel,
} from '../../lib/dynamic-price'
import {
  getDisplayGroupRatio,
  isTokenBasedModel,
} from '../../lib/model-helpers'
import { withBasePricing } from '../../lib/plugin-pricing'
import { formatPrice, formatRequestPrice } from '../../lib/price'
import type { ModelPriceCellOptions } from '../model-price-cell'

function PriceLine(props: {
  metrics: PriceMetric[]
  suffix: string
  className?: string
}) {
  return (
    <span className={cn('whitespace-nowrap tabular-nums', props.className)}>
      {props.metrics.map((metric, index) => (
        <span key={metric.label}>
          {index > 0 && ' / '}
          {metric.label && `${metric.label} `}
          {metric.value}
        </span>
      ))}
      {props.suffix && ` ${props.suffix}`}
    </span>
  )
}

/**
 * Price of a model in the model square's list: what the viewer pays and, when
 * their group or the recharge rate makes it cheaper, the standard price struck
 * through above it with the discount beside it.
 */
export function ModelListPrice(props: {
  model: Parameters<typeof withBasePricing>[0]
  options?: ModelPriceCellOptions
  align?: 'start' | 'end'
}) {
  const { t, i18n } = useTranslation()
  const model = useMemo(() => withBasePricing(props.model), [props.model])
  // Re-render when the display currency changes; the formatters read it.
  useSystemConfigStore((state) => state.config.currency)
  const billingTime = useBillingTime(model.billing_expr)

  const options = props.options ?? {}
  const tokenUnit = options.tokenUnit ?? DEFAULT_TOKEN_UNIT
  const tokenUnitLabel = tokenUnit === 'K' ? '1K' : '1M'
  const priceRate = options.priceRate ?? 1
  const usdExchangeRate = options.usdExchangeRate ?? 1
  const groupRatio = getDisplayGroupRatio(model, options.selectedGroup)
  const discount = formatDiscount(
    groupRatio * (options.showRechargePrice ? priceRate / usdExchangeRate : 1),
    i18n.resolvedLanguage || i18n.language
  )

  const summarize = (ratio: number, recharge: boolean) =>
    getDynamicPricingSummary(model, {
      priceRate,
      usdExchangeRate,
      showRechargePrice: recharge,
      now: billingTime === undefined ? undefined : new Date(billingTime),
      tokenUnit,
      groupRatioMultiplier: ratio,
    })
  const summary = summarize(groupRatio, options.showRechargePrice ?? false)

  const notes: string[] = []
  let metrics: PriceMetric[] = []
  let standard: PriceMetric[] = []
  let suffix = `/${tokenUnitLabel}`
  let fallback = ''

  if (summary) {
    if (summary.providerCount) {
      notes.push(t('{{count}} providers', { count: summary.providerCount }))
    }
    if (summary.hasUnconfiguredProviders) {
      notes.push(t('Not configured for some providers'))
    }
    if (summary.isSpecialExpression) {
      fallback = t('Special billing expression')
    } else if (summary.primaryEntries.length === 0) {
      fallback = summary.hasUnconfiguredProviders
        ? t('Not configured')
        : t('Dynamic Pricing')
    } else {
      const language = i18n.language
      metrics = dynamicPriceMetrics(summary, tokenUnitLabel, t, language)
      const base = discount ? summarize(1, false) : null
      if (base) {
        standard = dynamicPriceMetrics(base, tokenUnitLabel, t, language)
      }
      // These entries already carry their own unit.
      if (summary.isTaskUsage || hasRequestPriceEntry(summary)) suffix = ''
      if (summary.isTimePricing) notes.push(t('Current period price'))
      if (summary.isMixedBilling) notes.push(t('Token or per-call pricing'))
      if (summary.tierCount > 1) {
        notes.push(t('{{count}} tiers', { count: summary.tierCount }))
      }
    }
  } else if (isUnconfiguredTaskUsageModel(model)) {
    fallback = t('Not configured')
  } else if (isTokenBasedModel(model)) {
    if (!Number.isFinite(model.model_ratio)) {
      fallback = t('Unset price')
    } else {
      // A model without groups is priced at ratio 1, the standard price.
      const standardModel = { ...model, enable_groups: [] }
      const read = (source: typeof model, type: 'input' | 'output') =>
        formatPrice(
          source,
          type,
          tokenUnit,
          source === model && options.showRechargePrice,
          priceRate,
          usdExchangeRate,
          options.selectedGroup
        )
      const list = (source: typeof model): PriceMetric[] => [
        { label: t('Input'), value: read(source, 'input') },
        { label: t('Output'), value: read(source, 'output') },
      ]
      metrics = list(model)
      if (discount) standard = list(standardModel)
    }
  } else if (!Number.isFinite(model.model_price)) {
    fallback = t('Unset price')
  } else {
    suffix = `/${t('request')}`
    metrics = [
      {
        label: '',
        value: formatRequestPrice(
          model,
          options.showRechargePrice,
          priceRate,
          usdExchangeRate,
          options.selectedGroup
        ),
      },
    ]
    if (discount) {
      standard = [
        {
          label: '',
          value: formatRequestPrice({ ...model, enable_groups: [] }),
        },
      ]
    }
  }

  return (
    <span
      className={cn(
        'flex flex-col gap-0.5',
        props.align === 'start' ? 'items-start' : 'items-end text-right'
      )}
    >
      {standard.length > 0 && (
        <s className='text-muted-foreground/70 text-xs'>
          <span className='sr-only'>{t('Standard price')}: </span>
          <PriceLine metrics={standard} suffix={suffix} />
        </s>
      )}
      {fallback ? (
        <span className='text-muted-foreground text-sm'>{fallback}</span>
      ) : (
        <span className='flex flex-wrap items-center gap-x-2 gap-y-0.5 sm:flex-nowrap'>
          <PriceLine
            metrics={metrics}
            suffix={suffix}
            className='text-sm font-medium'
          />
          {discount && (
            <span className='text-success text-xs font-medium whitespace-nowrap'>
              {t('{{discount}} off', { discount })}
            </span>
          )}
        </span>
      )}
      {notes.length > 0 && (
        <span className='text-muted-foreground text-xs whitespace-normal'>
          {notes.join(' · ')}
        </span>
      )}
    </span>
  )
}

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
import { VChart } from '@visactor/react-vchart'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'
import { formatCompactNumber, formatNumber, formatQuota } from '@/lib/format'
import { useThemeColor } from '@/lib/theme-color'
import { formatChartTime } from '@/lib/time'
import { useChartTheme } from '@/lib/use-chart-theme'
import { VCHART_OPTION } from '@/lib/vchart'

import type { TrendBucket, UsageMetric } from '../../../lib/overview'

interface TrendDatum extends TrendBucket {
  label: string
}

/** One measure per bucket; the tooltip gives the other two beside it. */
export function UsageTrendChart(props: {
  buckets: TrendBucket[]
  metric: UsageMetric
  hourly: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { resolvedTheme, themeReady } = useChartTheme()
  const barColor = useThemeColor('--chart-1')
  const labelColor = useThemeColor('--muted-foreground')
  const gridColor = useThemeColor('--border')
  const { buckets, metric, hourly } = props

  const spec = useMemo(() => {
    const values: TrendDatum[] = buckets.map((bucket) => ({
      ...bucket,
      label: formatChartTime(bucket.start, hourly ? 'hour' : 'day'),
    }))
    return {
      type: 'bar' as const,
      data: [{ id: 'usage', values }],
      xField: 'label',
      yField: metric,
      padding: { top: 8, right: 4, bottom: 0, left: 0 },
      barMaxWidth: 28,
      bar: { style: { fill: barColor, cornerRadius: [4, 4, 0, 0] } },
      crosshair: { xField: { visible: true } },
      legends: { visible: false },
      tooltip: {
        // The whole column answers, not only the bar in it.
        mark: { visible: false },
        dimension: {
          title: { value: (datum?: TrendDatum) => datum?.label ?? '' },
          content: [
            {
              hasShape: false,
              key: t('Cost'),
              value: (datum?: TrendDatum) => formatQuota(datum?.quota ?? 0),
            },
            {
              hasShape: false,
              key: t('Requests'),
              value: (datum?: TrendDatum) =>
                formatNumber(datum?.count ?? 0, locale),
            },
            {
              hasShape: false,
              key: t('Tokens'),
              value: (datum?: TrendDatum) =>
                formatNumber(datum?.token_used ?? 0, locale),
            },
          ],
        },
      },
      axes: [
        {
          orient: 'bottom' as const,
          tick: { visible: false },
          domainLine: { style: { stroke: gridColor } },
          label: {
            autoHide: true,
            // The day is in the tooltip; 24 hours have one of each hour.
            formatMethod: (label: string | string[]) =>
              hourly ? String(label).slice(-5) : String(label),
            style: { fill: labelColor, fontSize: 11 },
          },
        },
        {
          orient: 'left' as const,
          tick: { visible: false, tickCount: 4 },
          domainLine: { visible: false },
          grid: { visible: true, style: { stroke: gridColor, lineDash: [] } },
          label: {
            formatMethod: (value: string | string[]) =>
              metric === 'quota'
                ? formatQuota(Number(value))
                : formatCompactNumber(Number(value), locale),
            style: { fill: labelColor, fontSize: 11 },
          },
        },
      ],
    }
  }, [barColor, buckets, gridColor, hourly, labelColor, locale, metric, t])

  if (!themeReady || !barColor) return null
  return (
    <VChart
      key={`${resolvedTheme}-${metric}-${buckets.length}`}
      spec={{
        ...spec,
        theme: resolvedTheme === 'dark' ? 'dark' : 'light',
        background: 'transparent',
      }}
      option={VCHART_OPTION}
    />
  )
}

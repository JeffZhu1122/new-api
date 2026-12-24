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
import dayjs from '@/lib/dayjs'
import { dateToUnixTimestamp } from '@/lib/time'

import type { UsageTotals, UserOverview } from '../types'

export type OverviewRange = '24h' | '7d' | '30d'

export const OVERVIEW_RANGES: {
  id: OverviewRange
  days: number
  labelKey: string
}[] = [
  { id: '24h', days: 1, labelKey: '24 hours' },
  { id: '7d', days: 7, labelKey: '7 days' },
  { id: '30d', days: 30, labelKey: '30 days' },
]

export const DEFAULT_OVERVIEW_RANGE: OverviewRange = '7d'

export type UsageMetric = 'quota' | 'count' | 'token_used'

export interface TrendBucket extends UsageTotals {
  /** Start of the bucket, as a Unix time in seconds. */
  start: number
}

export interface OverviewPeriod {
  range: OverviewRange
  start: number
  end: number
}

/**
 * The last 24 clock hours, or that many local calendar days, up to now. Both
 * start on a bucket edge, so the first bar is as wide as the others.
 */
export function getOverviewPeriod(
  range: OverviewRange,
  now: Date = new Date()
): OverviewPeriod {
  const start =
    range === '24h'
      ? dayjs(now).startOf('hour').subtract(23, 'hour')
      : dayjs(now)
          .startOf('day')
          .subtract(range === '7d' ? 6 : 29, 'day')
  return {
    range,
    start: dateToUnixTimestamp(start.toDate()),
    end: dateToUnixTimestamp(now),
  }
}

/** One bucket per hour or local day of the period, empty ones included. */
export function buildTrendBuckets(
  trend: NonNullable<UserOverview['usage']>['trend'],
  period: OverviewPeriod
): TrendBucket[] {
  const unit = period.range === '24h' ? 'hour' : 'day'
  const buckets: TrendBucket[] = []
  // Stepping by calendar unit keeps days whole across clock changes.
  let edge = dayjs.unix(period.start)
  while (edge.unix() <= period.end) {
    buckets.push({ start: edge.unix(), quota: 0, count: 0, token_used: 0 })
    edge = edge.add(1, unit)
  }
  // Points come oldest first, so the bucket only ever moves forward.
  let index = 0
  for (const point of trend) {
    while (buckets[index + 1]?.start <= point.created_at) index += 1
    const bucket = buckets[index]
    bucket.quota += point.quota
    bucket.count += point.count
    bucket.token_used += point.token_used
  }
  return buckets
}

/** Growth in percent, or null when there is nothing to compare with. */
export function getChangePercent(
  current: number,
  previous: number
): number | null {
  if (previous <= 0) return null
  return ((current - previous) / previous) * 100
}

/**
 * Whole days the balance lasts at the period's average spending, or null when
 * nothing was spent.
 */
export function getRunwayDays(
  balance: number,
  spent: number,
  period: OverviewPeriod
): number | null {
  const days = (period.end - period.start) / 86400
  if (balance <= 0 || spent <= 0 || days <= 0) return null
  return Math.floor(balance / (spent / days))
}

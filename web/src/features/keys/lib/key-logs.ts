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
import { getDefaultTimeRange } from '@/features/usage-logs/lib/utils'

import type { ApiKey } from '../types'

const DAY_MS = 24 * 60 * 60 * 1000
const DEFAULT_MAX_RANGE_DAYS = 365

/**
 * The usage-log search that shows the logs of one key: today's, or for a key
 * last used before, those since that day. The start stays within the longest
 * range the site lets users search.
 */
export function getApiKeyLogsSearch(
  apiKey: Pick<ApiKey, 'id' | 'accessed_time'>,
  maxRangeDays = DEFAULT_MAX_RANGE_DAYS
) {
  const { start, end } = getDefaultTimeRange()
  let startTime = start.getTime()
  if (apiKey.accessed_time > 0) {
    const lastUsedDay = new Date(apiKey.accessed_time * 1000).setHours(
      0,
      0,
      0,
      0
    )
    // The default end is an hour ahead, which leaves the server that margin.
    const earliest = end.getTime() - maxRangeDays * DAY_MS
    startTime = Math.min(startTime, Math.max(lastUsedDay, earliest))
  }
  return { tokenId: apiKey.id, startTime, endTime: end.getTime() }
}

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
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { requireServerSuccess } from '@/lib/server-error-message'
import { useAuthStore } from '@/stores/auth-store'

import { getUserOverview } from '../api'
import { getOverviewPeriod, type OverviewRange } from '../lib/overview'

/** The signed-in user's own usage over a range, and the range it covers. */
export function useUserOverview(range: OverviewRange) {
  const userId = useAuthStore((state) => state.auth.user?.id)
  return useQuery({
    queryKey: ['dashboard', 'overview', userId, range],
    queryFn: async () => {
      const period = getOverviewPeriod(range)
      const response = requireServerSuccess(
        await getUserOverview({
          start_timestamp: period.start,
          end_timestamp: period.end,
        })
      )
      return { period, overview: response.data }
    },
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  })
}

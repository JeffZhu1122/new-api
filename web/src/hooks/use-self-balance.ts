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
import { useQuery } from '@tanstack/react-query'

import { getSelf } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'
import { useAuthStore } from '@/stores/auth-store'

export const SELF_BALANCE_QUERY_KEY = ['user', 'self', 'balance'] as const

/**
 * The signed-in user's remaining quota, reloaded as pages mount and at most
 * once a minute. Until the first reply it is the quota known from sign-in.
 */
export function useSelfBalance(): number {
  const user = useAuthStore((state) => state.auth.user)
  const { data } = useQuery({
    queryKey: [...SELF_BALANCE_QUERY_KEY, user?.id],
    queryFn: async () => {
      const response = requireServerSuccess(await getSelf())
      return Number(response.data?.quota ?? 0)
    },
    enabled: !!user,
    staleTime: 60 * 1000,
    meta: { errorToast: false },
  })
  return data ?? Number(user?.quota ?? 0)
}

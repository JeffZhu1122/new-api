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

import { useStatus } from '@/hooks/use-status'
import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

type ServerInfo = {
  version?: string
  start_time?: number
}

/**
 * Version and start time of the running server. The public status leaves them
 * out while it is hidden (`interface.status_api_hidden`); administrators then
 * get them from their own endpoint, and nobody else gets them.
 */
export function useServerInfo(): ServerInfo {
  const { status } = useStatus()
  const isAdmin = useAuthStore(
    (state) => (state.auth.user?.role ?? 0) >= ROLE.ADMIN
  )
  const missing = status !== null && status.version === undefined
  const query = useQuery({
    queryKey: ['server-info'],
    queryFn: async ({ signal }): Promise<ServerInfo> => {
      const response = await api.get<{ data?: ServerInfo }>(
        '/api/status/update_source',
        { signal, skipErrorHandler: true }
      )
      return response.data.data ?? {}
    },
    enabled: isAdmin && missing,
    staleTime: 5 * 60 * 1000,
    meta: { errorToast: false },
  })

  if (!missing) {
    return {
      version: status?.version,
      start_time: status?.start_time as number | undefined,
    }
  }
  return isAdmin ? (query.data ?? {}) : {}
}

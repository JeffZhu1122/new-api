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
import { useQueryClient } from '@tanstack/react-query'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { SELF_BALANCE_QUERY_KEY } from '@/hooks/use-self-balance'
import { getSelf } from '@/lib/api'

import { useTopupInfo } from '../hooks'
import { WalletContext } from '../hooks/use-wallet'
import type { UserWalletData } from '../types'

/** Loads the account and what it can pay with for the wallet inside it. */
export function WalletProvider(props: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<UserWalletData | null>(null)
  const { topupInfo, presetAmounts, loading: topupLoading } = useTopupInfo()

  // Fetch and refresh user data; the balance in the page header follows.
  const refreshUser = useCallback(async () => {
    try {
      const response = await getSelf()
      if (response.success && response.data) {
        const self = response.data as UserWalletData
        setUser(self)
        queryClient.setQueryData(
          [...SELF_BALANCE_QUERY_KEY, self.id],
          Number(self.quota ?? 0)
        )
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to fetch user data:', error)
    }
  }, [queryClient])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshUser()
  }, [refreshUser])

  const value = useMemo(
    () => ({ user, refreshUser, topupInfo, presetAmounts, topupLoading }),
    [user, refreshUser, topupInfo, presetAmounts, topupLoading]
  )

  return <WalletContext value={value}>{props.children}</WalletContext>
}

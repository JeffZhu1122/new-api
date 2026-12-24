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
import { createContext, useContext } from 'react'

import type { PresetAmount, TopupInfo, UserWalletData } from '../types'

type WalletContextValue = {
  /** Null until the account is loaded. */
  user: UserWalletData | null
  /** Reloads the balance after something was added to it or paid from it. */
  refreshUser: () => Promise<void>
  /** What can be paid with here; null until it is loaded. */
  topupInfo: TopupInfo | null
  presetAmounts: PresetAmount[]
  topupLoading: boolean
}

export const WalletContext = createContext<WalletContextValue | null>(null)

/** The account and payment settings the wallet layout loaded for its pages. */
export function useWallet(): WalletContextValue {
  const value = useContext(WalletContext)
  if (!value) {
    throw new Error('useWallet must be used inside WalletLayout')
  }
  return value
}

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
import { Outlet } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { SectionTabs } from '@/components/layout/components/section-tabs'
import { useWalletTabs } from '@/hooks/use-section-tabs'
import { SELF_BALANCE_QUERY_KEY } from '@/hooks/use-self-balance'
import { getSelf } from '@/lib/api'

import { useTopupInfo } from '../hooks'
import { WalletContext } from '../hooks/use-wallet'
import type { UserWalletData } from '../types'
import { WalletStatsCard } from './wallet-stats-card'

/**
 * Frame of the wallet pages: the tabs under the title and the balance, which
 * stay in place while the user moves between the pages.
 */
export function WalletLayout() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const tabs = useWalletTabs()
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

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Wallet')}</SectionPageLayout.Title>
      <SectionPageLayout.Tabs>
        <SectionTabs tabs={tabs} label={t('Wallet')} />
      </SectionPageLayout.Tabs>
      <SectionPageLayout.Content>
        <WalletContext value={value}>
          <div className='space-y-4 sm:space-y-5'>
            <WalletStatsCard user={user} />
            <Outlet />
          </div>
        </WalletContext>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

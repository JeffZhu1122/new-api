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
import { Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { SectionTabs } from '@/components/layout/components/section-tabs'
import { useWalletTabs } from '@/hooks/use-section-tabs'

import { useWallet } from '../hooks/use-wallet'
import { WalletStatsCard } from './compact/wallet-stats-card'
import { WalletProvider } from './wallet-provider'

/**
 * Frame of the wallet pages of the compact layout: the tabs under the title
 * and the balance, which stay in place while the user moves between the pages.
 */
export function WalletLayout() {
  const { t } = useTranslation()
  const tabs = useWalletTabs()

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Wallet')}</SectionPageLayout.Title>
      <SectionPageLayout.Tabs>
        <SectionTabs tabs={tabs} label={t('Wallet')} />
      </SectionPageLayout.Tabs>
      <SectionPageLayout.Content>
        <WalletProvider>
          <div className='space-y-4 sm:space-y-5'>
            <WalletBalance />
            <Outlet />
          </div>
        </WalletProvider>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

function WalletBalance() {
  const { user } = useWallet()
  return <WalletStatsCard user={user} />
}

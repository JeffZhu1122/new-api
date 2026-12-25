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
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import { cn } from '@/lib/utils'

import { BillingHistoryDialog } from './components/dialogs/billing-history-dialog'
import { SubscriptionPlansCard } from './components/subscription-plans-card'
import { WalletProvider } from './components/wallet-provider'
import { WalletRecharge } from './components/wallet-recharge'
import { WalletReferral } from './components/wallet-referral'
import { WalletStatsCard } from './components/wallet-stats-card'
import { useWallet } from './hooks/use-wallet'

/** Wallet of the classic layout: everything about the balance on one page. */
export function Wallet() {
  return (
    <WalletProvider>
      <WalletPage />
    </WalletProvider>
  )
}

function WalletPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // Payment providers send the user back with a request to show the history.
  const historyRequested = useSearch({ strict: false }).show_history === true
  const { user, refreshUser, topupInfo } = useWallet()
  const [billingOpen, setBillingOpen] = useState(false)
  const [showPlans, setShowPlans] = useState(true)

  const handleBillingOpenChange = (open: boolean) => {
    setBillingOpen(open)
    // Drop the request to show the history, so a reload does not reopen it.
    if (!open && historyRequested) {
      void navigate({ to: '/wallet', search: {}, replace: true })
    }
  }

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Title>{t('Wallet')}</SectionPageLayout.Title>
        <SectionPageLayout.Content>
          <div className='mx-auto flex w-full max-w-7xl flex-col gap-4 sm:gap-5'>
            <WalletStatsCard user={user} loading={!user} />

            <div
              className={cn(
                'grid gap-4',
                showPlans &&
                  'xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)] xl:items-start'
              )}
            >
              <div id='wallet-add-funds' className='min-w-0 scroll-mt-4'>
                <WalletRecharge onOpenBilling={() => setBillingOpen(true)} />
              </div>
              <SubscriptionPlansCard
                topupInfo={topupInfo}
                onAvailabilityChange={setShowPlans}
                userQuota={user?.quota}
                onPurchaseSuccess={refreshUser}
              />
            </div>

            <WalletReferral />
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>

      <BillingHistoryDialog
        open={billingOpen || historyRequested}
        onOpenChange={handleBillingOpenChange}
      />
    </>
  )
}

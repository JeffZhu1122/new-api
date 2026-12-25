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
import { createFileRoute } from '@tanstack/react-router'

import { CompactOnlyPage } from '@/components/layout'
import { SubscriptionPlansCard } from '@/features/wallet/components/subscription-plans-card'
import { useWallet } from '@/features/wallet/hooks/use-wallet'

export const Route = createFileRoute('/_authenticated/wallet/subscriptions')({
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <CompactOnlyPage classic={{ to: '/wallet' }}>
      <SubscriptionsPage />
    </CompactOnlyPage>
  )
}

function SubscriptionsPage() {
  const { user, refreshUser, topupInfo } = useWallet()

  return (
    <SubscriptionPlansCard
      topupInfo={topupInfo}
      userQuota={user?.quota}
      onPurchaseSuccess={refreshUser}
    />
  )
}

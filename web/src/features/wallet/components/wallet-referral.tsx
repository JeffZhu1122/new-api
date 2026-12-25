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
import { useState } from 'react'

import { usePageLayout } from '@/context/page-layout-provider'

import { useAffiliate } from '../hooks'
import { useWallet } from '../hooks/use-wallet'
import { AffiliateRewardsCard } from './affiliate-rewards-card'
import { AffiliateRewardsCard as CompactAffiliateRewardsCard } from './compact/affiliate-rewards-card'
import { TransferDialog } from './dialogs/transfer-dialog'

/** The referral link and the rewards it brought. */
export function WalletReferral() {
  const Card =
    usePageLayout() === 'compact'
      ? CompactAffiliateRewardsCard
      : AffiliateRewardsCard
  const { user, refreshUser, topupInfo } = useWallet()
  const { affiliateLink, loading, transferQuota, transferring } = useAffiliate()
  const [transferDialogOpen, setTransferDialogOpen] = useState(false)

  const handleTransfer = async (amount: number) => {
    const success = await transferQuota(amount)
    if (success) {
      await refreshUser()
    }
    return success
  }

  return (
    <>
      <Card
        user={user}
        affiliateLink={affiliateLink}
        onTransfer={() => setTransferDialogOpen(true)}
        complianceConfirmed={topupInfo?.payment_compliance_confirmed !== false}
        loading={loading}
      />
      <TransferDialog
        open={transferDialogOpen}
        onOpenChange={setTransferDialogOpen}
        onConfirm={handleTransfer}
        availableQuota={user?.aff_quota ?? 0}
        transferring={transferring}
      />
    </>
  )
}

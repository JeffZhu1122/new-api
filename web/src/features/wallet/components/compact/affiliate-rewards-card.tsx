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
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { TitledCard } from '@/components/ui/titled-card'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota } from '@/lib/format'

import type { UserWalletData } from '../../types'

interface AffiliateRewardsCardProps {
  user: UserWalletData | null
  affiliateLink: string
  onTransfer: () => void
  complianceConfirmed?: boolean
  loading?: boolean
}

export function AffiliateRewardsCard({
  user,
  affiliateLink,
  onTransfer,
  complianceConfirmed = true,
  loading,
}: AffiliateRewardsCardProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const figures = [
    [t('Pending'), formatQuota(user?.aff_quota ?? 0)],
    [t('Total Earned'), formatQuota(user?.aff_history_quota ?? 0)],
    [t('Invites'), formatNumber(user?.aff_count ?? 0, locale)],
  ]

  return (
    <TitledCard
      title={t('Referral Program')}
      description={t(
        'Earn rewards when users join through your referral link. Transfer accumulated rewards to your balance anytime.'
      )}
      action={
        (user?.aff_quota ?? 0) > 0 && (
          <Button
            size='sm'
            onClick={onTransfer}
            disabled={!complianceConfirmed}
          >
            {t('Transfer to Balance')}
          </Button>
        )
      }
      contentClassName='space-y-4 sm:space-y-5'
    >
      {loading ? (
        <Skeleton className='h-20 w-full' />
      ) : (
        <>
          <dl className='grid grid-cols-3 gap-3'>
            {figures.map(([label, value]) => (
              <div key={label} className='min-w-0'>
                <dt className='text-muted-foreground truncate text-xs'>
                  {label}
                </dt>
                <dd className='truncate text-sm font-semibold tabular-nums sm:text-2xl'>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className='flex items-center gap-2'>
            <Input
              value={affiliateLink}
              readOnly
              aria-label={t('Referral Program')}
              className='min-w-0 flex-1 font-mono text-xs'
            />
            <CopyButton
              value={affiliateLink}
              variant='outline'
              tooltip={t('Copy referral link')}
              aria-label={t('Copy referral link')}
            />
          </div>
        </>
      )}
      {!complianceConfirmed && (
        <p className='text-muted-foreground text-xs'>
          {t(
            'Referral reward transfer is disabled until the administrator confirms compliance terms.'
          )}
        </p>
      )}
    </TitledCard>
  )
}

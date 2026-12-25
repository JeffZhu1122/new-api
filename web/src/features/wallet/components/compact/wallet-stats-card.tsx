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

import { Figure } from '@/components/ui/figure'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota } from '@/lib/format'

import type { UserWalletData } from '../../types'

export function WalletStatsCard(props: { user: UserWalletData | null }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { user } = props

  return (
    <div className='brand-surface divide-hairline grid grid-cols-3 gap-x-4 rounded-2xl p-4 sm:p-5 lg:gap-0 lg:divide-x lg:px-0'>
      <Figure
        label={t('Current Balance')}
        value={user ? formatQuota(user.quota ?? 0) : undefined}
      />
      <Figure
        label={t('Total Usage')}
        value={user ? formatQuota(user.used_quota ?? 0) : undefined}
      />
      <Figure
        label={t('API Requests')}
        value={user ? formatNumber(user.request_count ?? 0, locale) : undefined}
      />
    </div>
  )
}

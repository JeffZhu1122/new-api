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

import { SettingSwitchRow } from '@/features/profile/components/setting-switch-row'
import type { UserProfile } from '@/features/profile/types'

type PrivacyCardProps = {
  profile: UserProfile
  onUpdate: () => void
}

export function PrivacyCard(props: PrivacyCardProps) {
  const { t } = useTranslation()
  return (
    <SettingSwitchRow
      id='security-record-ip'
      setting='record_ip_log'
      title={t('Record IP Address')}
      description={t('Log IP address for usage and error logs')}
      profile={props.profile}
      onUpdate={props.onUpdate}
    />
  )
}

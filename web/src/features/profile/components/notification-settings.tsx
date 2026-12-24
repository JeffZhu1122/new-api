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
import { AccountPanel } from '@/components/account-section'
import { useStatus } from '@/hooks/use-status'

import { useSettingsProfile } from '../hooks/use-settings-profile'
import { NotificationTab } from './tabs/notification-tab'

export function NotificationSettings() {
  const { status } = useStatus()
  const { profile, refreshProfile } = useSettingsProfile()
  return (
    <AccountPanel>
      <NotificationTab
        profile={profile}
        onUpdate={refreshProfile}
        // Older cached status payloads lack these fields; the site default is
        // on.
        quotaRemindEnabled={status?.quota_remind_enabled !== false}
        quotaRemindThreshold={status?.quota_remind_threshold ?? 0}
      />
    </AccountPanel>
  )
}

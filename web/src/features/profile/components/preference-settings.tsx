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
import { PanelLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AccountPanel, AccountSection } from '@/components/account-section'
import { useAuthStore } from '@/stores/auth-store'

import { useSettingsProfile } from '../hooks/use-settings-profile'
import { SidebarModulesCard } from './compact/sidebar-modules-card'
import { LanguagePreferencesCard } from './language-preferences-card'
import { SettingSwitchRow } from './setting-switch-row'

export function PreferenceSettings() {
  const { t } = useTranslation()
  const { profile, refreshProfile } = useSettingsProfile()
  const permissions = useAuthStore((state) => state.auth.user?.permissions)
  return (
    <>
      <AccountPanel>
        <LanguagePreferencesCard
          profile={profile}
          onProfileUpdate={refreshProfile}
        />
        <SettingSwitchRow
          id='accept-unset-price'
          setting='accept_unset_model_ratio_model'
          title={t('Accept Unpriced Models')}
          description={t('Allow using models without price configuration')}
          profile={profile}
          onUpdate={refreshProfile}
        />
      </AccountPanel>
      {permissions?.sidebar_settings !== false && (
        <AccountSection
          id='profile-sidebar'
          title={t('Sidebar')}
          icon={PanelLeft}
          description={t('Customize sidebar display content')}
        >
          <SidebarModulesCard />
        </AccountSection>
      )}
    </>
  )
}

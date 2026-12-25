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
import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AccountPanel, AccountSection } from '@/components/account-section'
import { AccountSettings } from '@/features/profile/components/account-settings'
import { useSettingsProfile } from '@/features/profile/hooks/use-settings-profile'
import { useIsSidebarModuleVisible } from '@/hooks/use-sidebar-config'

import { AccessTokensCard } from '../components/access-tokens-card'
import { AccountActionCard } from '../components/account-action-card'
import { LoginSessionsCard } from '../components/login-sessions-card'
import { PasskeyCard } from '../components/passkey-card'
import { PrivacyCard } from '../components/privacy-card'
import { TwoFACard } from '../components/two-fa-card'

export function Security() {
  const { t } = useTranslation()
  const { profile, refreshProfile, refreshProtection } = useSettingsProfile()
  // A site may hide the account page alone; its login methods stay in reach.
  const hasAccountPage = useIsSidebarModuleVisible('/profile')

  return (
    <>
      <AccountSection
        id='security-authentication'
        title={t('Login & Authentication')}
        icon={ShieldCheck}
      >
        <AccountActionCard
          action='password'
          username={profile.username}
          hasPassword={profile.has_password}
          onUpdate={refreshProfile}
        />
        <PasskeyCard loading={false} onUpdate={refreshProtection} />
        <TwoFACard loading={false} onUpdate={refreshProtection} />
      </AccountSection>
      <LoginSessionsCard />
      <AccessTokensCard />
      <AccountPanel>
        <PrivacyCard profile={profile} onUpdate={refreshProfile} />
      </AccountPanel>
      {!hasAccountPage && <AccountSettings />}
    </>
  )
}

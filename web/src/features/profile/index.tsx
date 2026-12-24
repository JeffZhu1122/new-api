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

import { AccountPanel, AccountSection } from '@/components/account-section'
import { SectionPageLayout, SectionTabs } from '@/components/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useSettingsTabs } from '@/hooks/use-section-tabs'
import { useStatus } from '@/hooks/use-status'
import { useAuthStore } from '@/stores/auth-store'

import { LanguagePreferencesCard } from './components/language-preferences-card'
import { ProfileHeader } from './components/profile-header'
import { SidebarModulesCard } from './components/sidebar-modules-card'
import { NotificationTab } from './components/tabs/notification-tab'
import { useProfile } from './hooks'

export function Profile() {
  const { t } = useTranslation()
  const tabs = useSettingsTabs()
  const { profile, loading, refreshProfile } = useProfile()
  const { status } = useStatus()
  const permissions = useAuthStore((s) => s.auth.user?.permissions)

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Settings')}</SectionPageLayout.Title>
      <SectionPageLayout.Tabs>
        <SectionTabs tabs={tabs} label={t('Settings')} />
      </SectionPageLayout.Tabs>
      <SectionPageLayout.Content>
        <div className='space-y-8'>
          <AccountSection id='profile-account' title={t('Account')}>
            <AccountPanel>
              <ProfileHeader profile={profile} loading={loading} />
              <LanguagePreferencesCard
                profile={profile}
                onProfileUpdate={refreshProfile}
              />
            </AccountPanel>
          </AccountSection>

          <AccountSection id='profile-notifications' title={t('Notifications')}>
            <AccountPanel className='p-4 sm:p-5'>
              {loading ? (
                <Skeleton className='h-64 w-full' />
              ) : (
                <NotificationTab
                  profile={profile}
                  onUpdate={refreshProfile}
                  // Older cached status payloads lack these fields; the site
                  // default is on.
                  quotaRemindEnabled={status?.quota_remind_enabled !== false}
                  quotaRemindThreshold={status?.quota_remind_threshold ?? 0}
                />
              )}
            </AccountPanel>
          </AccountSection>

          {permissions?.sidebar_settings !== false && (
            <AccountSection
              id='profile-sidebar'
              title={t('Sidebar')}
              description={t('Customize sidebar display content')}
            >
              <AccountPanel>
                <SidebarModulesCard />
              </AccountPanel>
            </AccountSection>
          )}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

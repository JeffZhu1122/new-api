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
import { Link, Outlet } from '@tanstack/react-router'
import { ClipboardList } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { SectionTabs } from '@/components/layout/components/section-tabs'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AUDIT_URL, useSettingsTabs } from '@/hooks/use-section-tabs'

import { useProfile } from '../hooks'
import { useAccountProtection } from '../hooks/use-account-protection'
import { SettingsProfileContext } from '../hooks/use-settings-profile'
import { AccountCard } from './account-card'

/**
 * Frame of the settings pages: who is signed in on top, the tabs below, then
 * the page. It stays in place while the user moves between the tabs.
 */
export function SettingsLayout() {
  const { t } = useTranslation()
  const { profile, loading, fetchProfile, refreshProfile, updateProfile } =
    useProfile()
  const tabs = useSettingsTabs()
  const showsSecurity = tabs.some((tab) => tab.url === '/security')
  const { protection, refresh: refreshProtection } = useAccountProtection(
    profile,
    showsSecurity
  )
  const value = useMemo(
    () => profile && { profile, refreshProfile, refreshProtection },
    [profile, refreshProfile, refreshProtection]
  )

  let content: ReactNode
  if (loading) {
    content = (
      <div role='status' aria-label={t('Loading...')} className='space-y-4'>
        <Skeleton className='h-52 w-full rounded-2xl' />
        <Skeleton className='h-11 w-80 max-w-full rounded-xl' />
        <Skeleton className='h-64 w-full rounded-2xl' />
      </div>
    )
  } else if (!value) {
    content = (
      <ErrorState
        className='brand-surface min-h-60 rounded-2xl'
        title={t('Failed to load profile')}
        onRetry={() => void fetchProfile()}
      />
    )
  } else {
    content = (
      <SettingsProfileContext value={value}>
        <AccountCard
          profile={value.profile}
          protection={protection}
          showsSecurity={showsSecurity}
          onSave={updateProfile}
        />
        <SectionTabs
          variant='segment'
          label={t('Settings')}
          tabs={tabs
            .filter((tab) => tab.url !== AUDIT_URL)
            .map((tab) => ({
              ...tab,
              attention: tab.url === '/security' && protection?.needsAttention,
            }))}
        />
        <Outlet />
      </SettingsProfileContext>
    )
  }

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Settings')}</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        {tabs.some((tab) => tab.url === AUDIT_URL) && (
          <Button
            variant='outline'
            size='sm'
            nativeButton={false}
            render={<Link to={AUDIT_URL} />}
          >
            <ClipboardList data-icon='inline-start' />
            {t('Audit Logs')}
          </Button>
        )}
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        <div className='mx-auto flex w-full max-w-7xl flex-col gap-4'>
          {content}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

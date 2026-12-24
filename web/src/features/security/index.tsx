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
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { AccountPanel, AccountSection } from '@/components/account-section'
import { SectionPageLayout } from '@/components/layout/components/section-page-layout'
import { SectionTabs } from '@/components/layout/components/section-tabs'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useProfile } from '@/features/profile/hooks/use-profile'
import { useSettingsTabs } from '@/hooks/use-section-tabs'

import { AccessTokensCard } from './components/access-tokens-card'
import { AccountActionCard } from './components/account-action-card'
import { AccountBindings } from './components/account-bindings'
import { LoginSessionsCard } from './components/login-sessions-card'
import { PasskeyCard } from './components/passkey-card'
import { PrivacyCard } from './components/privacy-card'
import { TwoFACard } from './components/two-fa-card'

export function Security() {
  const { t } = useTranslation()
  const { profile, loading, refreshProfile, fetchProfile } = useProfile()
  const tabs = useSettingsTabs()

  let content: ReactNode
  if (loading) {
    content = (
      <div role='status' aria-label={t('Loading...')} className='space-y-4'>
        <Skeleton className='h-28 w-full' />
        <Skeleton className='h-52 w-full' />
        <Skeleton className='h-52 w-full' />
      </div>
    )
  } else if (!profile) {
    content = (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t('Failed to load profile')}</EmptyTitle>
          <EmptyDescription>
            {t('Refresh the list and try again.')}
          </EmptyDescription>
        </EmptyHeader>
        <Button
          type='button'
          variant='outline'
          onClick={() => void fetchProfile()}
        >
          {t('Retry')}
        </Button>
      </Empty>
    )
  } else {
    content = (
      <div className='space-y-8'>
        <AccountSection
          id='security-authentication'
          title={t('Login & Authentication')}
        >
          <AccountPanel>
            <AccountActionCard
              action='password'
              username={profile.username}
              hasPassword={profile.has_password}
              onUpdate={refreshProfile}
            />
            <PasskeyCard loading={loading} />
            <TwoFACard loading={loading} />
          </AccountPanel>
        </AccountSection>
        <AccountSection id='security-bindings' title={t('Account Bindings')}>
          <AccountPanel>
            <AccountBindings profile={profile} onUpdate={refreshProfile} />
          </AccountPanel>
        </AccountSection>
        <LoginSessionsCard />
        <AccessTokensCard />
        <AccountSection id='security-privacy' title={t('Privacy')}>
          <AccountPanel>
            <PrivacyCard profile={profile} onUpdate={refreshProfile} />
          </AccountPanel>
        </AccountSection>
        <AccountSection id='security-account' title={t('Account Actions')}>
          <AccountPanel>
            <AccountActionCard action='delete' username={profile.username} />
          </AccountPanel>
        </AccountSection>
      </div>
    )
  }

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Settings')}</SectionPageLayout.Title>
      <SectionPageLayout.Tabs>
        <SectionTabs tabs={tabs} label={t('Settings')} />
      </SectionPageLayout.Tabs>
      <SectionPageLayout.Content>{content}</SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

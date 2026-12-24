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
import {
  Bell,
  CircleUserRound,
  ClipboardList,
  Settings2,
  ShieldCheck,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { SectionTab } from '@/components/layout/components/section-tabs'
import type { NavGroup } from '@/components/layout/types'
import { useStatus } from '@/hooks/use-status'
import { canReadAllAudit } from '@/lib/admin-permissions'
import { parseHeaderNavModulesFromStatus } from '@/lib/nav-modules'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { useSidebarConfig } from './use-sidebar-config'

/** Tabs whose page the sidebar module settings leave visible. */
function useVisibleTabs(tabs: SectionTab[]): SectionTab[] {
  const groups = useMemo<NavGroup[]>(() => [{ title: '', items: tabs }], [tabs])
  return (useSidebarConfig(groups)[0]?.items ?? []) as SectionTab[]
}

/** The user's own audit records: a settings page with a layout of its own. */
export const AUDIT_URL = '/usage-logs/audit'

/** Pages behind the sidebar's Settings entry. */
export function useSettingsTabs(): SectionTab[] {
  const { t } = useTranslation()
  const readsAllAudit = useAuthStore((state) =>
    canReadAllAudit(state.auth.user)
  )
  const tabs = useMemo(() => {
    const items: SectionTab[] = [
      { title: t('Account'), url: '/profile', icon: CircleUserRound },
      { title: t('Security & Access'), url: '/security', icon: ShieldCheck },
      { title: t('Notifications'), url: '/profile/notifications', icon: Bell },
      {
        title: t('Preferences'),
        url: '/profile/preferences',
        icon: Settings2,
      },
    ]
    if (!readsAllAudit) {
      items.push({
        title: t('Audit Logs'),
        url: AUDIT_URL,
        icon: ClipboardList,
      })
    }
    return items
  }, [readsAllAudit, t])
  return useVisibleTabs(tabs)
}

/** Pages behind the sidebar's Usage Analytics entry. */
export function useUsageTabs(): SectionTab[] {
  const { t } = useTranslation()
  const isAdmin = useAuthStore(
    (state) => (state.auth.user?.role ?? 0) >= ROLE.ADMIN
  )
  return useMemo(() => {
    const items: SectionTab[] = [
      { title: t('Models'), url: '/dashboard/models' },
      { title: t('Flow'), url: '/dashboard/flow' },
    ]
    if (isAdmin) items.push({ title: t('Users'), url: '/dashboard/users' })
    return items
  }, [isAdmin, t])
}

/** Pages behind the sidebar's Request Logs entry. */
export function useRequestLogTabs(): SectionTab[] {
  const { t } = useTranslation()
  const tabs = useMemo<SectionTab[]>(
    () => [
      { title: t('Usage Logs'), url: '/usage-logs/common' },
      { title: t('Task Logs'), url: '/usage-logs/task' },
      { title: t('Drawing Logs'), url: '/usage-logs/drawing' },
    ],
    [t]
  )
  return useVisibleTabs(tabs)
}

/** Pages behind the sidebar's Wallet entry. */
export function useWalletTabs(): SectionTab[] {
  const { t } = useTranslation()
  const { status } = useStatus()
  const checkinEnabled = status?.checkin_enabled === true
  return useMemo(() => {
    const items: SectionTab[] = [
      { title: t('Recharge'), url: '/wallet' },
      { title: t('Subscriptions'), url: '/wallet/subscriptions' },
      { title: t('Billing History'), url: '/wallet/billing' },
    ]
    if (checkinEnabled) {
      items.push({ title: t('Daily Check-in'), url: '/wallet/check-in' })
    }
    items.push({ title: t('Referral Program'), url: '/wallet/referral' })
    return items
  }, [checkinEnabled, t])
}

/** Pages behind the sidebar's Model Square entry. */
export function useModelTabs(): SectionTab[] {
  const { t } = useTranslation()
  const { status } = useStatus()
  const { pricing, rankings } = parseHeaderNavModulesFromStatus(status)
  const tabs: SectionTab[] = []
  if (pricing.enabled) tabs.push({ title: t('Model Square'), url: '/pricing' })
  if (rankings.enabled) tabs.push({ title: t('Rankings'), url: '/rankings' })
  return tabs
}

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
  Activity,
  BarChart3,
  Box,
  ClipboardList,
  CreditCard,
  FileText,
  FlaskConical,
  Images,
  Key,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  MessageSquare,
  PlugZap,
  Radio,
  ServerCog,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Trophy,
  User,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type {
  NavGroup,
  NavItem,
  SidebarBadges,
  SidebarData,
} from '@/components/layout/types'
import { usePageLayout } from '@/context/page-layout-provider'
import { useStatus } from '@/hooks/use-status'
import { canReadAllAudit, canReadRedemptions } from '@/lib/admin-permissions'
import { parseHeaderNavModulesFromStatus } from '@/lib/nav-modules'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

/** Entries both layouts have; only their grouping differs. */
function useSharedItems() {
  const { t } = useTranslation()
  const { status } = useStatus()
  return {
    overviewItem: {
      title: t('Overview'),
      url: '/dashboard/overview',
      icon: Activity,
    },
    playgroundItem: {
      title: t('Playground'),
      url: '/playground',
      icon: FlaskConical,
    },
    chatItem: {
      title: t('Chat'),
      icon: MessageSquare,
      type: 'chat-presets',
    },
    keysItem: { title: t('API Keys'), url: '/keys', icon: Key },
    auditItem: {
      title: t('Audit Logs'),
      url: '/usage-logs/audit',
      icon: ClipboardList,
    },
    // The asset library page only exists while the library is enabled.
    assetLibraryItems: status?.asset_library_enabled
      ? [{ title: t('Asset Library'), url: '/asset-library', icon: Images }]
      : [],
  } satisfies Record<string, NavItem | NavItem[]>
}

/** User groups of the classic layout: every page has an entry of its own. */
function useClassicGroups(): NavGroup[] {
  const { t } = useTranslation()
  const {
    overviewItem,
    playgroundItem,
    chatItem,
    keysItem,
    auditItem,
    assetLibraryItems,
  } = useSharedItems()

  return [
    {
      id: 'chat',
      title: t('Chat'),
      items: [playgroundItem, chatItem],
    },
    {
      id: 'general',
      title: t('General'),
      items: [
        overviewItem,
        {
          title: t('Dashboard'),
          url: '/dashboard/models',
          activeUrls: ['/dashboard/flow', '/dashboard/users'],
          icon: LayoutDashboard,
        },
        keysItem,
        {
          title: t('Usage Logs'),
          url: '/usage-logs/common',
          icon: FileText,
        },
        auditItem,
        {
          title: t('Task Logs'),
          url: '/usage-logs/task',
          activeUrls: ['/usage-logs/drawing'],
          configUrls: ['/usage-logs/drawing', '/usage-logs/task'],
          icon: ListTodo,
        },
        ...assetLibraryItems,
      ],
    },
    {
      id: 'personal',
      title: t('Personal'),
      items: [
        { title: t('Wallet'), url: '/wallet', icon: Wallet },
        { title: t('Profile'), url: '/profile', icon: User },
        {
          title: t('Security & Access'),
          url: '/security',
          icon: ShieldCheck,
        },
      ],
    },
  ]
}

/**
 * User groups of the compact layout. An entry that stands for several pages
 * lists them in `configUrls`; the tabs on those pages are defined in
 * `use-section-tabs.ts`.
 */
function useCompactGroups(readsAllAudit: boolean): NavGroup[] {
  const { t } = useTranslation()
  const { status } = useStatus()
  const {
    overviewItem,
    playgroundItem,
    chatItem,
    keysItem,
    assetLibraryItems,
  } = useSharedItems()
  const { pricing, rankings } = parseHeaderNavModulesFromStatus(status)
  const modelItems: NavItem[] = []
  if (pricing.enabled) {
    modelItems.push({
      title: t('Model Square'),
      url: '/pricing',
      activeUrls: ['/pricing', '/rankings'],
      icon: LayoutGrid,
    })
  } else if (rankings.enabled) {
    modelItems.push({ title: t('Rankings'), url: '/rankings', icon: Trophy })
  }
  // Audit records of the whole site belong to the admin's own entry; everyone
  // else finds their records under Settings.
  const settingsUrls = readsAllAudit
    ? ['/profile', '/security']
    : ['/profile', '/security', '/usage-logs/audit']

  return [
    {
      id: 'home',
      title: '',
      items: [overviewItem, playgroundItem, chatItem, ...modelItems],
    },
    {
      id: 'develop',
      title: t('Development'),
      items: [
        keysItem,
        {
          title: t('Usage Analytics'),
          url: '/dashboard/models',
          activeUrls: ['/dashboard/flow', '/dashboard/users'],
          icon: BarChart3,
        },
        {
          title: t('Request Logs'),
          url: '/usage-logs/common',
          activeUrls: ['/usage-logs/task', '/usage-logs/drawing'],
          configUrls: [
            '/usage-logs/common',
            '/usage-logs/task',
            '/usage-logs/drawing',
          ],
          icon: FileText,
        },
        ...assetLibraryItems,
      ],
    },
    {
      id: 'account',
      title: t('Account'),
      items: [
        {
          title: t('Wallet'),
          url: '/wallet',
          activeUrls: ['/wallet'],
          icon: Wallet,
        },
        {
          title: t('Settings'),
          url: '/profile',
          activeUrls: settingsUrls,
          configUrls: settingsUrls,
          icon: SlidersHorizontal,
        },
      ],
    },
  ]
}

/**
 * Root navigation groups for the application sidebar.
 *
 * These are shown when the URL does not match any nested sidebar view
 * registered in `layout/lib/sidebar-view-registry.ts`. The page layout decides
 * how the user pages are grouped; the admin group is the same in both, except
 * that the compact one keeps the site's audit records there.
 */
export function useSidebarData(badges: SidebarBadges = {}): SidebarData {
  const { t } = useTranslation()
  const compact = usePageLayout() === 'compact'
  const readsAllAudit = useAuthStore((state) =>
    canReadAllAudit(state.auth.user)
  )
  const readsRedemptions = useAuthStore((state) =>
    canReadRedemptions(state.auth.user)
  )
  const classicGroups = useClassicGroups()
  const compactGroups = useCompactGroups(readsAllAudit)
  const { auditItem } = useSharedItems()

  return {
    navGroups: [
      ...(compact ? compactGroups : classicGroups),
      {
        id: 'admin',
        title: t('Admin'),
        items: [
          {
            title: t('Channels'),
            url: '/channels',
            icon: Radio,
          },
          {
            title: t('Models'),
            url: '/models/metadata',
            icon: Box,
          },
          {
            title: t('Users'),
            url: '/users',
            icon: Users,
          },
          ...(readsRedemptions
            ? [
                {
                  title: t('Redemption Codes'),
                  url: '/redemption-codes',
                  icon: Ticket,
                },
              ]
            : []),
          {
            title: t('Subscriptions'),
            url: '/subscriptions',
            icon: CreditCard,
          },
          ...(compact && readsAllAudit ? [auditItem] : []),
          {
            title: t('System Info'),
            url: '/system-info',
            icon: ServerCog,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Plugins'),
            url: '/task-plugins',
            icon: PlugZap,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Request processing'),
            url: '/request-processing',
            icon: Workflow,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('System Settings'),
            url: '/system-settings/site',
            activeUrls: ['/system-settings'],
            icon: Settings,
            requiredRole: ROLE.SUPER_ADMIN,
            // Model pricing lives in System Settings.
            badge: badges.modelPricing,
          },
        ],
      },
    ],
  }
}

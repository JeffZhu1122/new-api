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
  LayoutGrid,
  MessageSquare,
  PlugZap,
  Radio,
  ServerCog,
  Settings,
  SlidersHorizontal,
  Ticket,
  Trophy,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type {
  NavItem,
  SidebarBadges,
  SidebarData,
} from '@/components/layout/types'
import { useStatus } from '@/hooks/use-status'
import { canReadAllAudit } from '@/lib/admin-permissions'
import { parseHeaderNavModulesFromStatus } from '@/lib/nav-modules'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Root navigation groups for the application sidebar.
 *
 * These are shown when the URL does not match any nested sidebar view
 * registered in `layout/lib/sidebar-view-registry.ts`. An entry that stands
 * for several pages lists them in `configUrls`; the tabs on those pages are
 * defined in `use-section-tabs.ts`.
 */
export function useSidebarData(badges: SidebarBadges = {}): SidebarData {
  const { t } = useTranslation()
  const { status } = useStatus()
  const readsAllAudit = useAuthStore((state) =>
    canReadAllAudit(state.auth.user)
  )
  const { pricing, rankings } = parseHeaderNavModulesFromStatus(status)
  // The asset library page only exists while the library is enabled.
  const assetLibraryItems = status?.asset_library_enabled
    ? [{ title: t('Asset Library'), url: '/asset-library', icon: Images }]
    : []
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
  const auditItem: NavItem = {
    title: t('Audit Logs'),
    url: '/usage-logs/audit',
    icon: ClipboardList,
  }
  // Audit records of the whole site belong to the admin's own entry; everyone
  // else finds their records under Settings.
  const settingsUrls = readsAllAudit
    ? ['/profile', '/security']
    : ['/profile', '/security', '/usage-logs/audit']

  return {
    navGroups: [
      {
        id: 'home',
        title: '',
        items: [
          {
            title: t('Overview'),
            url: '/dashboard/overview',
            icon: Activity,
          },
          {
            title: t('Playground'),
            url: '/playground',
            icon: FlaskConical,
          },
          {
            title: t('Chat'),
            icon: MessageSquare,
            type: 'chat-presets',
          },
          ...modelItems,
        ],
      },
      {
        id: 'develop',
        title: t('Development'),
        items: [
          {
            title: t('API Keys'),
            url: '/keys',
            icon: Key,
          },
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
          {
            title: t('Redemption Codes'),
            url: '/redemption-codes',
            icon: Ticket,
          },
          {
            title: t('Subscriptions'),
            url: '/subscriptions',
            icon: CreditCard,
          },
          ...(readsAllAudit ? [auditItem] : []),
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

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
import { Link } from '@tanstack/react-router'
import { Wallet } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfigDrawer } from '@/components/config-drawer'
import { NotificationPopover } from '@/components/notification-popover'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { Button } from '@/components/ui/button'
import { useNotifications } from '@/hooks/use-notifications'
import { useSelfBalance } from '@/hooks/use-self-balance'
import { useIsSidebarModuleVisible } from '@/hooks/use-sidebar-config'
import { formatQuota } from '@/lib/format'

import { Header } from '../header'

/** Balance shortcut to the wallet, absent when the wallet page is hidden. */
function BalanceLink() {
  const { t } = useTranslation()
  const balance = useSelfBalance()
  const visible = useIsSidebarModuleVisible('/wallet')
  if (!visible) return null

  const amount = formatQuota(balance)
  return (
    <Button
      variant='ghost'
      size='sm'
      className='gap-1.5 px-2 tabular-nums'
      aria-label={`${t('Balance')} ${amount}`}
      render={<Link to='/wallet' />}
    >
      <Wallet className='text-muted-foreground size-4' aria-hidden='true' />
      {amount}
    </Button>
  )
}

/**
 * Bar above the console content: search on the left; balance, notifications
 * and the account menu on the right. Language and appearance live in the
 * account menu.
 */
export function AppHeader() {
  const notifications = useNotifications()
  const [appearanceOpen, setAppearanceOpen] = useState(false)

  return (
    <Header className='border-hairline border-b'>
      <Search className='w-8 flex-none [&>span]:hidden sm:[&>span]:inline' />
      <div className='ms-auto flex shrink-0 items-center gap-1 sm:gap-1.5'>
        <BalanceLink />
        <NotificationPopover
          open={notifications.popoverOpen}
          onOpenChange={notifications.setPopoverOpen}
          unreadCount={notifications.unreadCount}
          activeTab={notifications.activeTab}
          onTabChange={notifications.setActiveTab}
          notice={notifications.notice}
          announcements={notifications.announcements}
          loading={notifications.loading}
        />
        <ProfileDropdown onOpenAppearance={() => setAppearanceOpen(true)} />
      </div>
      <ConfigDrawer open={appearanceOpen} onOpenChange={setAppearanceOpen} />
    </Header>
  )
}

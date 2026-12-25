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
import { useTranslation } from 'react-i18next'

import { SystemUpdateAction } from '@/features/system-update/system-update-action'
import { useStatus } from '@/hooks/use-status'
import { useSystemConfig } from '@/hooks/use-system-config'
import { getHomePageLink } from '@/lib/home-page-link'
import { cn } from '@/lib/utils'

/**
 * Site logo and name at the top of the sidebar, with the version action for
 * admins. The icon rail keeps only the logo.
 *
 * Clicking goes where the site address goes: the home page (/), the home page
 * link, or the sign-in page when the home page is off with no link
 * (`interface.home_page_disabled`, `interface.home_page_link`). The sign-in
 * page sends a signed-in user on to the console.
 */
export function SystemBrand() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const { logo } = useSystemConfig()
  const name = status?.system_name || 'New API'

  const className = cn(
    'text-sidebar-foreground flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-sm font-semibold transition-colors outline-none select-none',
    'hover:bg-muted focus-visible:ring-ring/40 focus-visible:ring-2'
  )
  const brand = (
    <>
      <img
        src={logo}
        alt={t('Logo')}
        className='size-5 shrink-0 rounded-md object-cover'
      />
      <span className='truncate group-data-[collapsible=icon]:hidden'>
        {name}
      </span>
    </>
  )

  const homePageLink = getHomePageLink(status)
  return (
    <div className='@container/system-brand flex w-full min-w-0 items-center gap-1'>
      {homePageLink ? (
        <a
          href={homePageLink}
          aria-label={t('Go to home')}
          title={name}
          className={className}
        >
          {brand}
        </a>
      ) : (
        <Link
          to={status?.home_page_disabled === true ? '/sign-in' : '/'}
          aria-label={t('Go to home')}
          title={name}
          className={className}
        >
          {brand}
        </Link>
      )}
      <div className='shrink-0 group-data-[collapsible=icon]:hidden'>
        <SystemUpdateAction presentation='version' />
      </div>
    </div>
  )
}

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
import { BookOpen, Info } from 'lucide-react'

import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useTopNavLinks } from '@/hooks/use-top-nav-links'

/**
 * Documentation and About links at the bottom of the sidebar, shown while the
 * header navigation settings keep them on.
 */
export function SidebarSiteLinks() {
  const { setOpenMobile } = useSidebar()
  const links = useTopNavLinks().filter(
    (link) => link.id === 'docs' || link.id === 'about'
  )
  if (links.length === 0) return null

  return (
    <SidebarFooter className='border-sidebar-border border-t px-2 py-2'>
      <SidebarMenu>
        {links.map((link) => {
          const Icon = link.id === 'docs' ? BookOpen : Info
          return (
            <SidebarMenuItem key={link.id}>
              <SidebarMenuButton
                tooltip={link.title}
                className='text-muted-foreground hover:text-sidebar-foreground'
                onClick={() => setOpenMobile(false)}
                render={
                  link.external ? (
                    <a
                      href={link.href}
                      target='_blank'
                      rel='noopener noreferrer'
                      aria-label={link.title}
                    />
                  ) : (
                    <Link to={link.href} />
                  )
                }
              >
                <Icon className='shrink-0' aria-hidden='true' />
                <span className='truncate'>{link.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarFooter>
  )
}

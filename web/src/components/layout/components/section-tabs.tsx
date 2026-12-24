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
import { Link, useLocation } from '@tanstack/react-router'

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { normalizeHref } from '../lib/url-utils'

export type SectionTab = {
  title: string
  url: string
}

type SectionTabsProps = {
  tabs: SectionTab[]
  label: string
}

/**
 * Switches between the pages that share one sidebar entry. Each tab is a
 * link, so a page keeps its own address. A single page shows no tabs.
 */
export function SectionTabs(props: SectionTabsProps) {
  const pathname = useLocation({ select: (location) => location.pathname })
  if (props.tabs.length < 2) return null
  const current = normalizeHref(pathname)
  // A page below a tab's address, such as a model's details, belongs to it.
  const active = props.tabs.find(
    (tab) => current === tab.url || current.startsWith(`${tab.url}/`)
  )

  return (
    <Tabs value={active?.url ?? ''}>
      <TabsList
        variant='line'
        aria-label={props.label}
        className='no-scrollbar max-w-full justify-start gap-4 overflow-x-auto p-0 group-data-horizontal/tabs:h-9'
      >
        {props.tabs.map((tab) => (
          <TabsTrigger
            key={tab.url}
            value={tab.url}
            nativeButton={false}
            className='h-full flex-none px-0.5 group-data-horizontal/tabs:after:bottom-0'
            render={<Link to={tab.url} />}
          >
            {tab.title}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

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
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

import { normalizeHref } from '../lib/url-utils'

export type SectionTab = {
  title: string
  url: string
  icon?: LucideIcon
  /** Marks a page with something left to do on it. */
  attention?: boolean
}

type SectionTabsProps = {
  tabs: SectionTab[]
  label: string
  /** Lines sit under a page title; segments sit on their own in a page. */
  variant?: 'line' | 'segment'
}

/**
 * Switches between the pages that share one sidebar entry. Each tab is a
 * link, so a page keeps its own address. A single page shows no tabs.
 */
export function SectionTabs(props: SectionTabsProps) {
  const { t } = useTranslation()
  const pathname = useLocation({ select: (location) => location.pathname })
  if (props.tabs.length < 2) return null
  const current = normalizeHref(pathname)
  // A page below a tab's address, such as a model's details, belongs to it,
  // unless it has a tab of its own.
  const active =
    props.tabs.find((tab) => current === tab.url) ??
    props.tabs.find((tab) => current.startsWith(`${tab.url}/`))
  const segment = props.variant === 'segment'

  return (
    <Tabs value={active?.url ?? ''}>
      <TabsList
        variant={segment ? 'default' : 'line'}
        aria-label={props.label}
        className={cn(
          'no-scrollbar max-w-full justify-start overflow-x-auto',
          segment
            ? 'gap-1 rounded-xl p-1 group-data-horizontal/tabs:h-11'
            : 'gap-4 p-0 group-data-horizontal/tabs:h-9'
        )}
      >
        {props.tabs.map((tab) => (
          <TabsTrigger
            key={tab.url}
            value={tab.url}
            nativeButton={false}
            className={cn(
              'h-full flex-none',
              segment
                ? 'gap-2 rounded-lg px-3 sm:px-4'
                : 'px-0.5 group-data-horizontal/tabs:after:bottom-0'
            )}
            render={<Link to={tab.url} />}
          >
            {segment && tab.icon && (
              <tab.icon className='max-sm:hidden' aria-hidden='true' />
            )}
            {tab.title}
            {tab.attention && (
              <span className='bg-warning size-1.5 rounded-full'>
                <span className='sr-only'>{t('Needs attention')}</span>
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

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
import { lazyRouteComponent } from '@tanstack/react-router'
import { Suspense, type ReactNode } from 'react'

import { usePageLayout } from '@/context/page-layout-provider'
import { resolvePageLayout, type PageLayout } from '@/lib/page-layout'
import { readCachedStatus } from '@/lib/status-query'

type PageImport = () => Promise<{ default: () => ReactNode }>

/**
 * Route component that shows a different page in each layout and downloads
 * only the one in use. Give the route `codeSplitGroupings: []`: the router
 * plugin would otherwise wrap the component in a chunk of its own and hide the
 * `preload` that has the page ready before the router shows it. Such a route
 * loads with the app, so import this file itself, not the layout index, which
 * would bring the whole console along.
 */
export function pageByLayout(pages: Record<PageLayout, PageImport>) {
  const components = {
    classic: lazyRouteComponent(pages.classic),
    compact: lazyRouteComponent(pages.compact),
  }
  function PageByLayout() {
    const Page = components[usePageLayout()]
    // Only suspends when the site switches its layout while the page is open.
    return (
      <Suspense>
        <Page />
      </Suspense>
    )
  }
  // Runs outside React; the root route keeps the cached status current.
  PageByLayout.preload = async () => {
    await components[
      resolvePageLayout(readCachedStatus()?.page_layout)
    ].preload?.()
  }
  return PageByLayout
}

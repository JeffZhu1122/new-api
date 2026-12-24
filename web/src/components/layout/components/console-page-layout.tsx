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

import { BrandBackdrop } from '@/components/brand'
import { PageTransition } from '@/components/page-transition'
import { useAuthStore } from '@/stores/auth-store'

import { AuthenticatedLayout } from './authenticated-layout'
import { PublicLayout } from './public-layout'
import { SectionPageLayout } from './section-page-layout'
import { SectionTabs, type SectionTab } from './section-tabs'

type ConsolePageLayoutProps = {
  title: string
  /** Shown to visitors under the heading. */
  description?: ReactNode
  /** Pages sharing the sidebar entry; visitors reach them from the header. */
  tabs?: SectionTab[]
  /** For a page whose content already has its own heading. */
  hideVisitorHeading?: boolean
  children: ReactNode
}

/**
 * Frame of a public page that signed-in users open inside the console: the
 * console's sidebar, header and page title for them, the site header and a
 * page heading for visitors.
 */
export function ConsolePageLayout(props: ConsolePageLayoutProps) {
  const signedIn = useAuthStore((state) => !!state.auth.user)

  if (signedIn) {
    return (
      <AuthenticatedLayout>
        <SectionPageLayout>
          <SectionPageLayout.Title>{props.title}</SectionPageLayout.Title>
          <SectionPageLayout.Tabs>
            <SectionTabs tabs={props.tabs ?? []} label={props.title} />
          </SectionPageLayout.Tabs>
          <SectionPageLayout.Content>
            {props.children}
          </SectionPageLayout.Content>
        </SectionPageLayout>
      </AuthenticatedLayout>
    )
  }

  return (
    <PublicLayout showMainContainer={false}>
      <div className='relative isolate'>
        <BrandBackdrop
          variant='pricing'
          rings='static'
          className='bottom-auto h-[420px]'
        />
        <PageTransition className='relative mx-auto w-full max-w-7xl px-4 pt-24 pb-12 sm:pt-28 md:px-6'>
          <main>
            {!props.hideVisitorHeading && (
              <header className='mb-6 space-y-2'>
                <h1 className='brand-display text-[clamp(1.75rem,4vw,2.5rem)]'>
                  {props.title}
                </h1>
                {props.description && (
                  <p className='text-muted-foreground max-w-2xl text-sm text-balance'>
                    {props.description}
                  </p>
                )}
              </header>
            )}
            {props.children}
          </main>
        </PageTransition>
      </div>
    </PublicLayout>
  )
}

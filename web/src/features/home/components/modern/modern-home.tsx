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
import { useTranslation } from 'react-i18next'

import { Footer } from '@/components/layout/components/footer'
import { ModernAurora } from '@/components/modern-aurora'

import { Capabilities } from './capabilities'
import { ModelFamilies } from './model-families'
import { ModernFaq } from './modern-faq'
import { ModernHero } from './modern-hero'
import { Eyebrow, ModernActions } from './modern-ui'
import { QuickStart } from './quick-start'

type ModernHomeProps = {
  isAuthenticated: boolean
}

/**
 * The "modern" built-in home page: warm grey glass panels over drifting
 * accent light, black ink, colour accents. Render it inside an element
 * carrying MODERN_THEME_CLASS.
 */
export function ModernHome(props: ModernHomeProps) {
  const { t } = useTranslation()

  return (
    <div className='min-h-screen'>
      <ModernHero isAuthenticated={props.isAuthenticated} />
      <ModelFamilies />
      <Capabilities />
      <QuickStart />
      <ModernFaq />

      <section className='relative isolate px-4 pb-20 md:px-6 md:pb-28'>
        <ModernAurora variant='band' />
        <div className='modern-reveal brand-glass brand-hairline mx-auto flex max-w-7xl flex-col gap-8 overflow-hidden rounded-2xl px-6 py-12 md:flex-row md:items-end md:justify-between md:px-12 md:py-16'>
          <div
            aria-hidden='true'
            className='modern-prism absolute inset-x-10 top-0'
          />
          <div className='max-w-xl'>
            <Eyebrow accent={3}>{t('Get started')}</Eyebrow>
            <h2 className='mt-4 text-3xl font-semibold tracking-[-0.02em] text-pretty text-(--home-ink) md:text-4xl'>
              {t('Start with one key')}
            </h2>
            <p className='mt-4 leading-relaxed text-pretty'>
              {t(
                'Create an account, make a key and send your first request in a few minutes.'
              )}
            </p>
          </div>
          <ModernActions isAuthenticated={props.isAuthenticated} />
        </div>
      </section>

      {/* One row: brand on the left, copyright on the right, across the
          same 80rem column as the sections above. */}
      <Footer
        showProjectAttribution={false}
        layout='row'
        className='modern-footer'
        contentClassName='max-w-[83rem] px-4 md:px-6'
      />
    </div>
  )
}

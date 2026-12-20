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
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import { Footer } from '@/components/layout/components/footer'
import { useSystemConfig } from '@/hooks/use-system-config'

import { Capabilities } from './capabilities'
import { ModelFamilies } from './model-families'
import { ModernFaq } from './modern-faq'
import { ModernHero } from './modern-hero'
import { MODERN_COLUMN_CLASS } from './modern-theme'
import { Eyebrow, ModernActions } from './modern-ui'
import { QuickStart } from './quick-start'

type ModernHomeProps = {
  isAuthenticated: boolean
}

/**
 * The "modern" built-in home page: white paper, black ink, warm grey panels
 * and near-black rounded cards. Render it inside an element carrying
 * MODERN_THEME_CLASS.
 */
export function ModernHome(props: ModernHomeProps) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()
  // Width of the name in Latin letters: a CJK character is about twice as
  // wide, so it counts for 2.
  const wordmarkWidth = Math.max(
    4,
    [...systemName].reduce(
      (width, char) => width + (/[\u2e80-\uffff]/.test(char) ? 2 : 1),
      0
    )
  )

  return (
    <div className='min-h-screen'>
      <ModernHero isAuthenticated={props.isAuthenticated} />
      <ModelFamilies />
      <Capabilities isAuthenticated={props.isAuthenticated} />
      <QuickStart />
      <ModernFaq />

      <section className='px-4 pt-8 pb-10 md:px-6 md:pt-12'>
        <div
          className={`modern-reveal modern-night modern-card-night dark ${MODERN_COLUMN_CLASS} px-6 py-14 md:px-16 md:py-20`}
          data-light='corner'
        >
          <Eyebrow className='text-(--home-night-ink)/80'>
            {t('Get started')}
          </Eyebrow>
          <h2 className='modern-display mt-6 max-w-3xl text-[clamp(2.5rem,5.4vw,4.25rem)] leading-[1.02] text-pretty'>
            {t('Start with one key')}
          </h2>
          <p className='mt-5 max-w-xl text-base leading-relaxed text-pretty md:text-lg'>
            {t(
              'Create an account, make a key and send your first request in a few minutes.'
            )}
          </p>
          <div className='mt-10'>
            <ModernActions
              isAuthenticated={props.isAuthenticated}
              tone='night'
            />
          </div>
        </div>
      </section>

      {/* The site name set across the column (decorative), then one footer
          row: brand on the left, copyright on the right. */}
      <div aria-hidden='true' className='px-4 pt-10 select-none md:px-6'>
        <div
          className={`modern-wordmark ${MODERN_COLUMN_CLASS} overflow-hidden`}
        >
          <span style={{ '--chars': wordmarkWidth } as CSSProperties}>
            {systemName}
          </span>
        </div>
      </div>
      <Footer
        showProjectAttribution={false}
        layout='row'
        className='modern-footer'
        contentClassName='max-w-[83rem] px-4 md:px-6'
      />
    </div>
  )
}

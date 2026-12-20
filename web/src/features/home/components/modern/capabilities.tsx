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

import { ModernAurora } from '@/components/modern-aurora'

import { MODERN_CAPABILITIES } from '../../constants'
import { Eyebrow } from './modern-ui'

export function Capabilities() {
  const { t } = useTranslation()

  return (
    <section className='modern-reveal px-4 md:px-6'>
      <div className='modern-night dark relative isolate mx-auto grid max-w-7xl gap-10 overflow-hidden rounded-2xl bg-(--home-night) px-6 py-14 text-(--home-night-muted) md:px-12 md:py-20 lg:grid-cols-[1fr_1.6fr]'>
        <ModernAurora variant='night' />
        <div aria-hidden='true' className='modern-grid [--grid-at:100%_0%]' />
        <div>
          <Eyebrow accent={4} className='text-(--home-night-ink)'>
            {t('Platform')}
          </Eyebrow>
          <h2 className='mt-4 text-3xl font-semibold tracking-[-0.02em] text-pretty text-(--home-night-ink) md:text-4xl'>
            {t('Everything between your app and the model')}
          </h2>
          <p className='mt-4 max-w-md leading-relaxed text-pretty'>
            {t(
              'You send requests; the gateway handles keys, routing, retries and billing behind one endpoint.'
            )}
          </p>
        </div>

        <dl className='border-t border-(--home-night-line)'>
          {MODERN_CAPABILITIES.map((item) => (
            <div
              key={item.title}
              className='grid gap-2 border-b border-(--home-night-line) py-5 transition-colors duration-300 hover:border-(--home-night-ink)/40 sm:grid-cols-[1fr_1.4fr] sm:gap-8'
            >
              <dt className='font-semibold text-(--home-night-ink)'>
                {t(item.title)}
              </dt>
              <dd className='leading-relaxed'>{t(item.description)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

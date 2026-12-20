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
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

import { MODERN_ACCENTS, MODERN_MODEL_FAMILIES } from '../../constants'
import { Eyebrow } from './modern-ui'

export function ModelFamilies() {
  const { t } = useTranslation()

  return (
    <section className='px-4 py-20 md:px-6 md:py-28'>
      <div className='modern-reveal mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.6fr]'>
        <div className='lg:pt-2'>
          <Eyebrow accent={1}>{t('Models')}</Eyebrow>
          <h2 className='mt-4 text-3xl font-semibold tracking-[-0.02em] text-pretty text-(--home-ink) md:text-4xl'>
            {t('Open model families, one request format')}
          </h2>
          <p className='mt-4 max-w-md leading-relaxed text-pretty'>
            {t(
              'Switch between providers by changing the model name. The pricing page lists the models this site offers and their prices.'
            )}
          </p>
          <Link
            to='/pricing'
            className='mt-6 inline-flex items-center gap-1.5 font-medium text-(--home-ink) underline underline-offset-4'
          >
            {t('See all models')}
            <ArrowRight className='size-4' aria-hidden='true' />
          </Link>
        </div>

        <ul className='border-t border-(--home-line)'>
          {MODERN_MODEL_FAMILIES.map((family, index) => (
            <li key={family.name} className='border-b border-(--home-line)'>
              <Link
                to='/pricing'
                className='group -mx-3 grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-lg px-3 py-4 transition-colors duration-300 hover:bg-(--home-panel) sm:grid-cols-[auto_1fr_1fr_auto]'
              >
                <span
                  aria-hidden='true'
                  className={cn(
                    'size-5 transition-transform duration-500 ease-out group-hover:scale-75 group-hover:rotate-45',
                    MODERN_ACCENTS[index % MODERN_ACCENTS.length]
                  )}
                />
                <span className='text-lg font-semibold text-(--home-ink)'>
                  {family.name}
                </span>
                <span className='hidden text-sm text-(--home-muted) sm:block'>
                  {family.vendor}
                </span>
                <ArrowRight
                  className='size-4 text-(--home-ink) transition-transform group-hover:translate-x-1'
                  aria-hidden='true'
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

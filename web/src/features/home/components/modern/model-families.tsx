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

import { getLobeIcon } from '@/lib/lobe-icon'

import { MODERN_MODEL_FAMILIES } from '../../constants'
import { MODERN_COLUMN_CLASS } from './modern-theme'
import { ArrowLink, SectionTitle } from './modern-ui'

/** Open model families as logo cards on a warm grey panel. */
export function ModelFamilies() {
  const { t } = useTranslation()

  return (
    <section className='px-4 py-16 md:px-6 md:py-24'>
      <div className={`modern-reveal ${MODERN_COLUMN_CLASS}`}>
        <div className='flex flex-col gap-6 md:flex-row md:items-end md:justify-between'>
          <SectionTitle
            eyebrow={t('Models')}
            title={t('Open model families, one request format')}
            className='max-w-2xl'
          />
          <ArrowLink to='/pricing'>{t('See all models')}</ArrowLink>
        </div>
        <p className='mt-5 max-w-xl leading-relaxed text-pretty'>
          {t(
            'Switch between providers by changing the model name. The pricing page lists the models this site offers and their prices.'
          )}
        </p>

        <ul className='mt-10 grid grid-cols-2 gap-2 rounded-[28px] bg-(--home-panel) p-2 sm:gap-3 sm:p-3 md:grid-cols-4'>
          {MODERN_MODEL_FAMILIES.map((family) => (
            <li key={family.name}>
              <Link
                to='/pricing'
                className='modern-lift flex h-full flex-col items-center justify-center gap-3 rounded-[20px] bg-(--home-paper) px-4 py-7 text-center md:py-9'
              >
                <span
                  aria-hidden='true'
                  className='grid size-10 place-items-center'
                >
                  {getLobeIcon(family.icon, 36)}
                </span>
                <div>
                  <h3 className='font-medium text-(--home-ink)'>
                    {family.name}
                  </h3>
                  <p className='mt-0.5 text-sm text-(--home-muted)'>
                    {family.vendor}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

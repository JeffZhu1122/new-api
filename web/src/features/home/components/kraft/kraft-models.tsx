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

import { Button } from '@/components/ui/button'
import { getLobeIcon } from '@/lib/lobe-icon'

import { MODERN_MODEL_FAMILIES } from '../../constants'
import { KRAFT_COLUMN_CLASS, KRAFT_TITLE_CLASS } from './kraft-theme'

/** Open model families as a sheet of perforated stamps. */
export function KraftModels() {
  const { t } = useTranslation()

  return (
    <section className='px-6 py-20 md:px-8 md:py-28'>
      <div className={KRAFT_COLUMN_CLASS}>
        <div className='grid gap-x-16 gap-y-5 md:grid-cols-[1.1fr_1fr] md:items-end'>
          <h2 className={KRAFT_TITLE_CLASS}>
            {t('Open model families, one request format')}
          </h2>
          <p className='max-w-xl leading-relaxed text-pretty'>
            {t(
              'Switch between providers by changing the model name. The pricing page lists the models this site offers and their prices.'
            )}
          </p>
        </div>

        <ul className='mt-12 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6'>
          {MODERN_MODEL_FAMILIES.map((family) => (
            <li key={family.name} className='kraft-stamp-shadow'>
              <Link to='/pricing' className='kraft-stamp group block h-full'>
                <div className='kraft-stamp-face flex h-full flex-col justify-between gap-8 p-4 sm:p-5'>
                  <span
                    aria-hidden='true'
                    className='text-(--kraft-ink) transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none'
                  >
                    {getLobeIcon(family.icon, 44)}
                  </span>
                  <div>
                    <h3 className='kraft-display text-xl'>{family.name}</h3>
                    <p className='mt-0.5 text-sm'>{family.vendor}</p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <Button
          variant='outline'
          className='mt-10 h-11 rounded-[14px] px-5 text-[15px]'
          render={<Link to='/pricing' />}
        >
          {t('See all models')}
        </Button>
      </div>
    </section>
  )
}

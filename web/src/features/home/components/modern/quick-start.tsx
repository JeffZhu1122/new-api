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

import { MODERN_STEPS } from '../../constants'
import { MODERN_COLUMN_CLASS } from './modern-theme'
import { SectionTitle } from './modern-ui'

/** The four steps from sign-up to the first request, as numbered panels. */
export function QuickStart() {
  const { t } = useTranslation()

  return (
    <section className='px-4 py-16 md:px-6 md:py-24'>
      <div className={`modern-reveal ${MODERN_COLUMN_CLASS}`}>
        <SectionTitle
          eyebrow={t('Quick start')}
          title={t('From sign-up to the first request')}
          className='max-w-2xl'
        />
        <ol className='mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          {MODERN_STEPS.map((step, index) => (
            <li
              key={step.title}
              className='rounded-[20px] bg-(--home-panel) p-6 pb-8'
            >
              <span className='font-mono text-xs text-(--home-muted)'>
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className='modern-display mt-12 text-xl tracking-[-0.02em]'>
                {t(step.title)}
              </h3>
              <p className='mt-2 text-sm leading-relaxed text-pretty'>
                {t(step.description)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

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

import { MODERN_CAPABILITIES } from '../../constants'
import { KRAFT_COLUMN_CLASS, KRAFT_TITLE_CLASS } from './kraft-theme'

/** What the gateway does, as the packing list that comes in the box. */
export function KraftPackingList() {
  const { t } = useTranslation()

  return (
    <section className='bg-(--kraft-panel) px-6 py-20 md:px-8 md:py-28'>
      <div className={KRAFT_COLUMN_CLASS}>
        <h2 className={`${KRAFT_TITLE_CLASS} max-w-3xl`}>
          {t('Everything between your app and the model')}
        </h2>
        <p className='mt-5 max-w-xl leading-relaxed text-pretty'>
          {t(
            'You send requests; the gateway handles keys, routing, retries and billing behind one endpoint.'
          )}
        </p>
        <dl className='mt-12 border-t-2 border-(--kraft-ink)'>
          {MODERN_CAPABILITIES.map((item) => (
            <div
              key={item.title}
              className='grid gap-x-16 gap-y-2 border-b border-dashed border-(--kraft-line-strong) py-6 md:grid-cols-[1fr_1.4fr] md:items-baseline'
            >
              <dt className='kraft-display text-xl md:text-2xl'>
                {t(item.title)}
              </dt>
              <dd className='max-w-xl leading-relaxed text-pretty'>
                {t(item.description)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

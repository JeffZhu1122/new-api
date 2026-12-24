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

import { KraftActions } from './kraft-actions'
import { KraftFaq } from './kraft-faq'
import { KraftHero } from './kraft-hero'
import { KraftModels } from './kraft-models'
import { KraftPackingList } from './kraft-packing-list'
import { KraftQuickStart } from './kraft-quick-start'
import { KRAFT_TITLE_CLASS } from './kraft-theme'

type KraftHomeProps = {
  isAuthenticated: boolean
}

/**
 * The "kraft" built-in home page: a request as a parcel, from its waybill
 * to the taped box that closes the page. Render it inside an element
 * carrying KRAFT_THEME_CLASS.
 */
export function KraftHome(props: KraftHomeProps) {
  const { t } = useTranslation()

  return (
    <div className='min-h-screen'>
      <KraftHero isAuthenticated={props.isAuthenticated} />
      <KraftModels />
      <KraftPackingList />
      <KraftQuickStart />
      <KraftFaq />

      {/* The closed box: kraft board, a strip of tape, a label on top. */}
      <section className='kraft-board kraft-taped px-4 py-16 md:px-6 md:py-24'>
        <div className='relative mx-auto w-full max-w-2xl rounded-[1.75rem] bg-(--kraft-sheet) px-6 py-12 text-center shadow-sm md:px-14 md:py-16'>
          <h2 className={KRAFT_TITLE_CLASS}>{t('Start with one key')}</h2>
          <p className='mx-auto mt-4 max-w-md leading-relaxed text-pretty'>
            {t(
              'Create an account, make a key and send your first request in a few minutes.'
            )}
          </p>
          <KraftActions
            isAuthenticated={props.isAuthenticated}
            className='mt-8 justify-center'
          />
        </div>
      </section>
      <Footer
        layout='row'
        className='kraft-footer'
        contentClassName='max-w-[80rem] px-6 md:px-8'
      />
    </div>
  )
}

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

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

import { MODERN_FAQ } from '../../constants'
import { KRAFT_TITLE_CLASS } from './kraft-theme'

/** Questions in one ruled column. */
export function KraftFaq() {
  const { t } = useTranslation()

  return (
    <section className='px-6 pb-20 md:px-8 md:pb-28'>
      <div className='mx-auto w-full max-w-3xl'>
        <h2 className={KRAFT_TITLE_CLASS}>{t('Questions before you start')}</h2>
        <Accordion className='mt-8 border-y border-(--kraft-line-strong)'>
          {MODERN_FAQ.map((item) => (
            <AccordionItem
              key={item.question}
              value={item.question}
              className='border-(--kraft-line-strong)'
            >
              <AccordionTrigger className='py-5 text-lg font-semibold text-(--kraft-ink)'>
                {t(item.question)}
              </AccordionTrigger>
              <AccordionContent className='pb-6 text-base leading-relaxed'>
                {t(item.answer)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

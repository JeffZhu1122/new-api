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
import { MODERN_COLUMN_CLASS } from './modern-theme'
import { SectionTitle } from './modern-ui'

/** Questions as rounded grey panels that open in place. */
export function ModernFaq() {
  const { t } = useTranslation()

  return (
    <section className='px-4 py-16 md:px-6 md:py-24'>
      <div
        className={`modern-reveal ${MODERN_COLUMN_CLASS} grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16`}
      >
        <SectionTitle
          eyebrow={t('FAQ')}
          title={t('Questions before you start')}
        />
        <Accordion className='gap-2'>
          {MODERN_FAQ.map((item) => (
            <AccordionItem
              key={item.question}
              value={item.question}
              className='rounded-[20px] border-0 bg-(--home-panel) not-last:border-b-0'
            >
              <AccordionTrigger className='px-6 py-5 text-[17px] font-medium text-(--home-ink) hover:no-underline'>
                {t(item.question)}
              </AccordionTrigger>
              <AccordionContent className='px-6 pb-6 text-[15px] leading-relaxed'>
                {t(item.answer)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

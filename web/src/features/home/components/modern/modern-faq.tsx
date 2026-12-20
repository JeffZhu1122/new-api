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
import { Eyebrow } from './modern-ui'

export function ModernFaq() {
  const { t } = useTranslation()

  return (
    <section className='px-4 pb-20 md:px-6 md:pb-28'>
      <div className='modern-reveal mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.6fr]'>
        <div>
          <Eyebrow accent={5}>{t('FAQ')}</Eyebrow>
          <h2 className='mt-4 text-3xl font-semibold tracking-[-0.02em] text-pretty text-(--home-ink) md:text-4xl'>
            {t('Questions before you start')}
          </h2>
        </div>
        <Accordion className='border-t border-(--home-line)'>
          {MODERN_FAQ.map((item) => (
            <AccordionItem
              key={item.question}
              value={item.question}
              className='border-b border-(--home-line)'
            >
              <AccordionTrigger className='py-5 text-base font-semibold text-(--home-ink) hover:no-underline'>
                {t(item.question)}
              </AccordionTrigger>
              <AccordionContent className='pb-5 leading-relaxed'>
                {t(item.answer)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

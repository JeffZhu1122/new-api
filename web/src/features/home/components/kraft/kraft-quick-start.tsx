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

import { CopyButton } from '@/components/copy-button'
import { useStatus } from '@/hooks/use-status'

import { MODERN_STEPS } from '../../constants'
import { buildExampleRequest, resolveBaseUrl } from '../../lib/example-request'
import { KRAFT_COLUMN_CLASS, KRAFT_TITLE_CLASS } from './kraft-theme'

/**
 * The four steps as stops along a delivery route, beside the request they
 * lead to.
 */
export function KraftQuickStart() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const lines = buildExampleRequest(resolveBaseUrl(status?.server_address))

  return (
    <section className='px-6 py-20 md:px-8 md:py-28'>
      <div
        className={`${KRAFT_COLUMN_CLASS} grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]`}
      >
        <div>
          <h2 className={KRAFT_TITLE_CLASS}>
            {t('From sign-up to the first request')}
          </h2>
          <ol className='mt-10'>
            {MODERN_STEPS.map((step, index) => (
              <li
                key={step.title}
                className='kraft-stop relative flex gap-5 pb-8 last:pb-0'
              >
                <span
                  aria-hidden='true'
                  className='bg-primary text-primary-foreground relative z-10 grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums'
                >
                  {index + 1}
                </span>
                <div className='pt-1'>
                  <h3 className='text-lg font-semibold text-(--kraft-ink)'>
                    {t(step.title)}
                  </h3>
                  <p className='mt-1 leading-relaxed text-pretty'>
                    {t(step.description)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className='kraft-board self-start rounded-[2rem] p-4 sm:p-6 lg:sticky lg:top-24'>
          <div className='rounded-[14px] bg-(--kraft-sheet) text-(--kraft-ink) shadow-sm'>
            <div className='flex items-center justify-between gap-4 border-b border-(--kraft-line) py-2 ps-5 pe-2'>
              <span className='font-mono text-xs'>curl</span>
              <CopyButton value={lines.join('\n')} size='icon' />
            </div>
            <pre
              tabIndex={0}
              className='overflow-x-auto rounded-b-[14px] p-5 font-mono text-[13px] leading-7'
            >
              <code>{lines.join('\n')}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  )
}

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
import { ModernAurora } from '@/components/modern-aurora'
import { useStatus } from '@/hooks/use-status'
import { cn } from '@/lib/utils'

import { MODERN_ACCENTS, MODERN_STEPS } from '../../constants'
import { Eyebrow } from './modern-ui'

/** Accent index of each marked part of the example request. */
const BASE_URL_ACCENT = 0
const API_KEY_ACCENT = 2
const MODEL_ACCENT = 4

function resolveBaseUrl(serverAddress: unknown): string {
  const configured =
    typeof serverAddress === 'string' ? serverAddress.trim() : ''
  const base = configured || window.location.origin
  return base.replace(/\/+$/, '')
}

export function QuickStart() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const baseUrl = resolveBaseUrl(status?.server_address)
  const lines = [
    { text: `curl ${baseUrl}/v1/chat/completions \\`, accent: BASE_URL_ACCENT },
    {
      text: '  -H "Authorization: Bearer $API_KEY" \\',
      accent: API_KEY_ACCENT,
    },
    { text: '  -H "Content-Type: application/json" \\', accent: null },
    {
      text: '  -d \'{"model": "MODEL_ID", "messages": [{"role": "user", "content": "Hello"}]}\'',
      accent: MODEL_ACCENT,
    },
  ]
  const command = lines.map((line) => line.text).join('\n')
  const legend = [
    { label: t('Base URL'), accent: BASE_URL_ACCENT },
    { label: t('API key'), accent: API_KEY_ACCENT },
    { label: t('Model ID'), accent: MODEL_ACCENT },
  ]

  return (
    <section className='relative isolate px-4 py-20 md:px-6 md:py-28'>
      <ModernAurora variant='band' />
      <div className='modern-reveal mx-auto max-w-7xl'>
        <div className='grid gap-6 lg:grid-cols-[1fr_1.6fr]'>
          <div>
            <Eyebrow accent={2}>{t('Quick start')}</Eyebrow>
            <h2 className='mt-4 text-3xl font-semibold tracking-[-0.02em] text-pretty text-(--home-ink) md:text-4xl'>
              {t('From sign-up to the first request')}
            </h2>
          </div>
          <ol className='grid gap-6 sm:grid-cols-2'>
            {MODERN_STEPS.map((step, index) => (
              <li key={step.title}>
                <span
                  aria-hidden='true'
                  className={cn(
                    'modern-grow block h-1 w-full',
                    MODERN_ACCENTS[index % MODERN_ACCENTS.length]
                  )}
                />
                <p className='mt-3 font-mono text-xs text-(--home-muted)'>
                  {String(index + 1).padStart(2, '0')}
                </p>
                <h3 className='mt-2 font-semibold text-(--home-ink)'>
                  {t(step.title)}
                </h3>
                <p className='mt-1 text-sm leading-relaxed'>
                  {t(step.description)}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <div className='brand-glass brand-hairline mt-12 rounded-2xl p-5 md:p-8'>
          <div className='flex items-start justify-between gap-4'>
            <pre className='min-w-0 overflow-x-auto font-mono text-[13px] leading-7 text-(--home-ink)'>
              {lines.map((line) => (
                <span key={line.text} className='flex items-center gap-3'>
                  <span
                    aria-hidden='true'
                    className={cn(
                      'size-2 shrink-0',
                      line.accent === null
                        ? 'bg-transparent'
                        : MODERN_ACCENTS[line.accent]
                    )}
                  />
                  <code>{line.text}</code>
                </span>
              ))}
            </pre>
            <CopyButton value={command} />
          </div>
          <ul className='mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-(--home-line) pt-4 text-sm'>
            {legend.map((item) => (
              <li key={item.label} className='flex items-center gap-2'>
                <span
                  aria-hidden='true'
                  className={cn('size-2', MODERN_ACCENTS[item.accent])}
                />
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

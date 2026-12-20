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

import { MODERN_CAPABILITIES } from '../../constants'
import { MODERN_COLUMN_CLASS } from './modern-theme'
import { ModernActions, SectionTitle } from './modern-ui'

/** Marker colours of the three parts of the example request. */
const BASE_URL_COLOR = 'bg-[#1c97c1]'
const API_KEY_COLOR = 'bg-[#ea8a00]'
const MODEL_COLOR = 'bg-[#8fcf1f]'

function resolveBaseUrl(serverAddress: unknown): string {
  const configured =
    typeof serverAddress === 'string' ? serverAddress.trim() : ''
  const base = configured || window.location.origin
  return base.replace(/\/+$/, '')
}

type CapabilitiesProps = {
  isAuthenticated: boolean
}

/**
 * What the gateway does, beside a dark card holding an example request
 * against this site, its three parts marked and named under it.
 */
export function Capabilities(props: CapabilitiesProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const baseUrl = resolveBaseUrl(status?.server_address)
  const lines = [
    { text: `curl ${baseUrl}/v1/chat/completions \\`, marker: BASE_URL_COLOR },
    {
      text: '  -H "Authorization: Bearer $API_KEY" \\',
      marker: API_KEY_COLOR,
    },
    { text: '  -H "Content-Type: application/json" \\', marker: null },
    {
      text: '  -d \'{"model": "MODEL_ID", "messages": [{"role": "user", "content": "Hello"}]}\'',
      marker: MODEL_COLOR,
    },
  ]
  const command = lines.map((line) => line.text).join('\n')
  const legend = [
    { label: t('Base URL'), marker: BASE_URL_COLOR },
    { label: t('API key'), marker: API_KEY_COLOR },
    { label: t('Model ID'), marker: MODEL_COLOR },
  ]

  return (
    <section className='px-4 py-16 md:px-6 md:py-24'>
      <div
        className={`modern-reveal ${MODERN_COLUMN_CLASS} grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16`}
      >
        <div>
          <SectionTitle
            eyebrow={t('Platform')}
            title={t('Everything between your app and the model')}
          />
          <p className='mt-5 max-w-md leading-relaxed text-pretty'>
            {t(
              'You send requests; the gateway handles keys, routing, retries and billing behind one endpoint.'
            )}
          </p>
          <dl className='mt-8 space-y-5'>
            {MODERN_CAPABILITIES.map((item) => (
              <div key={item.title} className='relative ps-6'>
                <span
                  aria-hidden='true'
                  className='absolute start-0 top-[0.55em] size-1.5 bg-(--home-ink)'
                />
                <dt className='font-medium text-(--home-ink)'>
                  {t(item.title)}
                </dt>
                <dd className='mt-1 leading-relaxed text-pretty'>
                  {t(item.description)}
                </dd>
              </div>
            ))}
          </dl>
          <div className='mt-10'>
            <ModernActions
              isAuthenticated={props.isAuthenticated}
              tone='paper'
            />
          </div>
        </div>

        <div className='lg:sticky lg:top-24 lg:self-start'>
          <div className='modern-night modern-card-night dark overflow-hidden p-2'>
            <div className='flex items-center justify-between gap-4 px-3 pt-2'>
              <span className='rounded-full bg-white px-3 py-1 font-mono text-xs text-[#111111]'>
                curl
              </span>
              <CopyButton
                value={command}
                variant='secondary'
                size='sm'
                className='rounded-full'
              />
            </div>
            <pre className='overflow-x-auto px-3 pt-6 pb-5 font-mono text-[13px] leading-7 text-(--home-ink)'>
              {lines.map((line) => (
                <span key={line.text} className='flex items-center gap-3'>
                  <span
                    aria-hidden='true'
                    className={`size-2 shrink-0 ${line.marker ?? 'bg-transparent'}`}
                  />
                  <code>{line.text}</code>
                </span>
              ))}
            </pre>
            <ul className='flex flex-wrap gap-x-6 gap-y-2 border-t border-(--home-line) px-3 pt-4 pb-3 font-(family-name:--home-display) text-[11.5px] tracking-[0.08em] text-(--home-muted) uppercase'>
              {legend.map((item) => (
                <li key={item.label} className='flex items-center gap-2'>
                  <span
                    aria-hidden='true'
                    className={`size-2 ${item.marker}`}
                  />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

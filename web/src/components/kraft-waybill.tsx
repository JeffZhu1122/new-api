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

import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

export type WaybillRecipient = {
  /** Model family. */
  name: string
  vendor: string
  /** @lobehub/icons name (src/lib/lobe-icon.tsx). */
  icon: string
}

type KraftWaybillProps = {
  /** This site: the relay every request passes through. */
  systemName: string
  baseUrl: string
  recipient: WaybillRecipient
  className?: string
}

/** Bars drawn from the recipient's name, so each family has its own code. */
function Barcode(props: { value: string }) {
  let x = 0
  const bars = [...props.value.repeat(12)].slice(0, 44).map((char, index) => {
    const code = char.charCodeAt(0) + index * 7
    const bar = { x, width: 1 + (code % 3) }
    x += bar.width + 1 + ((code >> 2) % 3)
    return bar
  })
  return (
    <svg
      aria-hidden='true'
      viewBox={`0 0 ${x} 40`}
      preserveAspectRatio='none'
      className='h-10 w-full'
      fill='currentColor'
    >
      {bars.map((bar) => (
        <rect key={bar.x} x={bar.x} width={bar.width} height='40' />
      ))}
    </svg>
  )
}

/** Cancellation mark; the word is the request's HTTP method. */
function Postmark() {
  return (
    <svg
      aria-hidden='true'
      viewBox='0 0 150 80'
      className='kraft-postmark h-16 w-auto shrink-0 text-(--kraft-clay)'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
    >
      <circle cx='40' cy='40' r='35' />
      <circle cx='40' cy='40' r='26' strokeWidth='1.25' />
      {[20, 33, 46, 59].map((y) => (
        <path
          key={y}
          d={`M80 ${y} q8 -7 16 0 t16 0 t16 0 t16 0`}
          strokeLinecap='round'
        />
      ))}
      <text
        x='40'
        y='45.5'
        textAnchor='middle'
        fill='currentColor'
        stroke='none'
        className='font-mono text-[15px] font-bold'
      >
        POST
      </text>
    </svg>
  )
}

/**
 * Signature of the kraft style: one API request written as a shipping label.
 * It is sent from the caller's app, routed via this site and delivered to a
 * model. Used on the kraft home page, where the visitor picks the recipient,
 * and as decoration on its auth panel. Styles in src/styles/kraft.css.
 */
export function KraftWaybill(props: KraftWaybillProps) {
  const { t } = useTranslation()

  return (
    <div className={cn('kraft-label w-full max-w-md', props.className)}>
      <div className='kraft-label-body px-5 pt-5 pb-6 sm:px-7 sm:pt-6'>
        <div className='flex items-start justify-between gap-4'>
          <p className='min-w-0 pt-1 font-mono text-xs leading-snug break-all sm:text-[13px]'>
            /v1/chat/completions
          </p>
          {/* A new recipient gets a fresh postmark. */}
          <Postmark key={props.recipient.name} />
        </div>
        <dl className='mt-5 grid grid-cols-2 gap-x-5 border-t border-(--kraft-line)'>
          <div className='min-w-0 py-4'>
            <dt className='text-xs text-(--kraft-muted)'>{t('Sent from')}</dt>
            <dd className='mt-1 font-medium text-(--kraft-ink)'>
              {t('Your app')}
            </dd>
          </div>
          <div className='min-w-0 border-s border-(--kraft-line) py-4 ps-5'>
            <dt className='text-xs text-(--kraft-muted)'>{t('Routed via')}</dt>
            <dd
              className='mt-1 truncate font-medium text-(--kraft-ink)'
              title={props.systemName}
            >
              {props.systemName}
            </dd>
          </div>
          <div className='col-span-2 border-t border-(--kraft-line) pt-4'>
            <dt className='text-xs text-(--kraft-muted)'>
              {t('Delivered to')}
            </dt>
            <dd
              aria-live='polite'
              className='mt-2 flex items-center justify-between gap-4'
            >
              <span className='min-w-0'>
                <span className='kraft-display block truncate text-3xl leading-tight sm:text-4xl'>
                  {props.recipient.name}
                </span>
                <span className='mt-0.5 block text-sm'>
                  {props.recipient.vendor}
                </span>
              </span>
              <span aria-hidden='true' className='shrink-0 text-(--kraft-ink)'>
                {getLobeIcon(props.recipient.icon, 44)}
              </span>
            </dd>
          </div>
        </dl>
      </div>
      <div className='kraft-label-stub px-5 pt-5 pb-5 text-(--kraft-ink) sm:px-7'>
        <Barcode value={props.recipient.name} />
        <p className='mt-2 truncate font-mono text-xs' title={props.baseUrl}>
          {props.baseUrl}
        </p>
      </div>
    </div>
  )
}

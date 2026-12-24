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

import { KraftWaybill } from '@/components/kraft-waybill'
import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

const RECIPIENT = {
  name: 'DeepSeek',
  vendor: 'DeepSeek',
  icon: 'DeepSeek.Color',
} as const

type KraftAuthPanelProps = {
  className?: string
}

/**
 * Brand panel of the auth screens in the kraft style (lg+ only): the home
 * page's kraft board with a waybill on it. Like AuthBrandPanel it is
 * decoration: aria-hidden, no headings and no controls, so the site name
 * stays the screen's only h1 and the form comes first.
 */
export function KraftAuthPanel(props: KraftAuthPanelProps) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()

  return (
    <div
      aria-hidden='true'
      data-slot='auth-brand-panel'
      className={cn(
        'kraft-board relative isolate flex-col overflow-hidden rounded-e-[2.5rem] p-10 pt-28 xl:p-14 xl:pt-28',
        props.className
      )}
    >
      <div className='flex min-h-0 flex-1 items-center justify-center py-8'>
        <KraftWaybill
          systemName={systemName}
          baseUrl={window.location.origin}
          recipient={RECIPIENT}
        />
      </div>
      <p className='kraft-display max-w-xl text-[clamp(2.25rem,3.4vw,3.25rem)] leading-[1.04] text-(--kraft-board-ink)'>
        {t('Every major open model,')}{' '}
        <span className='block'>{t('behind one API.')}</span>
      </p>
    </div>
  )
}

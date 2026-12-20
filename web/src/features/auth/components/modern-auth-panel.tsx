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

import { ModernRoutingDiagram } from '@/components/modern-routing-diagram'
import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

type ModernAuthPanelProps = {
  className?: string
}

/**
 * Brand panel of the auth screens in the modern style (lg+ only): the home
 * page's near-black card, with its routing drawing and headline. Like
 * AuthBrandPanel it is decoration: aria-hidden, no headings and no controls,
 * so the site name stays the screen's only h1 and the form comes first.
 */
export function ModernAuthPanel(props: ModernAuthPanelProps) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()

  return (
    <div
      aria-hidden='true'
      data-slot='auth-brand-panel'
      className={cn(
        'modern-night modern-card-night dark relative isolate m-3 flex-col overflow-hidden p-10 pt-28 xl:p-14 xl:pt-32',
        props.className
      )}
    >
      <div className='flex min-h-0 flex-1 items-center py-8'>
        <ModernRoutingDiagram systemName={systemName} />
      </div>
      <div className='max-w-xl space-y-5'>
        <p className='flex items-center gap-2.5 font-(family-name:--home-display) text-[12.5px] font-medium tracking-[0.08em] text-(--home-ink)/80 uppercase'>
          <span className='size-1.5 shrink-0 bg-current' />
          {t('AI API gateway')}
        </p>
        <p className='modern-display text-[clamp(2.25rem,3.4vw,3.25rem)] leading-[1.02]'>
          {t('Every major open model,')}{' '}
          <span className='block'>{t('behind one API.')}</span>
        </p>
        <p className='max-w-md text-[15px] leading-relaxed text-pretty'>
          {t(
            '{{name}} connects your apps to open models such as Llama, Mistral, DeepSeek and Qwen through one endpoint, with per-request billing and usage logs.',
            { name: systemName }
          )}
        </p>
      </div>
    </div>
  )
}

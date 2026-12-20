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

import { MODERN_STAGES } from '../../constants'
import { Eyebrow, ModernActions } from './modern-ui'

type ModernHeroProps = {
  isAuthenticated: boolean
}

/**
 * A near-black card just below the header, inset from the window edges:
 * label, a very large headline, the pitch beside the actions, then the
 * routing drawing with its numbered stages listed underneath.
 */
export function ModernHero(props: ModernHeroProps) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()

  return (
    <section className='px-2 pt-16 sm:px-4'>
      <div className='modern-night modern-card-night dark relative isolate overflow-hidden'>
        {/* From lg the text column is the page's 80rem column. */}
        <div className='mx-auto max-w-[85rem] px-5 pt-10 sm:px-8 md:pt-14 lg:px-10'>
          <div className='modern-rise'>
            <Eyebrow className='text-(--home-night-ink)/80'>
              {t('AI API gateway')}
            </Eyebrow>
            <h1 className='modern-display mt-6 text-[clamp(2.75rem,7.2vw,6rem)] leading-[0.98] text-balance'>
              {t('Every major open model,')}{' '}
              <span className='block'>{t('behind one API.')}</span>
            </h1>
          </div>
          <div className='modern-rise mt-8 flex flex-col gap-6 [--rise-delay:120ms] lg:flex-row lg:items-end lg:justify-between'>
            <p className='max-w-xl text-base leading-relaxed text-pretty md:text-lg'>
              {t(
                '{{name}} connects your apps to open models such as Llama, Mistral, DeepSeek and Qwen through one endpoint, with per-request billing and usage logs.',
                { name: systemName }
              )}
            </p>
            <ModernActions
              isAuthenticated={props.isAuthenticated}
              tone='night'
            />
          </div>

          <div className='modern-rise mt-14 [--rise-delay:240ms] md:mt-20'>
            <ModernRoutingDiagram systemName={systemName} />
          </div>

          <ol className='modern-rise mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-(--home-line) pt-6 pb-10 [--rise-delay:360ms] md:grid-cols-4 md:pb-12'>
            {MODERN_STAGES.map((stage, index) => (
              <li key={stage.title}>
                <p className='flex items-baseline gap-2'>
                  <span className='font-mono text-xs text-(--home-muted)'>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className='font-medium text-(--home-ink)'>
                    {t(stage.title)}
                  </span>
                </p>
                <p className='mt-1 text-sm leading-relaxed'>
                  {t(stage.description)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

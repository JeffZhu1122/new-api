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

import { ModernAurora } from '@/components/modern-aurora'
import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

import { getDefaultStats, MODERN_ACCENTS } from '../../constants'
import { Eyebrow, ModernActions } from './modern-ui'
import { RoutingDiagram } from './routing-diagram'

type ModernHeroProps = {
  isAuthenticated: boolean
}

export function ModernHero(props: ModernHeroProps) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()
  const stats = getDefaultStats(t)

  // Accent light drifts behind a frosted panel; the headline, copy and
  // diagram rise in one after another and a prism line sits on the diagram.
  return (
    <section className='relative isolate px-4 pt-20 md:px-6 md:pt-24'>
      <ModernAurora variant='hero' />
      <div className='brand-glass relative isolate mx-auto max-w-7xl overflow-hidden rounded-2xl px-6 pt-12 pb-6 md:px-12 md:pt-16'>
        <div aria-hidden='true' className='modern-grid' />
        <div className='grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end'>
          <div className='modern-rise'>
            <Eyebrow accent={0}>{t('AI API gateway')}</Eyebrow>
            <h1 className='mt-5 text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-pretty text-(--home-ink)'>
              {t('Every major open model,')}{' '}
              <span className='modern-text-spectrum block pb-1'>
                {t('behind one API.')}
              </span>
            </h1>
          </div>
          <div className='modern-rise space-y-6 [--rise-delay:120ms]'>
            <p className='text-base leading-relaxed text-pretty md:text-lg'>
              {t(
                '{{name}} connects your apps to open models such as Llama, Mistral, DeepSeek and Qwen through one endpoint, with per-request billing and usage logs.',
                { name: systemName }
              )}
            </p>
            <ModernActions isAuthenticated={props.isAuthenticated} />
          </div>
        </div>

        <div className='modern-rise mt-12 [--rise-delay:240ms] md:mt-16'>
          <RoutingDiagram systemName={systemName} />
        </div>
        <div aria-hidden='true' className='modern-prism mt-6' />

        <dl className='modern-rise mt-8 grid grid-cols-2 gap-3 [--rise-delay:360ms] md:grid-cols-4'>
          {stats.map((stat, index) => (
            <div
              key={stat.description}
              className='rounded-xl bg-(--home-paper)/55 px-4 py-4 ring-1 ring-(--home-line) backdrop-blur-sm md:px-5'
            >
              <dt className='flex items-center gap-2 text-sm text-(--home-muted)'>
                <span
                  aria-hidden='true'
                  className={cn(
                    'size-1.5 shrink-0',
                    MODERN_ACCENTS[index % MODERN_ACCENTS.length]
                  )}
                />
                {stat.description}
              </dt>
              <dd className='mt-1 text-3xl font-semibold tracking-tight text-(--home-ink)'>
                {stat.value}
                {stat.suffix}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

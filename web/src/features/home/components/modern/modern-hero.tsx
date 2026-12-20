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

import { useSystemConfig } from '@/hooks/use-system-config'

import { getDefaultStats } from '../../constants'
import { Eyebrow, ModernActions } from './modern-ui'
import { RoutingDiagram } from './routing-diagram'

type ModernHeroProps = {
  isAuthenticated: boolean
}

export function ModernHero(props: ModernHeroProps) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()
  const stats = getDefaultStats(t)

  return (
    <section className='px-4 pt-20 md:px-6 md:pt-24'>
      <div className='mx-auto max-w-7xl rounded-[10px] bg-(--home-panel) px-6 pt-12 pb-6 md:px-12 md:pt-16'>
        <div className='grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end'>
          <div>
            <Eyebrow accent={0}>{t('AI API gateway')}</Eyebrow>
            <h1 className='mt-5 text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-pretty text-(--home-ink)'>
              {t('Every major open model, behind one API.')}
            </h1>
          </div>
          <div className='space-y-6'>
            <p className='text-base leading-relaxed text-pretty md:text-lg'>
              {t(
                '{{name}} connects your apps to open models such as Llama, Mistral, DeepSeek and Qwen through one endpoint, with per-request billing and usage logs.',
                { name: systemName }
              )}
            </p>
            <ModernActions isAuthenticated={props.isAuthenticated} />
          </div>
        </div>

        <div className='mt-12 md:mt-16'>
          <RoutingDiagram systemName={systemName} />
        </div>

        <dl className='mt-8 grid grid-cols-2 border-t border-(--home-line) md:grid-cols-4'>
          {stats.map((stat) => (
            <div
              key={stat.description}
              className='border-b border-(--home-line) px-1 py-5 md:border-b-0'
            >
              <dt className='text-sm text-(--home-muted)'>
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

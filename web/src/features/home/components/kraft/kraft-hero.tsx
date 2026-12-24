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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { KraftWaybill } from '@/components/kraft-waybill'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useStatus } from '@/hooks/use-status'
import { useSystemConfig } from '@/hooks/use-system-config'
import { getLobeIcon } from '@/lib/lobe-icon'

import { MODERN_MODEL_FAMILIES } from '../../constants'
import { resolveBaseUrl } from '../../lib/example-request'
import { KraftActions } from './kraft-actions'

type KraftHeroProps = {
  isAuthenticated: boolean
}

/**
 * Headline on the left; on the right a sheet of kraft board that runs off
 * the window edge, carrying the waybill. Picking a model family readdresses
 * the waybill.
 */
export function KraftHero(props: KraftHeroProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const { systemName } = useSystemConfig()
  const [familyName, setFamilyName] = useState<string>(
    MODERN_MODEL_FAMILIES[0].name
  )
  const recipient =
    MODERN_MODEL_FAMILIES.find((family) => family.name === familyName) ??
    MODERN_MODEL_FAMILIES[0]

  return (
    <section className='pt-20 lg:grid lg:min-h-[min(100svh,56rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pt-16'>
      <div className='flex items-center px-6 py-10 md:px-8 lg:justify-end lg:py-16 lg:pe-0'>
        <div className='w-full lg:max-w-[38rem] lg:pe-10'>
          <h1 className='kraft-display text-[clamp(2.25rem,4.2vw,3.75rem)] leading-[1.06] text-pretty'>
            {t('Every major open model,')}{' '}
            <span className='block'>{t('behind one API.')}</span>
          </h1>
          <p className='mt-6 max-w-lg text-base leading-relaxed text-pretty md:text-lg'>
            {t(
              '{{name}} connects your apps to open models such as Llama, Mistral, DeepSeek and Qwen through one endpoint, with per-request billing and usage logs.',
              { name: systemName }
            )}
          </p>
          <KraftActions
            isAuthenticated={props.isAuthenticated}
            className='mt-9'
          />
        </div>
      </div>

      <div className='kraft-board mx-4 flex flex-col items-center justify-center gap-8 rounded-[2rem] px-4 py-10 sm:px-8 md:mx-6 lg:mx-0 lg:mt-2 lg:rounded-e-none lg:py-14'>
        <KraftWaybill
          systemName={systemName}
          baseUrl={resolveBaseUrl(status?.server_address)}
          recipient={recipient}
          className='kraft-settle'
        />
        <div className='w-full max-w-md'>
          <p
            id='kraft-recipient-label'
            className='text-sm font-medium text-(--kraft-board-ink)'
          >
            {t('Send the request to')}
          </p>
          <ToggleGroup
            aria-labelledby='kraft-recipient-label'
            value={[familyName]}
            onValueChange={(value) => {
              // Pressing the chosen family again keeps it chosen.
              if (value[0]) setFamilyName(value[0])
            }}
            spacing={2}
            className='mt-3 grid w-full grid-cols-4 gap-2 sm:grid-cols-8'
          >
            {MODERN_MODEL_FAMILIES.map((family) => (
              <ToggleGroupItem
                key={family.name}
                value={family.name}
                aria-label={family.name}
                title={family.name}
                className='kraft-recipient hover:bg-background h-12 w-full min-w-0 rounded-[12px] bg-(--kraft-sheet) p-0 text-(--kraft-ink) hover:text-(--kraft-ink) aria-pressed:bg-(--kraft-sheet) aria-pressed:text-(--kraft-ink) [&_svg]:size-6!'
              >
                {getLobeIcon(family.icon, 24)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>
    </section>
  )
}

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

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getLobeIcon } from '@/lib/lobe-icon'

import { isRecentRelease } from '../../lib/catalog-specs'
import type { PricingModel } from '../../types'
import type { ModelPriceCellOptions } from '../model-price-cell'
import { ModalityBadge } from './modality-badge'
import { ModelListPrice } from './model-list-price'

/** Model, vendor and, on phones, everything else a list row says. */
export function ModelNameCell(props: {
  model: PricingModel
  options: ModelPriceCellOptions
}) {
  const { t } = useTranslation()
  const { model } = props
  const iconKey = model.icon || model.vendor_icon
  const statesModalities =
    !!model.input_modalities?.length || !!model.output_modalities?.length

  return (
    <div className='flex min-w-0 items-start gap-3 sm:items-center'>
      <span className='flex size-7 shrink-0 items-center justify-center'>
        {iconKey ? (
          getLobeIcon(iconKey, 24)
        ) : (
          <span
            aria-hidden='true'
            className='bg-muted text-muted-foreground flex size-6 items-center justify-center rounded-full text-xs font-medium uppercase'
          >
            {model.model_name.charAt(0)}
          </span>
        )}
      </span>
      <div className='min-w-0 flex-1'>
        <div className='flex min-w-0 items-center gap-2'>
          {/* The row opens the details; the button gives the keyboard and
              screen readers the same way in. */}
          <Button
            type='button'
            variant='link'
            className='text-foreground h-auto min-w-0 shrink justify-start p-0 text-sm font-medium'
          >
            <span className='truncate'>{model.model_name}</span>
          </Button>
          {isRecentRelease(model.release_date) && (
            <Badge variant='secondary' className='shrink-0'>
              {t('New model')}
            </Badge>
          )}
        </div>
        <div className='text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs'>
          {model.vendor_name}
          {statesModalities && (
            <span className='lg:hidden'>
              <ModalityBadge
                input={model.input_modalities}
                output={model.output_modalities}
              />
            </span>
          )}
        </div>
        <div className='mt-2 sm:hidden'>
          <ModelListPrice model={model} options={props.options} align='start' />
        </div>
      </div>
    </div>
  )
}

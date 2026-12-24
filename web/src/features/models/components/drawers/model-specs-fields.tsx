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
import type { Control } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { SideDrawerSection } from '@/components/drawer-layout'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  MODALITIES,
  MODALITY_LABEL_KEYS,
} from '@/features/pricing/lib/modalities'

import type { ModelFormInput, ModelFormValues } from '../../lib/model-form'

/** Published facts that the model square lists beside the price. */
export function ModelSpecsFields(props: {
  control: Control<ModelFormInput, unknown, ModelFormValues>
}) {
  const { t } = useTranslation()
  return (
    <SideDrawerSection>
      <h3 className='text-sm font-semibold'>{t('Model specs')}</h3>
      <p className='text-muted-foreground text-xs'>
        {t(
          'Shown in the model square only. They do not limit requests or change prices.'
        )}
      </p>
      <div className='grid gap-4 sm:grid-cols-2'>
        <FormField
          control={props.control}
          name='context_length'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Context length (tokens)')}</FormLabel>
              <FormControl>
                <Input type='number' min={0} step={1} {...field} />
              </FormControl>
              <FormDescription>{t('0 means not stated')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={props.control}
          name='release_date'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Release date')}</FormLabel>
              <FormControl>
                <Input placeholder='YYYY-MM-DD' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      {(
        [
          ['input_modalities', t('Input modalities')],
          ['output_modalities', t('Output modalities')],
        ] as const
      ).map(([name, label]) => (
        <FormField
          key={name}
          control={props.control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl>
                <ToggleGroup
                  multiple
                  variant='outline'
                  size='sm'
                  spacing={1}
                  className='flex-wrap'
                  aria-label={label}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  {MODALITIES.map((modality) => (
                    <ToggleGroupItem key={modality} value={modality}>
                      {t(MODALITY_LABEL_KEYS[modality])}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </SideDrawerSection>
  )
}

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

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import {
  FILTER_ALL,
  type FilterKey,
  type PricingFilterValues,
} from '../../constants'
import type {
  FilterOption,
  FilterSection,
} from '../../hooks/use-filter-sections'

function FilterChoice(props: {
  option: FilterOption
  active: boolean
  onClick: () => void
}) {
  const note = props.option.suffix ?? props.option.count
  return (
    <Button
      type='button'
      variant={props.active ? 'secondary' : 'outline'}
      size='sm'
      onClick={props.onClick}
      aria-pressed={props.active}
      className='h-8 max-w-full gap-1.5 px-2.5 text-xs'
      title={props.option.label}
    >
      {props.option.icon && (
        <span className='shrink-0'>{props.option.icon}</span>
      )}
      <span className='truncate'>{props.option.label}</span>
      {note != null && (
        <span
          className={cn(
            'text-muted-foreground tabular-nums',
            props.active && 'text-foreground'
          )}
        >
          {note}
        </span>
      )}
    </Button>
  )
}

export type PricingFilterDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  sections: FilterSection[]
  filters: PricingFilterValues
  onFilterChange: (key: FilterKey, value: string) => void
  onClearFilters: () => void
  /** Models left by the current choices; the list behind updates at once. */
  resultCount: number
}

export function PricingFilterDialog(props: PricingFilterDialogProps) {
  const { t } = useTranslation()
  const hasFilters = Object.values(props.filters).some(
    (value) => value !== FILTER_ALL
  )

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Filter models')}
      footer={
        <>
          <Button
            type='button'
            variant='ghost'
            disabled={!hasFilters}
            onClick={props.onClearFilters}
          >
            {t('Reset')}
          </Button>
          <Button type='button' onClick={() => props.onOpenChange(false)}>
            {t('Show {{count}} models', { count: props.resultCount })}
          </Button>
        </>
      }
    >
      <div data-brand-page='pricing' className='space-y-5'>
        {props.sections.map((section) => (
          <section key={section.key} aria-label={section.title}>
            <h3 className='mb-2 text-sm font-medium'>{section.title}</h3>
            <div className='flex flex-wrap gap-1.5'>
              {section.options.map((option) => (
                <FilterChoice
                  key={option.value}
                  option={option}
                  active={props.filters[section.key] === option.value}
                  onClick={() =>
                    props.onFilterChange(section.key, option.value)
                  }
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Dialog>
  )
}

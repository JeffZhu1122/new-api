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
import { ArrowUpDown, Check, SlidersHorizontal, X } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { DataTableViewModeToggle } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

import {
  FILTER_ALL,
  getSortLabels,
  MODEL_ORDER_SORTS,
  type FilterKey,
  type PricingFilterValues,
  type SortOption,
  type ViewMode,
} from '../../constants'
import type { FilterSection } from '../../hooks/use-filter-sections'
import type { TokenUnit } from '../../types'
import { SearchBar } from '../search-bar'
import { PricingFilterDialog } from './pricing-filter-dialog'

export interface PricingToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  /** Whether ⌘K focuses the search field. */
  searchShortcut?: boolean
  filteredCount: number
  sortBy: string
  onSortChange: (value: string) => void
  tokenUnit: TokenUnit
  onTokenUnitChange: (value: TokenUnit) => void
  showRechargePrice: boolean
  onRechargePriceChange: (value: boolean) => void
  viewMode: ViewMode
  onViewModeChange: (value: ViewMode) => void
  filterSections: FilterSection[]
  filters: PricingFilterValues
  activeFilterCount: number
  onFilterChange: (key: FilterKey, value: string) => void
  onClearFilters: () => void
}

function SortMenu(props: Pick<PricingToolbarProps, 'sortBy' | 'onSortChange'>) {
  const { t } = useTranslation()
  const labels = getSortLabels(t)
  const entries = Object.entries(labels)
  const groups = [
    entries.filter(([value]) => MODEL_ORDER_SORTS.has(value)),
    entries.filter(([value]) => !MODEL_ORDER_SORTS.has(value)),
  ]

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            type='button'
            variant='outline'
            className='h-10 min-w-0 flex-1 gap-1.5 px-3 sm:flex-none'
          />
        }
      >
        <ArrowUpDown className='size-4' aria-hidden='true' />
        <span className='truncate'>
          {labels[props.sortBy as SortOption] || t('Sort')}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        {groups.map((group, index) => (
          <Fragment key={group[0][0]}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
              {group.map(([value, label]) => (
                <DropdownMenuItem
                  key={value}
                  onClick={() => props.onSortChange(value)}
                  className='gap-2'
                >
                  <Check
                    aria-hidden='true'
                    className={cn(
                      'size-4 shrink-0',
                      props.sortBy !== value && 'opacity-0'
                    )}
                  />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Chosen filters, each removable on its own without opening the dialog. */
function ActiveFilters(
  props: Pick<
    PricingToolbarProps,
    'filterSections' | 'filters' | 'onFilterChange'
  >
) {
  const { t } = useTranslation()
  const active = props.filterSections.filter(
    (section) => props.filters[section.key] !== FILTER_ALL
  )

  return active.map((section) => {
    const value = props.filters[section.key]
    const label =
      section.options.find((option) => option.value === value)?.label ?? value
    return (
      <Button
        key={section.key}
        type='button'
        variant='secondary'
        size='sm'
        className='h-7 max-w-full gap-1 px-2 text-xs'
        aria-label={`${t('Remove filter')}: ${section.title} ${label}`}
        onClick={() => props.onFilterChange(section.key, FILTER_ALL)}
      >
        <span className='text-muted-foreground'>{section.title}</span>
        <span className='truncate'>{label}</span>
        <X className='size-3' aria-hidden='true' />
      </Button>
    )
  })
}

export function PricingToolbar(props: PricingToolbarProps) {
  const { t } = useTranslation()
  const [filtersOpen, setFiltersOpen] = useState(false)

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <SearchBar
          value={props.search}
          onChange={props.onSearchChange}
          onClear={() => props.onSearchChange('')}
          shortcut={props.searchShortcut}
          placeholder={t('Search model name, provider, endpoint, or tag...')}
          className='min-w-0 basis-full sm:flex-1 sm:basis-0'
        />
        <Button
          type='button'
          variant='outline'
          onClick={() => setFiltersOpen(true)}
          aria-haspopup='dialog'
          className='h-10 gap-1.5 px-3'
        >
          <SlidersHorizontal className='size-4' aria-hidden='true' />
          {t('Filter')}
          {props.activeFilterCount > 0 && (
            <span className='bg-primary text-primary-foreground min-w-5 rounded-full px-1.5 text-xs leading-5 tabular-nums'>
              {props.activeFilterCount}
            </span>
          )}
        </Button>
        <SortMenu sortBy={props.sortBy} onSortChange={props.onSortChange} />
      </div>

      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <div className='flex min-w-0 flex-wrap items-center gap-2'>
          <span className='text-muted-foreground text-sm' aria-live='polite'>
            {t('{{count}} models found', { count: props.filteredCount })}
          </span>
          <ActiveFilters
            filterSections={props.filterSections}
            filters={props.filters}
            onFilterChange={props.onFilterChange}
          />
        </div>

        <div className='flex min-w-0 flex-wrap items-center gap-2'>
          <ToggleGroup
            value={[props.showRechargePrice ? 'recharge' : 'standard']}
            onValueChange={(values) => {
              if (values.length > 0) {
                props.onRechargePriceChange(values[0] === 'recharge')
              }
            }}
            variant='outline'
            size='sm'
            aria-label={t('Price display mode')}
          >
            <ToggleGroupItem value='standard' className='h-8'>
              {t('Standard')}
            </ToggleGroupItem>
            <ToggleGroupItem value='recharge' className='h-8'>
              {t('Recharge')}
            </ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup
            value={[props.tokenUnit]}
            onValueChange={(values) => {
              if (values[0] === 'M' || values[0] === 'K') {
                props.onTokenUnitChange(values[0])
              }
            }}
            variant='outline'
            size='sm'
            aria-label={t('Token unit')}
          >
            <ToggleGroupItem value='M' className='h-8'>
              /1M
            </ToggleGroupItem>
            <ToggleGroupItem value='K' className='h-8'>
              /1K
            </ToggleGroupItem>
          </ToggleGroup>
          <DataTableViewModeToggle
            value={props.viewMode}
            onChange={props.onViewModeChange}
          />
        </div>
      </div>

      <PricingFilterDialog
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        sections={props.filterSections}
        filters={props.filters}
        onFilterChange={props.onFilterChange}
        onClearFilters={props.onClearFilters}
        resultCount={props.filteredCount}
      />
    </div>
  )
}

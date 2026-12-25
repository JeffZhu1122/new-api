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
import { useSearch } from '@tanstack/react-router'
import { useCallback, useMemo, useState } from 'react'

import { useDebounce } from '@/hooks/use-debounce'

import {
  DEFAULT_TOKEN_UNIT,
  FILTER_ALL,
  FILTER_KEYS,
  SORT_OPTIONS,
  type FilterKey,
  type PricingFilterValues,
  type ViewMode,
} from '../constants'
import { extractAllTags, filterAndSortModels } from '../lib/filters'
import type { ModelOrder, PricingModel, TokenUnit } from '../types'

const NO_FILTERS = Object.fromEntries(
  FILTER_KEYS.map((key) => [key, FILTER_ALL])
) as PricingFilterValues

/** State of the model square's list, started from the address it was opened at. */
export function useFilters(
  models: PricingModel[],
  modelOrder: ModelOrder | undefined,
  defaultView: ViewMode
) {
  const search = useSearch({ from: '/pricing/' })
  const [searchInput, setSearchInput] = useState(search.search ?? '')
  const debouncedSearchInput = useDebounce(searchInput, 200)
  const [filters, setFilters] = useState<PricingFilterValues>(
    () =>
      Object.fromEntries(
        FILTER_KEYS.map((key) => [key, search[key] || FILTER_ALL])
      ) as PricingFilterValues
  )
  const [sortBy, setSortBy] = useState<string>(
    search.sort || SORT_OPTIONS.RECOMMENDED
  )
  const [tokenUnit, setTokenUnit] = useState<TokenUnit>(
    search.tokenUnit ?? DEFAULT_TOKEN_UNIT
  )
  const [viewMode, setViewMode] = useState<ViewMode>(search.view ?? defaultView)
  const [showRechargePrice, setShowRechargePrice] = useState(
    search.rechargePrice === true
  )

  const setFilter = useCallback((key: FilterKey, value: string) => {
    setFilters((previous) => ({ ...previous, [key]: value }))
  }, [])
  const clearFilters = useCallback(() => setFilters(NO_FILTERS), [])
  const clearSearch = useCallback(() => setSearchInput(''), [])

  const availableTags = useMemo(() => extractAllTags(models), [models])
  const filteredModels = useMemo(
    () =>
      filterAndSortModels(models, {
        ...filters,
        search: debouncedSearchInput,
        sortBy,
        modelOrder,
      }),
    [models, modelOrder, filters, debouncedSearchInput, sortBy]
  )
  const activeFilterCount = FILTER_KEYS.filter(
    (key) => filters[key] !== FILTER_ALL
  ).length

  return {
    searchInput,
    filters,
    sortBy,
    tokenUnit,
    viewMode,
    showRechargePrice,
    setSearchInput,
    setFilter,
    setSortBy,
    setTokenUnit,
    setViewMode,
    setShowRechargePrice,
    filteredModels,
    activeFilterCount,
    availableTags,
    clearFilters,
    clearSearch,
  }
}

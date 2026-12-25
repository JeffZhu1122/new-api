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
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConsolePageLayout } from '@/components/layout'
import { useModelTabs } from '@/hooks/use-section-tabs'
import { useAuthStore } from '@/stores/auth-store'

import { LoadingSkeleton } from '../components/compact/loading-skeleton'
import { PricingTable } from '../components/compact/pricing-table'
import { PricingToolbar } from '../components/compact/pricing-toolbar'
import { EmptyState } from '../components/empty-state'
import { ModelCardGrid } from '../components/model-card-grid'
import { ModelDetailsDrawer } from '../components/model-details'
import { EXCLUDED_GROUPS, VIEW_MODES } from '../constants'
import { useFilterSections } from '../hooks/use-filter-sections'
import { useFilters } from '../hooks/use-filters'
import { usePricingData } from '../hooks/use-pricing-data'
import { getStatedSpecs } from '../lib/catalog-specs'
import type { PricingModel, PricingVendor } from '../types'

const NO_MODELS: PricingModel[] = []
const NO_VENDORS: PricingVendor[] = []

function ModelSquare() {
  const signedIn = useAuthStore((state) => !!state.auth.user)
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const pricing = usePricingData()
  const models = pricing.models ?? NO_MODELS
  const list = useFilters(models, pricing.modelOrder, VIEW_MODES.TABLE)

  const groups = useMemo(
    () =>
      Object.keys(pricing.usableGroup || {}).filter(
        (group) => !EXCLUDED_GROUPS.includes(group)
      ),
    [pricing.usableGroup]
  )
  const filterSections = useFilterSections({
    models,
    vendors: pricing.vendors ?? NO_VENDORS,
    groups,
    groupRatios: pricing.groupRatio,
    tags: list.availableTags,
  })
  const stated = useMemo(() => getStatedSpecs(models), [models])
  const selectedModel = selectedName
    ? models.find((model) => model.model_name === selectedName)
    : undefined

  if (pricing.isLoading) return <LoadingSkeleton viewMode={list.viewMode} />

  const display = {
    models: list.filteredModels,
    priceRate: pricing.priceRate,
    usdExchangeRate: pricing.usdExchangeRate,
    tokenUnit: list.tokenUnit,
    showRechargePrice: list.showRechargePrice,
    selectedGroup: list.filters.group,
    onModelClick: setSelectedName,
  }
  let content = <PricingTable {...display} stated={stated} />
  if (list.filteredModels.length === 0) {
    content = (
      <EmptyState
        searchQuery={list.searchInput}
        hasActiveFilters={list.activeFilterCount > 0}
        onClearFilters={() => {
          list.clearFilters()
          list.clearSearch()
        }}
      />
    )
  } else if (list.viewMode === VIEW_MODES.CARD) {
    content = <ModelCardGrid {...display} />
  }

  return (
    <div data-brand-page='pricing' className='space-y-4'>
      <PricingToolbar
        search={list.searchInput}
        onSearchChange={list.setSearchInput}
        searchShortcut={!signedIn}
        filteredCount={list.filteredModels.length}
        sortBy={list.sortBy}
        onSortChange={list.setSortBy}
        tokenUnit={list.tokenUnit}
        onTokenUnitChange={list.setTokenUnit}
        showRechargePrice={list.showRechargePrice}
        onRechargePriceChange={list.setShowRechargePrice}
        viewMode={list.viewMode}
        onViewModeChange={list.setViewMode}
        filterSections={filterSections}
        filters={list.filters}
        activeFilterCount={list.activeFilterCount}
        onFilterChange={list.setFilter}
        onClearFilters={list.clearFilters}
      />

      {content}

      {selectedModel && (
        <ModelDetailsDrawer
          open
          onOpenChange={(open) => {
            if (!open) setSelectedName(null)
          }}
          model={selectedModel}
          groupRatio={pricing.groupRatio || {}}
          usableGroup={pricing.usableGroup || {}}
          endpointMap={
            (pricing.endpointMap as Record<
              string,
              { path?: string; method?: string }
            >) || {}
          }
          autoGroups={pricing.autoGroups || []}
          priceRate={pricing.priceRate ?? 1}
          usdExchangeRate={pricing.usdExchangeRate ?? 1}
          tokenUnit={list.tokenUnit}
          showRechargePrice={list.showRechargePrice}
        />
      )}
    </div>
  )
}

export function Pricing() {
  const { t } = useTranslation()
  const tabs = useModelTabs()

  return (
    <ConsolePageLayout
      title={t('Model Square')}
      tabs={tabs}
      description={t(
        'Discover curated AI models, compare pricing and capabilities, and choose the right model for every scenario.'
      )}
    >
      <ModelSquare />
    </ConsolePageLayout>
  )
}

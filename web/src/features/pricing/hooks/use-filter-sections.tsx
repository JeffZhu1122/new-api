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
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { getLobeIcon } from '@/lib/lobe-icon'

import {
  FILTER_ALL,
  getEndpointTypeLabels,
  getQuotaTypeLabels,
  QUOTA_TYPES,
  type FilterKey,
} from '../constants'
import { getModelQuotaType, parseTags } from '../lib/filters'
import { MODALITIES, MODALITY_LABEL_KEYS } from '../lib/modalities'
import type { PricingModel, PricingVendor } from '../types'

export type FilterOption = {
  value: string
  label: string
  count?: number
  suffix?: string
  icon?: ReactNode
}

export type FilterSection = {
  key: FilterKey
  title: string
  options: FilterOption[]
}

function formatGroupRatio(ratio: number | undefined): string | undefined {
  if (ratio == null) return undefined
  return `x${Number.isInteger(ratio) ? ratio : Number(ratio.toFixed(3))}`
}

function countModels(
  models: PricingModel[],
  read: (model: PricingModel) => Iterable<string>
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const model of models) {
    for (const value of new Set(read(model))) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
  }
  return counts
}

/**
 * The filters a model list offers, with how many models each choice has.
 * A section without any choice besides "all" is left out.
 */
export function useFilterSections(input: {
  models: PricingModel[]
  vendors: PricingVendor[]
  groups: string[]
  groupRatios?: Record<string, number>
  tags: string[]
}): FilterSection[] {
  const { t } = useTranslation()
  const { models, vendors, groups, groupRatios, tags } = input

  return useMemo(() => {
    const quotaLabels = getQuotaTypeLabels(t)
    const endpointLabels = getEndpointTypeLabels(t)
    const vendorCounts = countModels(models, (model) =>
      model.vendor_name ? [model.vendor_name] : []
    )
    const tagCounts = countModels(models, (model) =>
      parseTags(model.tags).map((tag) => tag.toLowerCase())
    )
    const endpointCounts = countModels(
      models,
      (model) => model.supported_endpoint_types ?? []
    )
    const quotaCounts = countModels(models, (model) => {
      const quotaType = getModelQuotaType(model)
      return quotaType ? [quotaType] : []
    })
    const all = (label: string): FilterOption => ({
      value: FILTER_ALL,
      label,
      count: models.length,
    })
    const modalityOptions = (
      field: 'input_modalities' | 'output_modalities'
    ): FilterOption[] => {
      const counts = countModels(models, (model) => model[field] ?? [])
      return MODALITIES.filter((item) => counts.has(item)).map((item) => ({
        value: item,
        label: t(MODALITY_LABEL_KEYS[item]),
        count: counts.get(item),
      }))
    }

    const sections: FilterSection[] = [
      {
        key: 'vendor',
        title: t('Vendor'),
        options: [
          all(t('All Vendors')),
          ...vendors
            .filter((vendor) => vendorCounts.has(vendor.name))
            .map((vendor) => ({
              value: vendor.name,
              label: vendor.name,
              count: vendorCounts.get(vendor.name),
              icon: vendor.icon ? getLobeIcon(vendor.icon, 14) : undefined,
            })),
        ],
      },
      {
        key: 'group',
        title: t('Groups'),
        options: [
          { value: FILTER_ALL, label: t('All Groups') },
          ...groups.map((group) => ({
            value: group,
            label: group,
            suffix: formatGroupRatio(groupRatios?.[group]),
          })),
        ],
      },
      {
        key: 'inputModality',
        title: t('Input modalities'),
        options: [all(t('All Types')), ...modalityOptions('input_modalities')],
      },
      {
        key: 'outputModality',
        title: t('Output modalities'),
        options: [all(t('All Types')), ...modalityOptions('output_modalities')],
      },
      {
        key: 'quotaType',
        title: t('Pricing Type'),
        options: [
          all(quotaLabels.all),
          ...[QUOTA_TYPES.TOKEN, QUOTA_TYPES.REQUEST, QUOTA_TYPES.TASK].map(
            (value) => ({
              value,
              label: quotaLabels[value],
              count: quotaCounts.get(value) ?? 0,
            })
          ),
        ],
      },
      {
        key: 'endpointType',
        title: t('Endpoint Type'),
        options: [
          all(endpointLabels.all),
          ...Object.entries(endpointLabels)
            .filter(([value]) => endpointCounts.has(value))
            .map(([value, label]) => ({
              value,
              label,
              count: endpointCounts.get(value),
            })),
        ],
      },
      {
        key: 'tag',
        title: t('Model Tags'),
        options: [
          all(t('All Tags')),
          ...tags.map((tag) => ({
            value: tag,
            label: tag,
            count: tagCounts.get(tag.toLowerCase()) ?? 0,
          })),
        ],
      },
    ]
    return sections.filter((section) => section.options.length > 1)
  }, [models, vendors, groups, groupRatios, tags, t])
}

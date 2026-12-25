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
import type { PaginationState } from '@tanstack/react-table'
import { useState } from 'react'

import {
  DataTablePagination,
  DataTableRow,
  DataTableView,
  useDataTable,
} from '@/components/data-table'
import { cn } from '@/lib/utils'

import { DEFAULT_PRICING_PAGE_SIZE } from '../../constants'
import type { StatedSpecs } from '../../lib/catalog-specs'
import type { PricingModel } from '../../types'
import type { ModelPriceCellOptions } from '../model-price-cell'
import { usePricingColumns } from './pricing-columns'

export type PricingTableProps = ModelPriceCellOptions & {
  models: PricingModel[]
  /** Read from the whole catalog, so filtering never adds or drops columns. */
  stated: StatedSpecs
  onModelClick: (modelName: string) => void
}

/** Phones show one column with the price under the name. */
const COLUMN_CLASS_NAMES: Record<string, string> = {
  model_name: 'w-full max-w-0',
  modality: 'hidden lg:table-cell',
  endpoints: 'hidden lg:table-cell',
  price: 'hidden text-right sm:table-cell',
  context_length: 'hidden text-right xl:table-cell',
  release_date: 'hidden text-right xl:table-cell',
}

function getColumnClassName(columnId: string, kind: 'header' | 'cell') {
  return cn(
    'px-4 first:pl-4 last:pr-4 sm:px-5 sm:first:pl-5 sm:last:pr-5',
    kind === 'header'
      ? 'text-muted-foreground h-11 text-xs font-medium'
      : 'py-3.5',
    COLUMN_CLASS_NAMES[columnId]
  )
}

export function PricingTable(props: PricingTableProps) {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: DEFAULT_PRICING_PAGE_SIZE,
  })
  const columns = usePricingColumns(props)
  const { table } = useDataTable({
    data: props.models,
    columns,
    pageCount: Math.ceil(props.models.length / pagination.pageSize),
    pagination,
    onPaginationChange: setPagination,
    manualPagination: false,
    withFilteredRowModel: false,
    withSortedRowModel: false,
    withFacetedRowModel: false,
    enableSorting: false,
  })

  return (
    <div className='space-y-4'>
      <DataTableView
        table={table}
        containerClassName='rounded-xl bg-card'
        tableHeaderRowClassName='hover:bg-transparent'
        getColumnClassName={getColumnClassName}
        renderRow={(row) => (
          <DataTableRow
            key={row.id}
            row={row}
            className='hover:bg-muted/40 cursor-pointer border-0 transition-colors'
            getColumnClassName={getColumnClassName}
            cellRenderColumns={columns}
            onClick={() => props.onModelClick(row.original.model_name)}
          />
        )}
      />
      <DataTablePagination table={table} />
    </div>
  )
}

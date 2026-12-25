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
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from 'i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getStatedSpecs, isRecentRelease } from '../../../lib/catalog-specs'
import { formatDiscount } from '../../../lib/discount'
import type { PricingModel } from '../../../types'
import { PricingTable } from '../pricing-table'

function model(overrides: Partial<PricingModel> = {}): PricingModel {
  return {
    id: 1,
    model_name: 'example-model',
    quota_type: 0,
    model_ratio: 1,
    completion_ratio: 5,
    enable_groups: ['default'],
    group_ratio: { default: 1 },
    ...overrides,
  }
}

function renderTable(
  models: PricingModel[],
  options: Partial<Parameters<typeof PricingTable>[0]> = {}
) {
  const onModelClick = vi.fn()
  render(
    <PricingTable
      models={models}
      stated={getStatedSpecs(models)}
      onModelClick={onModelClick}
      {...options}
    />
  )
  return { onModelClick }
}

/** The price cell; the name cell repeats the price for phones. */
function priceCell(name: string): HTMLElement {
  const row = screen.getByRole('button', { name }).closest('tr')
  const cell = row?.querySelector<HTMLElement>('[data-column-id="price"]')
  if (!cell) throw new Error(`Missing price cell of ${name}`)
  return cell
}

function headers() {
  return screen.getAllByRole('columnheader').map((cell) => cell.textContent)
}

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('model square list', () => {
  it('shows the specs the catalog states and a dash where one model lacks them', () => {
    renderTable([
      model({
        vendor_name: 'Example Lab',
        context_length: 1_000_000,
        release_date: '2026-04',
        input_modalities: ['image', 'text'],
        output_modalities: ['text'],
      }),
      model({ id: 2, model_name: 'bare-model' }),
    ])

    expect(headers()).toEqual([
      'Model',
      'Modality',
      'Price',
      'Context',
      'Release date',
    ])
    const [, stated, bare] = screen.getAllByRole('row')
    expect(within(stated).getByText('Example Lab')).toBeVisible()
    expect(within(stated).getByText('1,000,000')).toBeInTheDocument()
    expect(within(stated).getByText('2026-04')).toBeInTheDocument()
    expect(
      within(stated).getAllByRole('img', { name: 'Text, Image → Text' })
    ).not.toHaveLength(0)
    expect(within(bare).getAllByText('—')).toHaveLength(3)
  })

  it('leaves out columns the whole catalog has no data for and lists endpoint types instead', () => {
    renderTable([
      model({ supported_endpoint_types: ['openai', 'openai-response'] }),
    ])

    expect(headers()).toEqual(['Model', 'Endpoint Type', 'Price'])
    expect(screen.getByText('Chat · Response')).toBeInTheDocument()
  })

  it('strikes the standard price through beside the discount of a cheaper group', () => {
    renderTable([
      model({ group_ratio: { default: 0.15 } }),
      model({ id: 2, model_name: 'full-price' }),
    ])

    const cheap = priceCell('example-model')
    expect(cheap.querySelector('s')).toHaveTextContent(
      'Standard price: Input $2 / Output $10 /1M'
    )
    expect(cheap).toHaveTextContent('Input $0.3 / Output $1.5 /1M')
    expect(cheap).toHaveTextContent('85% off')

    const full = priceCell('full-price')
    expect(full.querySelector('s')).toBeNull()
    expect(full).not.toHaveTextContent('off')
  })

  it('discounts per-request and tiered expression prices the same way', () => {
    renderTable([
      model({
        model_name: 'image',
        quota_type: 1,
        model_price: 0.04,
        group_ratio: { default: 0.5 },
      }),
      model({
        id: 2,
        model_name: 'tiered',
        group_ratio: { default: 0.5 },
        billing_mode: 'tiered_expr',
        billing_expr:
          'len <= 200000 ? tier("base", p * 2 + c * 12) : tier("long", p * 4 + c * 18)',
      }),
    ])

    expect(priceCell('image').querySelector('s')).toHaveTextContent(
      '$0.04 /request'
    )
    expect(priceCell('image')).toHaveTextContent('$0.02 /request50% off')
    expect(priceCell('tiered').querySelector('s')).toHaveTextContent(
      'Input $2 / Output $12 /1M'
    )
    expect(priceCell('tiered')).toHaveTextContent('Input $1 / Output $6 /1M')
    expect(priceCell('tiered')).toHaveTextContent('2 tiers')
  })

  it('counts the recharge rate into the discount', () => {
    renderTable([model()], {
      showRechargePrice: true,
      priceRate: 2,
      usdExchangeRate: 8,
    })
    expect(priceCell('example-model')).toHaveTextContent('75% off')
  })

  it('marks models released within 30 days as new', () => {
    const now = new Date('2026-12-24T12:00:00')
    expect(isRecentRelease('2026-12-21', now)).toBe(true)
    expect(isRecentRelease('2026-12', now)).toBe(true)
    expect(isRecentRelease('2026-11-20', now)).toBe(false)
    expect(isRecentRelease('', now)).toBe(false)
    expect(isRecentRelease('soon', now)).toBe(false)
  })

  it('opens the details once from the row and from the keyboard', async () => {
    const user = userEvent.setup()
    const { onModelClick } = renderTable([model()])

    await user.click(priceCell('example-model'))
    expect(onModelClick).toHaveBeenCalledTimes(1)

    screen.getByRole('button', { name: 'example-model' }).focus()
    await user.keyboard('{Enter}')
    expect(onModelClick).toHaveBeenCalledTimes(2)
    expect(onModelClick).toHaveBeenLastCalledWith('example-model')
  })
})

describe('discount wording', () => {
  it.each([
    ['zhCN', 0.15, '1.5'],
    ['zhTW', 0.8, '8'],
    // Rounding must not announce ten tenths of a price as a discount.
    ['zhCN', 0.994, '9.9'],
    ['en', 0.15, '85%'],
    ['fr', 0.15, '85%'],
    ['ja', 0.5, '50%'],
    ['ru', 0.994, '1%'],
    ['vi', 0.75, '25%'],
    ['not a language', 0.5, '50%'],
    ['en', 1, ''],
    ['en', 1.5, ''],
    ['en', 0, ''],
    ['en', Number.NaN, ''],
  ])(
    'in %s a price at %d of the standard reads "%s"',
    (language, ratio, text) => {
      expect(formatDiscount(ratio, language)).toBe(text)
    }
  )
})

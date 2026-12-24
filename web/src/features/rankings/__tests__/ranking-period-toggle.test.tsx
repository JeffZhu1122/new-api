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
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { RankingPeriodToggle } from '../components/ranking-period-toggle'

it('presses only the active period and reports a new one on click', async () => {
  const user = userEvent.setup()
  const onPeriodChange = vi.fn()
  render(<RankingPeriodToggle period='week' onPeriodChange={onPeriodChange} />)
  const week = screen.getByRole('button', { name: 'Week' })
  const month = screen.getByRole('button', { name: 'Month' })
  expect(week).toHaveAttribute('aria-pressed', 'true')
  expect(month).toHaveAttribute('aria-pressed', 'false')

  // One period is always selected, so pressing it again changes nothing.
  await user.click(week)
  expect(onPeriodChange).not.toHaveBeenCalled()

  await user.click(month)
  expect(onPeriodChange).toHaveBeenCalledWith('month')
})

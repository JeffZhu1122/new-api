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
import dayjs from 'dayjs'

import type { PricingModel } from '../types'

const RECENT_DAYS = 30

/** Whether a release date (YYYY-MM-DD or YYYY-MM) is at most 30 days old. */
export function isRecentRelease(
  releaseDate: string | undefined,
  now: Date = new Date()
): boolean {
  if (!releaseDate) return false
  const released = dayjs(releaseDate)
  return released.isValid() && dayjs(now).diff(released, 'day') <= RECENT_DAYS
}

/** Catalog facts at least one listed model states; the rest get no column. */
export type StatedSpecs = {
  modalities: boolean
  contextLength: boolean
  releaseDate: boolean
}

export function getStatedSpecs(models: PricingModel[]): StatedSpecs {
  return {
    modalities: models.some(
      (model) =>
        !!model.input_modalities?.length || !!model.output_modalities?.length
    ),
    contextLength: models.some((model) => !!model.context_length),
    releaseDate: models.some((model) => !!model.release_date),
  }
}

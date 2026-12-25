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
import {
  ArrowRight,
  AudioLines,
  FileText,
  Image,
  Type,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { MODALITIES, MODALITY_LABEL_KEYS } from '../../lib/modalities'
import type { Modality } from '../../types'

const MODALITY_ICONS: Record<Modality, LucideIcon> = {
  text: Type,
  image: Image,
  audio: AudioLines,
  video: Video,
  file: FileText,
}

/** What a model takes and returns, as icons: input kinds, arrow, output kinds. */
export function ModalityBadge(props: {
  input?: Modality[]
  output?: Modality[]
}) {
  const { t } = useTranslation()
  const input = MODALITIES.filter((item) => props.input?.includes(item))
  const output = MODALITIES.filter((item) => props.output?.includes(item))
  if (input.length === 0 && output.length === 0) {
    return <span className='text-muted-foreground'>—</span>
  }

  const names = (items: Modality[]) =>
    items.map((item) => t(MODALITY_LABEL_KEYS[item])).join(', ') || '—'
  const label = `${names(input)} → ${names(output)}`
  const icons = (items: Modality[]) =>
    items.map((item) => {
      const Icon = MODALITY_ICONS[item]
      return <Icon key={item} className='size-3.5' aria-hidden='true' />
    })

  return (
    <span
      role='img'
      aria-label={label}
      title={label}
      className='bg-muted/60 text-muted-foreground inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5'
    >
      {icons(input)}
      <ArrowRight className='size-3 opacity-60' aria-hidden='true' />
      {icons(output)}
    </span>
  )
}

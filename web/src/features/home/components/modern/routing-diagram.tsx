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

import { MODERN_ACCENT_HEX } from '../../constants'

// Open models only: outside mainland China first, then mainland China.
const SOURCES = ['Llama', 'Mistral', 'Gemma', 'gpt-oss', 'DeepSeek', 'Qwen']
const HUB = { x: 430, y: 150, width: 150, height: 76 }
const APP = { x: 790, y: 122, width: 180, height: 56 }

type RoutingDiagramProps = {
  systemName: string
}

/**
 * Line drawing of many upstream model families converging on this gateway
 * and leaving as one stream towards the caller's application.
 */
export function RoutingDiagram(props: RoutingDiagramProps) {
  const { t } = useTranslation()
  const hubLeft = HUB.x
  const hubRight = HUB.x + HUB.width
  const name =
    props.systemName.length > 16
      ? `${props.systemName.slice(0, 15)}…`
      : props.systemName

  return (
    <svg
      viewBox='0 0 1000 300'
      role='img'
      aria-label={t('Open models routed through one gateway to your app')}
      className='h-auto w-full text-(--home-ink)'
    >
      {SOURCES.map((source, index) => {
        const y = 40 + index * 44
        const color = MODERN_ACCENT_HEX[index % MODERN_ACCENT_HEX.length]
        return (
          <g key={source}>
            <rect x={40} y={y - 8} width={16} height={16} fill={color} />
            <text
              x={68}
              y={y + 5}
              className='fill-current font-mono text-[14px]'
            >
              {source}
            </text>
            <path
              d={`M170 ${y} C 300 ${y}, 320 ${HUB.y}, ${hubLeft} ${HUB.y}`}
              fill='none'
              stroke={color}
              strokeWidth={1.6}
            />
          </g>
        )
      })}

      <rect
        x={HUB.x}
        y={HUB.y - HUB.height / 2}
        width={HUB.width}
        height={HUB.height}
        rx={8}
        className='fill-current'
      />
      <text
        x={HUB.x + HUB.width / 2}
        y={HUB.y - 4}
        textAnchor='middle'
        className='fill-(--home-paper) text-[15px] font-semibold'
      >
        {name}
      </text>
      <text
        x={HUB.x + HUB.width / 2}
        y={HUB.y + 18}
        textAnchor='middle'
        className='fill-(--home-paper) font-mono text-[12px] opacity-70'
      >
        /v1
      </text>

      <line
        x1={hubRight}
        y1={HUB.y}
        x2={APP.x}
        y2={HUB.y}
        stroke='currentColor'
        strokeWidth={1.6}
      />
      {MODERN_ACCENT_HEX.map((color, index) => (
        <rect
          key={color}
          x={hubRight + 24 + index * 30}
          y={HUB.y - 14}
          width={10}
          height={10}
          fill={color}
        />
      ))}

      <rect
        x={APP.x}
        y={APP.y}
        width={APP.width}
        height={APP.height}
        rx={8}
        fill='none'
        stroke='currentColor'
        strokeWidth={1.6}
      />
      <text
        x={APP.x + APP.width / 2}
        y={APP.y + APP.height / 2 + 5}
        textAnchor='middle'
        className='fill-current font-mono text-[14px]'
      >
        {t('Your app')}
      </text>
    </svg>
  )
}

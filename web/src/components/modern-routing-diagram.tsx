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

/** Colours of the request tokens, one per open model family. */
const TOKEN_COLORS = [
  '#d9534f',
  '#ea8a00',
  '#f0b62a',
  '#8fcf1f',
  '#7dcf9c',
  '#1c97c1',
] as const

// Open models only: outside mainland China first, then mainland China.
const SOURCES = ['Llama', 'Mistral', 'Gemma', 'gpt-oss', 'DeepSeek', 'Qwen']
const SOURCE_X = 40
const HUB = { x: 400, y: 112, width: 150, height: 76 }
const METER = { x: 640, y: 128, width: 80, height: 44 }
const APP = { x: 800, y: 122, width: 170, height: 56 }
const LINE_Y = 150

/** Numbered markers above each stage, matching the legend under the card. */
const STAGES = [
  { x: SOURCE_X + 52, top: 32 },
  { x: HUB.x + HUB.width / 2, top: HUB.y },
  { x: METER.x + METER.width / 2, top: METER.y },
  { x: APP.x + APP.width / 2, top: APP.y },
] as const

type ModernRoutingDiagramProps = {
  systemName: string
}

/**
 * Line drawing of the modern style: open model families flow into this
 * gateway, pass a meter and leave as one stream for the caller's app. It
 * draws in the current ink, so it reads on paper and on a dark card. With
 * motion allowed, tokens run along each line, the hub pings and the tokens
 * on the outgoing line bob in turn (modern.css).
 */
export function ModernRoutingDiagram(props: ModernRoutingDiagramProps) {
  const { t } = useTranslation()
  const name =
    props.systemName.length > 16
      ? `${props.systemName.slice(0, 15)}…`
      : props.systemName

  return (
    <svg
      viewBox='0 0 1000 290'
      role='img'
      aria-label={t('Open models routed through one gateway to your app')}
      className='h-auto w-full overflow-visible text-(--home-ink)'
    >
      {STAGES.map((stage, index) => (
        <g key={stage.x}>
          <line
            x1={stage.x}
            x2={stage.x}
            y1={stage.top - 30}
            y2={stage.top - 4}
            stroke='currentColor'
            strokeOpacity={0.4}
            strokeWidth={1}
          />
          <circle
            cx={stage.x}
            cy={stage.top - 38}
            r={9}
            className='fill-(--home-paper)'
            stroke='currentColor'
            strokeWidth={1.2}
          />
          <text
            x={stage.x}
            y={stage.top - 34.5}
            textAnchor='middle'
            className='fill-current font-mono text-[10px]'
          >
            {index + 1}
          </text>
        </g>
      ))}

      {SOURCES.map((source, index) => {
        const y = 52 + index * 40
        const color = TOKEN_COLORS[index % TOKEN_COLORS.length]
        const path = `M170 ${y} C 290 ${y}, 300 ${LINE_Y}, ${HUB.x} ${LINE_Y}`
        return (
          <g key={source}>
            <rect
              x={SOURCE_X}
              y={y - 7}
              width={14}
              height={14}
              rx={2}
              fill={color}
            />
            <text
              x={SOURCE_X + 26}
              y={y + 5}
              className='fill-current font-mono text-[14px]'
            >
              {source}
            </text>
            <path
              d={path}
              fill='none'
              stroke='currentColor'
              strokeOpacity={0.28}
              strokeWidth={1.2}
            />
            <path
              d={path}
              pathLength={120}
              fill='none'
              stroke={color}
              strokeWidth={3}
              strokeLinecap='round'
              className='modern-flow'
              style={{ animationDelay: `${index * 0.45}s` }}
            />
          </g>
        )
      })}

      <rect
        x={HUB.x}
        y={HUB.y}
        width={HUB.width}
        height={HUB.height}
        rx={10}
        fill='none'
        stroke='currentColor'
        strokeWidth={1.2}
        className='modern-ping opacity-0'
      />
      <rect
        x={HUB.x}
        y={HUB.y}
        width={HUB.width}
        height={HUB.height}
        rx={10}
        className='fill-current'
      />
      <text
        x={HUB.x + HUB.width / 2}
        y={LINE_Y - 4}
        textAnchor='middle'
        className='fill-(--home-paper) text-[15px] font-semibold'
      >
        {name}
      </text>
      <text
        x={HUB.x + HUB.width / 2}
        y={LINE_Y + 17}
        textAnchor='middle'
        className='fill-(--home-paper) font-mono text-[12px] opacity-70'
      >
        /v1
      </text>

      <line
        x1={HUB.x + HUB.width}
        x2={APP.x}
        y1={LINE_Y}
        y2={LINE_Y}
        stroke='currentColor'
        strokeOpacity={0.5}
        strokeWidth={1.2}
      />
      <line
        x1={HUB.x + HUB.width}
        x2={APP.x}
        y1={LINE_Y}
        y2={LINE_Y}
        pathLength={120}
        stroke='currentColor'
        strokeWidth={3}
        strokeLinecap='round'
        className='modern-flow [--flow-t:2.4s]'
      />

      <rect
        x={METER.x}
        y={METER.y}
        width={METER.width}
        height={METER.height}
        rx={8}
        className='fill-(--home-paper)'
        stroke='currentColor'
        strokeWidth={1.2}
      />
      {[10, 16, 22, 28].map((height, index) => (
        <rect
          key={height}
          x={METER.x + 18 + index * 12}
          y={METER.y + METER.height - 8 - height}
          width={6}
          height={height}
          rx={1}
          className='fill-current'
          opacity={0.35 + index * 0.2}
        />
      ))}

      {TOKEN_COLORS.map((color, index) => {
        const x =
          index < 3
            ? HUB.x + HUB.width + 18 + index * 24
            : METER.x + METER.width + 12 + (index - 3) * 22
        return (
          <rect
            key={color}
            x={x}
            y={LINE_Y - 5}
            width={10}
            height={10}
            rx={2}
            fill={color}
            className='modern-packet'
            style={{ animationDelay: `${index * 0.18}s` }}
          />
        )
      })}

      <rect
        x={APP.x}
        y={APP.y}
        width={APP.width}
        height={APP.height}
        rx={10}
        className='fill-(--home-paper)'
        stroke='currentColor'
        strokeWidth={1.2}
      />
      <text
        x={APP.x + APP.width / 2}
        y={LINE_Y + 5}
        textAnchor='middle'
        className='fill-current font-mono text-[14px]'
      >
        {t('Your app')}
      </text>
    </svg>
  )
}

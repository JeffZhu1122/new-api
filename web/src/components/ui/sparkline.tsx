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
const WIDTH = 100
const HEIGHT = 24
// Keeps the stroke inside the picture at the highest and lowest point.
const INSET = 2

/**
 * How a number moved, as a bare line beside it. The label says in words what
 * the line shows; with nothing to show the line is flat and dashed.
 */
export function Sparkline(props: {
  values: number[]
  label: string
  className?: string
}) {
  const peak = Math.max(0, ...props.values)
  const last = Math.max(1, props.values.length - 1)
  const points = props.values
    .map((value, index) => {
      const height = peak > 0 ? value / peak : 0
      const x = (index / last) * WIDTH
      const y = HEIGHT - INSET - height * (HEIGHT - 2 * INSET)
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')

  return (
    <svg
      role='img'
      aria-label={props.label}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio='none'
      className={props.className}
    >
      <title>{props.label}</title>
      <polyline
        points={points}
        fill='none'
        stroke='currentColor'
        strokeWidth={1.5}
        strokeLinejoin='round'
        strokeDasharray={peak > 0 ? undefined : '3 3'}
        vectorEffect='non-scaling-stroke'
      />
    </svg>
  )
}

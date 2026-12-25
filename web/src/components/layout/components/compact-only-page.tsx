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
import { Navigate, type LinkProps } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { usePageLayout } from '@/context/page-layout-provider'

/**
 * Frame of a page only the compact layout has. In the classic layout the
 * content lives elsewhere, and old links and payment returns lead there.
 */
export function CompactOnlyPage(props: {
  classic: Pick<LinkProps, 'to' | 'search'>
  children: ReactNode
}) {
  if (usePageLayout() === 'classic') {
    return (
      <Navigate to={props.classic.to} search={props.classic.search} replace />
    )
  }
  return props.children
}

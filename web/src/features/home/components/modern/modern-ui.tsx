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
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { MODERN_ACCENTS } from '../../constants'
import { INK_ACTION_CLASS, LINE_ACTION_CLASS } from './modern-theme'

type EyebrowProps = {
  accent: number
  children: ReactNode
  className?: string
}

/** Small upper-case label with a coloured square, used above section titles. */
export function Eyebrow(props: EyebrowProps) {
  return (
    <p
      className={cn(
        'flex items-center gap-2 font-mono text-xs tracking-[0.14em] text-(--home-ink) uppercase',
        props.className
      )}
    >
      <span
        aria-hidden='true'
        className={cn(
          'size-2 shrink-0',
          MODERN_ACCENTS[props.accent % MODERN_ACCENTS.length]
        )}
      />
      {props.children}
    </p>
  )
}

type ModernActionsProps = {
  isAuthenticated: boolean
}

/** Primary and pricing actions shared by the hero and the closing panel. */
export function ModernActions(props: ModernActionsProps) {
  const { t } = useTranslation()
  return (
    <div className='flex flex-wrap items-center gap-3'>
      {props.isAuthenticated ? (
        <Button className={INK_ACTION_CLASS} render={<Link to='/dashboard' />}>
          {t('Go to Dashboard')}
          <ArrowRight className='size-4' aria-hidden='true' />
        </Button>
      ) : (
        <Button className={INK_ACTION_CLASS} render={<Link to='/sign-up' />}>
          {t('Get Started')}
          <ArrowRight className='size-4' aria-hidden='true' />
        </Button>
      )}
      <Button className={LINE_ACTION_CLASS} render={<Link to='/pricing' />}>
        {t('View Pricing')}
      </Button>
    </div>
  )
}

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

import {
  ARROW_LINK_CLASS,
  INK_PILL_CLASS,
  LIGHT_PILL_CLASS,
  SMOKE_PILL_CLASS,
} from './modern-theme'

type EyebrowProps = {
  children: ReactNode
  className?: string
}

/** Small upper-case label behind a square, used above titles. */
export function Eyebrow(props: EyebrowProps) {
  return (
    <p
      className={cn(
        'flex items-center gap-2.5 font-(family-name:--home-display) text-[12.5px] font-medium tracking-[0.08em] text-(--home-ink) uppercase',
        props.className
      )}
    >
      <span aria-hidden='true' className='size-1.5 shrink-0 bg-current' />
      {props.children}
    </p>
  )
}

type SectionTitleProps = {
  eyebrow: string
  title: string
  className?: string
}

/** Label and large title that open every section. */
export function SectionTitle(props: SectionTitleProps) {
  return (
    <div className={props.className}>
      <Eyebrow>{props.eyebrow}</Eyebrow>
      <h2 className='modern-display mt-5 text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.04] text-balance'>
        {props.title}
      </h2>
    </div>
  )
}

type ArrowLinkProps = {
  to: string
  children: ReactNode
}

/** Secondary action on paper: text with an arrow that nudges on hover. */
export function ArrowLink(props: ArrowLinkProps) {
  return (
    <Link to={props.to} className={ARROW_LINK_CLASS}>
      {props.children}
      <ArrowRight
        className='size-4 transition-transform duration-300 group-hover:translate-x-0.5'
        aria-hidden='true'
      />
    </Link>
  )
}

type ModernActionsProps = {
  isAuthenticated: boolean
  /** `night` on a dark card: white and smoked pills. */
  tone: 'paper' | 'night'
}

/** Start (or console) and pricing actions shared by the page's cards. */
export function ModernActions(props: ModernActionsProps) {
  const { t } = useTranslation()
  const night = props.tone === 'night'
  const start = props.isAuthenticated
    ? { to: '/dashboard', label: t('Go to Dashboard') }
    : { to: '/sign-up', label: t('Get Started') }

  return (
    <div className='flex flex-wrap items-center gap-3'>
      <Button
        className={night ? LIGHT_PILL_CLASS : INK_PILL_CLASS}
        render={<Link to={start.to} />}
      >
        {start.label}
      </Button>
      <Button
        className={night ? SMOKE_PILL_CLASS : cn(ARROW_LINK_CLASS, 'h-11 px-3')}
        variant={night ? 'default' : 'ghost'}
        render={<Link to='/pricing' />}
      >
        {t('View Pricing')}
        {!night && <ArrowRight className='size-4' aria-hidden='true' />}
      </Button>
    </div>
  )
}

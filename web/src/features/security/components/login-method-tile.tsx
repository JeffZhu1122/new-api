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
import { Check, Plus, type LucideIcon } from 'lucide-react'
import type { ElementType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type LoginMethodTileProps = {
  icon: ElementType
  label: string
  bound: boolean
  /** The account linked, such as an email address. */
  detail?: string
  disabled: boolean
  onBind: () => void
  /** What can be done with a linked account. */
  action?: { label: string; icon: LucideIcon; onClick: () => void }
}

const TILE_CLASS =
  'flex h-full w-full flex-col items-center justify-center gap-2.5 rounded-xl border px-3 py-5 text-center'

/**
 * One way to sign in. An unlinked one is a button that links it; a linked one
 * keeps its action in the corner, so a stray click changes nothing.
 */
export function LoginMethodTile(props: LoginMethodTileProps) {
  const { t } = useTranslation()

  if (!props.bound) {
    return (
      <li>
        <button
          type='button'
          aria-label={t('Link {{provider}}', { provider: props.label })}
          disabled={props.disabled}
          onClick={props.onBind}
          className={cn(
            TILE_CLASS,
            'text-muted-foreground hover:border-foreground/40 hover:bg-muted/40 hover:text-foreground focus-visible:ring-ring/50 cursor-pointer border-dashed transition-colors outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50'
          )}
        >
          <TileBody
            icon={props.icon}
            label={props.label}
            detail={t('Not linked')}
            badge={
              <span className='bg-card grid size-5 place-items-center rounded-full border'>
                <Plus className='size-3' aria-hidden='true' />
              </span>
            }
          />
        </button>
      </li>
    )
  }

  return (
    <li className='relative'>
      <div className={TILE_CLASS}>
        <TileBody
          icon={props.icon}
          label={props.label}
          detail={props.detail || t('Bound')}
          badge={
            <span className='bg-foreground text-background grid size-5 place-items-center rounded-full'>
              <Check className='size-3' aria-hidden='true' />
              <span className='sr-only'>{t('Bound')}</span>
            </span>
          }
        />
      </div>
      {props.action && (
        <Button
          type='button'
          variant='ghost'
          size='icon-sm'
          className='text-muted-foreground absolute end-1.5 top-1.5'
          aria-label={`${props.action.label} ${props.label}`}
          title={props.action.label}
          disabled={props.disabled}
          onClick={props.action.onClick}
        >
          <props.action.icon />
        </Button>
      )}
    </li>
  )
}

function TileBody(props: {
  icon: LoginMethodTileProps['icon']
  label: string
  detail: string
  badge: ReactNode
}) {
  return (
    <>
      <span className='bg-muted relative grid size-12 place-items-center rounded-xl'>
        <props.icon className='size-5.5' />
        <span className='absolute -end-1.5 -bottom-1.5'>{props.badge}</span>
      </span>
      <span className='w-full space-y-0.5'>
        <span
          className='block truncate text-sm font-medium'
          title={props.label}
        >
          {props.label}
        </span>
        <span
          className='text-muted-foreground block truncate text-xs'
          title={props.detail}
        >
          {props.detail}
        </span>
      </span>
    </>
  )
}

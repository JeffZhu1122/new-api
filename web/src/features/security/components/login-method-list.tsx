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
import type { LucideIcon } from 'lucide-react'
import type { ElementType } from 'react'
import { useTranslation } from 'react-i18next'

import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** One way to sign in and what can be done with it. */
export type LoginMethod = {
  key: string
  icon: ElementType
  label: string
  bound: boolean
  /** The account linked, such as an email address. */
  detail?: string
  onBind: () => void
  /** What can be done with a linked account. */
  action?: {
    label: string
    icon: LucideIcon
    destructive?: boolean
    onClick: () => void
  }
}

/** Login methods of the classic layout: small rows, each with its button. */
export function LoginMethodList(props: {
  methods: LoginMethod[]
  disabled: boolean
}) {
  const { t } = useTranslation()
  return (
    <ul
      aria-label={t('Account Bindings')}
      className='grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
    >
      {props.methods.map((method) => {
        const action = method.bound ? method.action : undefined
        const destructive = action?.destructive === true
        let actionLabel = t('Bind')
        if (method.bound) actionLabel = action?.label ?? t('Bound')
        return (
          <li
            key={method.key}
            className='flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-2'
          >
            <div className='flex min-w-0 items-center gap-2'>
              <div className='bg-muted shrink-0 rounded-md p-1.5'>
                <method.icon className='h-4 w-4' />
              </div>
              <div className='min-w-0'>
                <div className='flex items-center gap-1.5'>
                  <p
                    className='truncate text-sm font-medium'
                    title={method.label}
                  >
                    {method.label}
                  </p>
                  {method.bound && (
                    <StatusBadge
                      label={t('Bound')}
                      variant='success'
                      copyable={false}
                    />
                  )}
                </div>
                <p className='text-muted-foreground truncate text-xs'>
                  {method.detail ||
                    (method.bound ? t('Bound') : t('Not bound'))}
                </p>
              </div>
            </div>
            <Button
              variant={destructive ? 'ghost' : 'outline'}
              size='sm'
              className={cn(
                'h-7 shrink-0 px-2.5 text-xs',
                destructive && 'text-destructive'
              )}
              onClick={action?.onClick ?? method.onBind}
              disabled={props.disabled || (method.bound && !action)}
            >
              {destructive && action && (
                <action.icon className='mr-1 h-3 w-3' />
              )}
              {actionLabel}
            </Button>
          </li>
        )
      })}
    </ul>
  )
}

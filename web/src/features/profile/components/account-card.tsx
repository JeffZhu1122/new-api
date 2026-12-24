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
import {
  ActivitySquare,
  ChartNoAxesColumn,
  ChevronRight,
  Pencil,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Figure } from '@/components/ui/figure'
import { IconBadge } from '@/components/ui/icon-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Sparkline } from '@/components/ui/sparkline'
import { useUserOverview } from '@/features/dashboard/hooks/use-user-overview'
import { buildTrendBuckets } from '@/features/dashboard/lib/overview'
import { toIntlLocale } from '@/i18n/languages'
import { getUserAvatarFallback, getUserAvatarStyle } from '@/lib/avatar'
import { formatNumber, formatQuota } from '@/lib/format'
import { getRoleLabel } from '@/lib/roles'
import { cn } from '@/lib/utils'

import type { AccountProtection } from '../hooks/use-account-protection'
import { getDisplayName } from '../lib'
import type { UpdateUserRequest, UserProfile } from '../types'
import { DisplayNameDialog } from './display-name-dialog'

/** Who is signed in, how well the account is protected, and its totals. */
export function AccountCard(props: {
  profile: UserProfile
  protection: AccountProtection | undefined
  showsSecurity: boolean
  onSave: (data: UpdateUserRequest) => Promise<boolean>
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const { profile } = props
  const displayName = getDisplayName(profile)
  const avatarName = profile.username || displayName

  return (
    <div className='brand-surface overflow-hidden rounded-2xl'>
      <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-4 sm:p-6'>
        <div className='flex min-w-0 items-center gap-4 sm:gap-5'>
          <Avatar className='size-14 rounded-xl after:rounded-xl sm:size-18'>
            <AvatarFallback
              className='rounded-xl text-xl font-semibold text-white sm:text-2xl'
              style={getUserAvatarStyle(avatarName)}
            >
              {getUserAvatarFallback(avatarName)}
            </AvatarFallback>
          </Avatar>
          <div className='min-w-0 space-y-1'>
            <div className='flex min-w-0 items-center gap-1.5'>
              <h3 className='font-display truncate text-xl font-semibold tracking-tight sm:text-2xl'>
                {displayName}
              </h3>
              <Button
                variant='ghost'
                size='icon-sm'
                aria-label={t('Edit display name')}
                title={t('Edit display name')}
                onClick={() => setEditing(true)}
              >
                <Pencil className='text-muted-foreground' />
              </Button>
            </div>
            <div className='text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm'>
              <span className='break-all'>@{profile.username}</span>
              <span>{getRoleLabel(profile.role)}</span>
              <span className='flex items-center gap-0.5 tabular-nums'>
                ID {profile.id}
                <CopyButton
                  value={String(profile.id)}
                  className='size-6'
                  iconClassName='size-3'
                  aria-label={t('Copy user ID')}
                />
              </span>
              <span className='break-all'>{profile.group}</span>
            </div>
          </div>
        </div>
        {props.showsSecurity && (
          <ProtectionLink protection={props.protection} />
        )}
      </div>
      <AccountTotals profile={profile} />
      <DisplayNameDialog
        open={editing}
        onOpenChange={setEditing}
        displayName={profile.display_name}
        onSave={props.onSave}
      />
    </div>
  )
}

/** Ways of protecting the account, the ones set up filled in. */
function ProtectionLink(props: { protection: AccountProtection | undefined }) {
  const { t } = useTranslation()
  const { protection } = props
  if (!protection) {
    return <Skeleton className='h-19 w-full rounded-xl sm:w-60' />
  }
  const total = protection.items.length

  return (
    <Link
      to='/security'
      className='hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full items-center gap-3.5 rounded-xl border p-3 transition-colors outline-none focus-visible:ring-3 sm:w-auto'
    >
      <span className='relative grid size-13 shrink-0 place-items-center'>
        <ProgressRing
          value={protection.done / total}
          className={cn(
            'absolute inset-0 size-full',
            protection.needsAttention ? 'text-warning' : 'text-success'
          )}
        />
        <span className='text-xs font-semibold tabular-nums'>
          {protection.done}/{total}
        </span>
      </span>
      <span className='min-w-0 space-y-1.5'>
        <span className='flex items-center gap-0.5 text-sm font-semibold'>
          {t('Account security')}
          <ChevronRight
            className='text-muted-foreground size-4'
            aria-hidden='true'
          />
        </span>
        <span className='flex gap-1.5'>
          {protection.items.map((item) => {
            const state = `${t(item.labelKey)}: ${
              item.done ? t('Set up') : t('Not set up')
            }`
            return (
              <span
                key={item.id}
                title={state}
                className={cn(
                  'grid size-6 place-items-center rounded-md',
                  item.done
                    ? 'bg-foreground text-background'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <item.icon className='size-3.5' aria-hidden='true' />
                <span className='sr-only'>{state}</span>
              </span>
            )
          })}
        </span>
      </span>
    </Link>
  )
}

function ProgressRing(props: { value: number; className?: string }) {
  return (
    <svg
      viewBox='0 0 36 36'
      fill='none'
      strokeWidth={3}
      className={cn('-rotate-90', props.className)}
      aria-hidden='true'
    >
      <circle cx={18} cy={18} r={16} className='stroke-muted' />
      {props.value > 0 && (
        <circle
          cx={18}
          cy={18}
          r={16}
          stroke='currentColor'
          strokeLinecap='round'
          pathLength={100}
          strokeDasharray={`${props.value * 100} 100`}
        />
      )}
    </svg>
  )
}

function AccountTotals(props: { profile: UserProfile }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { data } = useUserOverview('24h')
  // Sites that do not collect usage by hour have no trend to draw.
  const usage = data?.overview?.usage
  const buckets = usage && buildTrendBuckets(usage.trend, data.period)

  return (
    <div className='grid grid-cols-3 divide-x border-t'>
      <Total
        icon={Wallet}
        label={t('Current Balance')}
        value={formatQuota(props.profile.quota)}
      />
      <Total
        icon={ChartNoAxesColumn}
        label={t('Total Usage')}
        value={formatQuota(props.profile.used_quota)}
        trend={
          buckets && (
            <DayTrend
              values={buckets.map((bucket) => bucket.quota)}
              total={formatQuota(usage.total.quota)}
            />
          )
        }
      />
      <Total
        icon={ActivitySquare}
        label={t('API Requests')}
        value={formatNumber(props.profile.request_count, locale)}
        trend={
          buckets && (
            <DayTrend
              values={buckets.map((bucket) => bucket.count)}
              total={formatNumber(usage.total.count, locale)}
            />
          )
        }
      />
    </div>
  )
}

function Total(props: {
  icon: LucideIcon
  label: string
  value: string
  trend?: ReactNode
}) {
  return (
    <div className='flex min-w-0 px-3 py-4 sm:px-6 lg:items-center lg:pe-5'>
      <IconBadge size='lg' className='max-lg:hidden'>
        <props.icon />
      </IconBadge>
      <Figure label={props.label} value={props.value} />
      {props.trend}
    </div>
  )
}

function DayTrend(props: { values: number[]; total: string }) {
  const { t } = useTranslation()
  const label = t('Last 24 hours: {{total}}', { total: props.total })
  return (
    <div className='text-muted-foreground ms-auto w-28 shrink-0 space-y-1 text-end text-xs max-xl:hidden'>
      <Sparkline
        values={props.values}
        label={label}
        className='text-foreground/60 block h-6 w-full'
      />
      <div className='truncate tabular-nums' aria-hidden='true' title={label}>
        24h {props.total}
      </div>
    </div>
  )
}

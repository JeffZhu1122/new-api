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

import { StatusBadge } from '@/components/status-badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { getUserAvatarFallback, getUserAvatarStyle } from '@/lib/avatar'
import { getRoleLabel } from '@/lib/roles'

import { getDisplayName } from '../lib'
import type { UserProfile } from '../types'

interface ProfileHeaderProps {
  profile: UserProfile | null
  loading: boolean
}

/** Who is signed in: name, role, id and the details behind them. */
export function ProfileHeader({ profile, loading }: ProfileHeaderProps) {
  const { t } = useTranslation()

  if (loading) {
    return (
      <div className='flex items-center gap-3 p-4 sm:gap-4 sm:p-5'>
        <Skeleton className='size-12 rounded-xl' />
        <div className='space-y-2'>
          <Skeleton className='h-5 w-40' />
          <Skeleton className='h-4 w-56' />
        </div>
      </div>
    )
  }

  if (!profile) return null

  const displayName = getDisplayName(profile)
  const avatarName = profile.username || displayName

  return (
    <div className='flex items-center gap-3 p-4 sm:gap-4 sm:p-5'>
      <Avatar className='size-12 rounded-xl'>
        <AvatarFallback
          className='rounded-xl font-semibold text-white'
          style={getUserAvatarStyle(avatarName)}
        >
          {getUserAvatarFallback(avatarName)}
        </AvatarFallback>
      </Avatar>
      <div className='min-w-0 flex-1 space-y-1'>
        <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
          <span className='truncate text-base font-semibold'>
            {displayName}
          </span>
          <StatusBadge
            label={getRoleLabel(profile.role)}
            variant='neutral'
            copyable={false}
          />
          <StatusBadge
            label={`${t('User ID')} ${profile.id}`}
            variant='info'
            copyText={String(profile.id)}
          />
        </div>
        <div className='text-muted-foreground flex flex-wrap gap-x-4 gap-y-0.5 text-xs sm:text-sm'>
          {[`@${profile.username}`, profile.email, profile.group]
            .filter(Boolean)
            .map((detail) => (
              <span key={detail} className='truncate'>
                {detail}
              </span>
            ))}
        </div>
      </div>
    </div>
  )
}

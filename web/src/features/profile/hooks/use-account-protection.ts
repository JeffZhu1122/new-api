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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Fingerprint,
  KeyRound,
  Mail,
  Smartphone,
  type LucideIcon,
} from 'lucide-react'
import { useCallback } from 'react'

import { getPasskeyStatus } from '@/features/auth/passkey'
import { get2FAStatus } from '@/features/security/api'
import { useStatus } from '@/hooks/use-status'
import { requireServerSuccess } from '@/lib/server-error-message'

import type { UserProfile } from '../types'

export type ProtectionItem = {
  id: 'password' | 'email' | 'two-fa' | 'passkey'
  labelKey: string
  icon: LucideIcon
  done: boolean
}

export type AccountProtection = {
  items: ProtectionItem[]
  done: number
  /** Less than half is set up. */
  needsAttention: boolean
}

const PROTECTION_QUERY_KEY = ['account-protection'] as const

/**
 * Which ways of protecting the account are set up. It only informs: the server
 * decides on its own what an operation requires. A state that failed to load
 * is left out rather than shown as missing.
 */
export function useAccountProtection(
  profile: UserProfile | null,
  enabled: boolean
): { protection: AccountProtection | undefined; refresh: () => void } {
  const queryClient = useQueryClient()
  const { status } = useStatus()
  const { data, isPending } = useQuery({
    queryKey: [...PROTECTION_QUERY_KEY, profile?.id],
    queryFn: async () => {
      const [twoFA, passkey] = await Promise.allSettled([
        get2FAStatus(),
        getPasskeyStatus().then(requireServerSuccess),
      ])
      return {
        twoFA: twoFA.status === 'fulfilled' ? twoFA.value.enabled : undefined,
        passkey:
          passkey.status === 'fulfilled'
            ? passkey.value.data?.enabled
            : undefined,
      }
    },
    enabled: enabled && !!profile,
    meta: { errorToast: false },
  })
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: PROTECTION_QUERY_KEY })
  }, [queryClient])

  if (!enabled || !profile || isPending) {
    return { protection: undefined, refresh }
  }

  const items: ProtectionItem[] = [
    {
      id: 'password',
      labelKey: 'Password',
      icon: KeyRound,
      done: profile.has_password !== false,
    },
    { id: 'email', labelKey: 'Email', icon: Mail, done: !!profile.email },
  ]
  if (data?.twoFA !== undefined) {
    items.push({
      id: 'two-fa',
      labelKey: 'Two-Factor Authentication',
      icon: Smartphone,
      done: data.twoFA,
    })
  }
  // A site without passkey sign-in has nothing to offer here, unless the user
  // registered one before it was turned off.
  if (
    data?.passkey !== undefined &&
    (data.passkey || status?.passkey_login !== false)
  ) {
    items.push({
      id: 'passkey',
      labelKey: 'Passkey',
      icon: Fingerprint,
      done: data.passkey,
    })
  }
  const done = items.filter((item) => item.done).length
  return {
    protection: { items, done, needsAttention: done * 2 < items.length },
    refresh,
  }
}

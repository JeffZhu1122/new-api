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
import { Loader2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { AccountRow } from '@/components/account-section'
import { StatusBadge } from '@/components/status-badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePasskeyManagement } from '@/features/auth/passkey'
import {
  SecureVerificationDialog,
  useSecureVerification,
} from '@/features/auth/secure-verification'
import { toIntlLocale } from '@/i18n/languages'
import { formatTimestampRelative } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'

interface PasskeyCardProps {
  loading: boolean
  onUpdate?: () => void
}

export function PasskeyCard({
  loading: pageLoading,
  onUpdate,
}: PasskeyCardProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const {
    status,
    statusError,
    fetchStatus,
    loading,
    registering,
    removing,
    supported,
    enabled,
    lastUsed,
    register,
    remove,
  } = usePasskeyManagement()

  const verification = useSecureVerification()

  const handleRegister = useCallback(async () => {
    if (registering || removing || verification.isActive) return
    const proof = await verification.requestVerification({
      scope: 'passkey.register',
    })
    if (!proof) return
    try {
      await register(proof.proof_token)
      toast.success(t('Passkey registered successfully'))
      onUpdate?.()
    } catch (error) {
      const failure = AuthOperationError.from(error)
      if (failure.code !== 'AUTH_CANCELLED') handleServerError(failure)
    }
  }, [onUpdate, register, registering, removing, t, verification])

  const handleRemove = useCallback(async () => {
    if (registering || removing || verification.isActive) return
    setConfirmOpen(false)
    const proof = await verification.requestVerification({
      scope: 'passkey.delete',
    })
    if (!proof) return
    try {
      await remove(proof.proof_token)
      toast.success(t('Passkey removed successfully'))
      onUpdate?.()
    } catch (error) {
      const failure = AuthOperationError.from(error)
      if (failure.code !== 'AUTH_CANCELLED') handleServerError(failure)
    }
  }, [onUpdate, registering, remove, removing, t, verification])

  if (pageLoading || loading) {
    return (
      <AccountRow
        title={t('Passkey Login')}
        description={<Skeleton className='mt-1 h-4 w-48' />}
      />
    )
  }

  if (statusError) {
    return (
      <AccountRow
        title={t('Passkey Login')}
        description={<span role='alert'>{t(statusError)}</span>}
      >
        <Button size='sm' variant='outline' onClick={() => void fetchStatus()}>
          {t('Retry')}
        </Button>
      </AccountRow>
    )
  }

  const formattedLastUsed =
    lastUsed && !Number.isNaN(Date.parse(lastUsed))
      ? formatTimestampRelative(Date.parse(lastUsed), 'milliseconds', locale)
      : t('Not used yet')

  const showUnsupportedNotice = !supported && !enabled
  let backupStatus: {
    label: string
    variant: 'success' | 'warning' | 'neutral'
  } | null = null

  if (status?.backup_eligible !== undefined) {
    backupStatus = {
      label: t('No backup'),
      variant: 'neutral',
    }

    if (status.backup_eligible) {
      backupStatus = {
        label: status.backup_state ? t('Backed up') : t('Not backed up'),
        variant: status.backup_state ? 'success' : 'warning',
      }
    }
  }

  return (
    <>
      <AccountRow
        title={t('Passkey Login')}
        badges={
          <>
            <StatusBadge
              label={enabled ? t('Enabled') : t('Disabled')}
              variant={enabled ? 'success' : 'neutral'}
              showDot
              copyable={false}
            />
            {backupStatus && (
              <StatusBadge
                label={backupStatus.label}
                variant={backupStatus.variant}
                showDot
                copyable={false}
              />
            )}
          </>
        }
        description={
          <>
            {enabled ? (
              <p>
                {t('Last used:')} {formattedLastUsed}
              </p>
            ) : (
              <p>
                {t('Use Passkey to sign in without entering your password.')}
              </p>
            )}
            {showUnsupportedNotice && (
              <>
                <p className='text-warning mt-1'>
                  {t('Passkey not supported on this device')}
                </p>
                <p>
                  {t(
                    'Use a compatible browser or device with biometric authentication or a security key to register a Passkey.'
                  )}
                </p>
              </>
            )}
          </>
        }
      >
        {enabled ? (
          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogTrigger
              render={
                <Button size='sm' variant='destructive' disabled={removing} />
              }
            >
              {removing && <Loader2 className='animate-spin' />}
              {t('Remove Passkey')}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('Remove Passkey?')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t(
                    'Removing Passkey will require you to sign in with your password next time. You can re-register anytime.'
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={removing}>
                  {t('Cancel')}
                </AlertDialogCancel>
                <AlertDialogAction
                  variant='destructive'
                  disabled={removing}
                  onClick={(event) => {
                    event.preventDefault()
                    handleRemove()
                  }}
                >
                  {t('Remove')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <Button
            size='sm'
            onClick={handleRegister}
            disabled={!supported || registering || verification.isActive}
          >
            {registering && <Loader2 className='animate-spin' />}
            {t('Enable Passkey')}
          </Button>
        )}
      </AccountRow>

      <SecureVerificationDialog {...verification.dialogProps} />
    </>
  )
}

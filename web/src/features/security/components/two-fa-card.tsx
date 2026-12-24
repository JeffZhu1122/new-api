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
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { AccountRow } from '@/components/account-section'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SecureVerificationDialog } from '@/features/auth/secure-verification'
import { useDialogs } from '@/hooks/use-dialog'

import { useTwoFA } from '../hooks/use-two-fa'
import { useTwoFASetup } from '../hooks/use-two-fa-setup'
import { TwoFABackupDialog } from './dialogs/two-fa-backup-dialog'
import { TwoFADisableDialog } from './dialogs/two-fa-disable-dialog'
import { TwoFASetupDialog } from './dialogs/two-fa-setup-dialog'

// ============================================================================
// Two-Factor Authentication Card Component
// ============================================================================

interface TwoFACardProps {
  loading: boolean
  onUpdate?: () => void
}

type DialogKey = 'disable' | 'backup'

export function TwoFACard({ loading: pageLoading, onUpdate }: TwoFACardProps) {
  const { t } = useTranslation()
  const { status, loading, error, refetch } = useTwoFA(!pageLoading)
  const dialogs = useDialogs<DialogKey>()
  const handleChanged = useCallback(async () => {
    await refetch()
    onUpdate?.()
  }, [onUpdate, refetch])
  const setup = useTwoFASetup(handleChanged)

  if (pageLoading || loading) {
    return (
      <AccountRow
        title={t('Two-Factor Authentication')}
        description={<Skeleton className='mt-1 h-4 w-48' />}
      />
    )
  }

  if (error) {
    return (
      <AccountRow
        title={t('Two-Factor Authentication')}
        description={<span role='alert'>{t(error)}</span>}
      >
        <Button size='sm' variant='outline' onClick={() => void refetch()}>
          {t('Retry')}
        </Button>
      </AccountRow>
    )
  }

  return (
    <>
      <AccountRow
        title={t('Two-Factor Authentication')}
        badges={
          <>
            <StatusBadge
              label={status.enabled ? t('Enabled') : t('Disabled')}
              variant={status.enabled ? 'success' : 'neutral'}
              showDot
              copyable={false}
            />
            {status.locked && (
              <StatusBadge
                label={t('Locked')}
                variant='danger'
                showDot
                copyable={false}
              />
            )}
          </>
        }
        description={
          status.enabled
            ? t('Backup codes remaining: {{count}}', {
                count: status.backup_codes_remaining,
              })
            : t('Add an extra layer of security to your account')
        }
      >
        {status.enabled ? (
          <>
            <Button
              size='sm'
              variant='outline'
              onClick={() => dialogs.open('backup')}
            >
              {t('Regenerate Backup Codes')}
            </Button>
            <Button
              size='sm'
              variant='destructive'
              onClick={() => dialogs.open('disable')}
            >
              {t('Disable 2FA')}
            </Button>
          </>
        ) : (
          <Button size='sm' onClick={setup.start} disabled={setup.active}>
            {t('Enable')}
          </Button>
        )}
      </AccountRow>

      {/* Dialogs */}
      <SecureVerificationDialog {...setup.verificationDialogProps} />
      <TwoFASetupDialog
        key={setup.setupDialogProps.setupData?.flow_token ?? 'initializing'}
        {...setup.setupDialogProps}
      />

      <TwoFADisableDialog
        open={dialogs.isOpen('disable')}
        onOpenChange={(open) =>
          open ? dialogs.open('disable') : dialogs.close('disable')
        }
        onSuccess={handleChanged}
      />

      <TwoFABackupDialog
        open={dialogs.isOpen('backup')}
        onOpenChange={(open) =>
          open ? dialogs.open('backup') : dialogs.close('backup')
        }
        onSuccess={handleChanged}
      />
    </>
  )
}

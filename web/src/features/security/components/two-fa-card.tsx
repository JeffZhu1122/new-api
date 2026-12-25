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
import { AlertTriangle, RefreshCw, Shield } from 'lucide-react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { usePageLayout } from '@/context/page-layout-provider'
import { SecureVerificationDialog } from '@/features/auth/secure-verification'
import { useDialogs } from '@/hooks/use-dialog'

import { useTwoFA } from '../hooks/use-two-fa'
import { useTwoFASetup } from '../hooks/use-two-fa-setup'
import { TwoFABackupDialog } from './dialogs/two-fa-backup-dialog'
import { TwoFADisableDialog } from './dialogs/two-fa-disable-dialog'
import { TwoFASetupDialog } from './dialogs/two-fa-setup-dialog'
import {
  VerificationMethod,
  VerificationMethodPlaceholder,
} from './verification-method'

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
  const compact = usePageLayout() === 'compact'
  const { status, loading, error, refetch } = useTwoFA(!pageLoading)
  const dialogs = useDialogs<DialogKey>()
  const handleChanged = useCallback(async () => {
    await refetch()
    onUpdate?.()
  }, [onUpdate, refetch])
  const setup = useTwoFASetup(handleChanged)

  if (pageLoading || loading || error) {
    return (
      <VerificationMethodPlaceholder
        title={t('Two-Factor Authentication')}
        error={!pageLoading && !loading && error ? t(error) : undefined}
        onRetry={() => void refetch()}
      />
    )
  }

  const size = compact ? 'sm' : 'default'
  const description = t('Add an extra layer of security to your account')
  return (
    <>
      <VerificationMethod
        title={t('Two-Factor Authentication')}
        description={description}
        methodTitle={t('Two-Step Verification')}
        icon={Shield}
        iconTone='success'
        enabled={status.enabled}
        badges={
          status.locked && (
            <StatusBadge
              label={t('Locked')}
              variant='danger'
              showDot
              copyable={false}
            />
          )
        }
        status={
          status.enabled
            ? t('Backup codes remaining: {{count}}', {
                count: status.backup_codes_remaining,
              })
            : description
        }
      >
        {status.enabled ? (
          <>
            <Button
              size={size}
              variant='outline'
              onClick={() => dialogs.open('backup')}
            >
              {!compact && <RefreshCw data-icon='inline-start' />}
              {t('Regenerate Backup Codes')}
            </Button>
            <Button
              size={size}
              variant='destructive'
              onClick={() => dialogs.open('disable')}
            >
              {!compact && <AlertTriangle data-icon='inline-start' />}
              {t('Disable 2FA')}
            </Button>
          </>
        ) : (
          <Button size={size} onClick={setup.start} disabled={setup.active}>
            {t('Enable')}
          </Button>
        )}
      </VerificationMethod>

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

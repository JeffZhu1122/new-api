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

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/** Asks an administrator before crediting an order that was never confirmed. */
export function CompleteOrderDialog(props: {
  /** Order to complete; null keeps the dialog closed. */
  tradeNo: string | null
  completing: boolean
  onClose: () => void
  /** Resolves to whether the order was completed. */
  onComplete: (tradeNo: string) => Promise<boolean>
}) {
  const { t } = useTranslation()

  const handleConfirm = async () => {
    if (props.tradeNo && (await props.onComplete(props.tradeNo))) {
      props.onClose()
    }
  }

  return (
    <AlertDialog
      open={!!props.tradeNo}
      onOpenChange={(open) => !open && props.onClose()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('Complete Order')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              'Are you sure you want to manually complete this order? The user will be credited with the corresponding quota.'
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={props.completing}>
            {t('Cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={props.completing}
          >
            {props.completing ? t('Processing...') : t('Confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

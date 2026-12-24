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
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

import { ChangePasswordDialog } from './dialogs/change-password-dialog'

/** For an account that signs in through other sites only. */
export function MissingPasswordNotice(props: {
  username: string
  onUpdate: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border p-3 sm:px-4'>
      <ShieldAlert
        className='text-warning size-4 shrink-0'
        aria-hidden='true'
      />
      <div className='min-w-0 flex-1 basis-52 space-y-0.5'>
        <p className='text-sm font-medium'>{t('No login password yet')}</p>
        <p className='text-muted-foreground text-xs'>
          {t(
            'You can only sign in through a linked account. Set a password before unlinking it, or you may lose access.'
          )}
        </p>
      </div>
      <Button
        type='button'
        size='sm'
        variant='outline'
        onClick={() => setOpen(true)}
      >
        {t('Set Password')}
      </Button>
      <ChangePasswordDialog
        open={open}
        onOpenChange={setOpen}
        username={props.username}
        hasPassword={false}
        onSuccess={props.onUpdate}
      />
    </div>
  )
}

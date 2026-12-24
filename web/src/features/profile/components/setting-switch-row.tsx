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
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { AccountRow } from '@/components/account-section'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { handleServerError } from '@/lib/handle-server-error'
import { createServerError } from '@/lib/server-error-message'

import { updateUserSettings } from '../api'
import { parseUserSettings } from '../lib/format'
import type { UserProfile } from '../types'

type SettingSwitchRowProps = {
  id: string
  setting: 'record_ip_log' | 'accept_unset_model_ratio_model'
  title: string
  description: string
  profile: UserProfile
  onUpdate: () => void
}

/** One on/off user setting that is saved on its own. */
export function SettingSwitchRow(props: SettingSwitchRowProps) {
  const { t } = useTranslation()
  const [checked, setChecked] = useState(() =>
    Boolean(parseUserSettings(props.profile.setting)[props.setting])
  )

  const save = useMutation({
    mutationFn: async () => {
      const response = await updateUserSettings({ [props.setting]: checked })
      if (!response.success) {
        throw createServerError(response, t('Failed to update settings'))
      }
    },
    onSuccess: () => {
      toast.success(t('Settings updated successfully'))
      props.onUpdate()
    },
    onError: (error) =>
      handleServerError(error, t('Failed to update settings')),
  })

  return (
    <AccountRow
      title={<label htmlFor={props.id}>{props.title}</label>}
      description={props.description}
    >
      <Switch
        id={props.id}
        checked={checked}
        onCheckedChange={setChecked}
        disabled={save.isPending}
      />
      <Button
        type='button'
        size='sm'
        variant='outline'
        onClick={() => save.mutate()}
        disabled={save.isPending}
      >
        {save.isPending && <Loader2 className='size-4 animate-spin' />}
        {save.isPending ? t('Saving...') : t('Save Settings')}
      </Button>
    </AccountRow>
  )
}

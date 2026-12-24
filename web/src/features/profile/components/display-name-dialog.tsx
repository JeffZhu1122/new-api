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
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/stores/auth-store'

import type { UpdateUserRequest } from '../types'

const DISPLAY_NAME_MAX_LENGTH = 20
const FORM_ID = 'display-name-form'

type DisplayNameDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  displayName: string
  /** Resolves to whether the name was saved. */
  onSave: (data: UpdateUserRequest) => Promise<boolean>
}

export function DisplayNameDialog(props: DisplayNameDialogProps) {
  const { t } = useTranslation()
  const schema = z.object({
    displayName: z
      .string()
      .trim()
      .min(1, t('Enter a display name'))
      // Counted in characters, as the server does.
      .refine(
        (value) => [...value].length <= DISPLAY_NAME_MAX_LENGTH,
        t('Use at most {{max}} characters', {
          max: DISPLAY_NAME_MAX_LENGTH,
        })
      ),
  })
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    values: { displayName: props.displayName },
  })

  const handleOpenChange = (open: boolean) => {
    if (!open) form.reset()
    props.onOpenChange(open)
  }

  const save = async (displayName: string) => {
    if (!(await props.onSave({ display_name: displayName }))) return
    // The sidebar and the avatar menu read the name from the session.
    const { auth } = useAuthStore.getState()
    if (auth.user) auth.setUser({ ...auth.user, display_name: displayName })
    props.onOpenChange(false)
  }
  const saving = form.formState.isSubmitting

  return (
    <Dialog
      open={props.open}
      onOpenChange={handleOpenChange}
      title={t('Edit display name')}
      contentClassName='sm:max-w-md'
      footer={
        <>
          <Button
            type='button'
            variant='outline'
            onClick={() => handleOpenChange(false)}
          >
            {t('Cancel')}
          </Button>
          <Button type='submit' form={FORM_ID} disabled={saving}>
            {saving && <Loader2 className='animate-spin' />}
            {t('Save')}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit((values) => save(values.displayName))}
        >
          <FormField
            control={form.control}
            name='displayName'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Display Name')}</FormLabel>
                <FormControl>
                  <Input autoComplete='nickname' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </Dialog>
  )
}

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
import { useTranslation } from 'react-i18next'
import * as z from 'zod'

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'

import { FormDirtyIndicator } from '../components/form-dirty-indicator'
import { FormNavigationGuard } from '../components/form-navigation-guard'
import { SettingsForm } from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useSettingsForm } from '../hooks/use-settings-form'
import { useUpdateOption } from '../hooks/use-update-option'

// Same rules as the backend.
const REQUEST_ID_HEADER_RULE =
  'The header name must end with Request-Id and use only letters, digits and -, up to 64 characters.'

const apiErrorSchema = z.object({
  api_error: z.object({
    type_name: z
      .string()
      .trim()
      .regex(
        /^(?:[A-Za-z][A-Za-z0-9_-]{0,63})?$/,
        'The error type name must start with a letter and use only letters, digits, _ or -, up to 64 characters.'
      ),
  }),
  RequestIdHeader: z
    .string()
    .trim()
    .max(64, REQUEST_ID_HEADER_RULE)
    .regex(/^(?:(?:[a-z0-9]+-)*request-id)?$/i, REQUEST_ID_HEADER_RULE),
})

type ApiErrorFormValues = z.infer<typeof apiErrorSchema>

type ApiErrorSectionProps = {
  typeName: string
  requestIdHeader: string
}

export function ApiErrorSection(props: ApiErrorSectionProps) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  const { form, handleSubmit, handleReset, isDirty, isSubmitting } =
    useSettingsForm<ApiErrorFormValues>({
      resolver: zodResolver(apiErrorSchema),
      mode: 'onChange',
      defaultValues: {
        api_error: { type_name: props.typeName },
        RequestIdHeader: props.requestIdHeader,
      },
      onSubmit: async (_data, changedFields) => {
        for (const [key, value] of Object.entries(changedFields)) {
          await updateOption.mutateAsync({ key, value: value as string })
        }
      },
    })

  return (
    <>
      <FormNavigationGuard when={isDirty} />

      <SettingsSection title={t('API errors')}>
        <Form {...form}>
          <SettingsForm onSubmit={handleSubmit}>
            <SettingsPageFormActions
              onSave={handleSubmit}
              onReset={handleReset}
              isSaving={isSubmitting || updateOption.isPending}
              isResetDisabled={!isDirty}
            />
            <FormDirtyIndicator isDirty={isDirty} />
            <FormField
              control={form.control}
              name='api_error.type_name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Error type name')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      // The built-in name gives away the software, and every
                      // visitor can download this script.
                      placeholder={t('Default')}
                      autoComplete='off'
                      spellCheck={false}
                    />
                  </FormControl>
                  <FormDescription>
                    {t(
                      'The type field of errors the gateway itself returns to API clients, such as an invalid key or insufficient quota. Upstream errors keep their own type. Leave empty to use the default name.'
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='RequestIdHeader'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Request ID header')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t('Default')}
                      autoComplete='off'
                      spellCheck={false}
                    />
                  </FormControl>
                  <FormDescription>
                    {t(
                      'The header that carries the request ID in every response, for example X-Example-Request-Id. Clients that read the old name must switch to the new one. Leave empty to use the default name.'
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </SettingsForm>
        </Form>
      </SettingsSection>
    </>
  )
}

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
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import * as z from 'zod'

import { Button } from '@/components/ui/button'
import {
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { FormDirtyIndicator } from '../components/form-dirty-indicator'
import { FormNavigationGuard } from '../components/form-navigation-guard'
import { SettingsForm } from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useSettingsForm } from '../hooks/use-settings-form'
import { useUpdateOption } from '../hooks/use-update-option'
import {
  findRepeated,
  normalizeDomain,
  parseSpecialDomains,
  SPECIAL_DOMAIN_BLANK,
  type SpecialDomain,
} from './site-addresses'

type SpecialDomainsSectionProps = {
  defaultValue: string
}

export function SpecialDomainsSection(props: SpecialDomainsSectionProps) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()

  // The rows stay a JSON string in the form, as the option stores them, so a
  // half-typed domain is kept and the form still knows when it changed.
  const schema = z.object({
    SpecialDomains: z.string().superRefine((value, ctx) => {
      const typed = parseSpecialDomains(value)
        .map((row) => row.domain)
        .filter((domain) => domain.trim())
      const invalid = typed.find((domain) => !normalizeDomain(domain))
      if (invalid !== undefined) {
        ctx.addIssue({
          code: 'custom',
          message: t(
            '{{domain}} is not a valid domain. Enter one like api.example.com.',
            { domain: invalid }
          ),
        })
        return
      }
      const repeated = findRepeated(typed.map((d) => normalizeDomain(d) ?? d))
      if (repeated) {
        ctx.addIssue({
          code: 'custom',
          message: t('{{address}} is listed more than once.', {
            address: repeated,
          }),
        })
      }
    }),
  })

  const { form, handleSubmit, handleReset, isDirty, isSubmitting } =
    useSettingsForm<z.infer<typeof schema>>({
      resolver: zodResolver(schema),
      defaultValues: {
        SpecialDomains: JSON.stringify(parseSpecialDomains(props.defaultValue)),
      },
      onSubmit: async (data) => {
        const domains = parseSpecialDomains(data.SpecialDomains).flatMap(
          (row) => {
            const domain = normalizeDomain(row.domain)
            return domain ? [{ domain, type: row.type }] : []
          }
        )
        await updateOption.mutateAsync({
          key: 'SpecialDomains',
          value: JSON.stringify(domains),
        })
      },
    })

  const typeItems = [{ value: SPECIAL_DOMAIN_BLANK, label: t('Blank page') }]

  return (
    <>
      <FormNavigationGuard when={isDirty} />

      <SettingsSection title={t('Special domains')}>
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
              name='SpecialDomains'
              render={({ field, fieldState }) => {
                const rows = parseSpecialDomains(field.value)
                const change = (next: SpecialDomain[]) =>
                  field.onChange(JSON.stringify(next))
                const changeRow = (index: number, row: SpecialDomain) =>
                  change(rows.map((old, i) => (i === index ? row : old)))
                return (
                  <FormItem>
                    <FormDescription>
                      {t(
                        'Domains that point to this server but do not show the site. Choose what each one does. A blank page shows nothing at all, while API calls on the domain keep working.'
                      )}
                    </FormDescription>
                    {rows.map((row, index) => (
                      <div
                        // eslint-disable-next-line react/no-array-index-key
                        key={index}
                        className='flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap'
                      >
                        <Input
                          className='min-w-48 flex-1'
                          aria-label={t('Domain')}
                          aria-invalid={
                            fieldState.invalid &&
                            row.domain.trim() !== '' &&
                            !normalizeDomain(row.domain)
                          }
                          placeholder='api.example.com'
                          autoComplete='off'
                          spellCheck={false}
                          value={row.domain}
                          onBlur={field.onBlur}
                          onChange={(event) =>
                            changeRow(index, {
                              ...row,
                              domain: event.target.value,
                            })
                          }
                        />
                        <Select
                          items={typeItems}
                          value={row.type}
                          onValueChange={(type) =>
                            type && changeRow(index, { ...row, type })
                          }
                        >
                          <SelectTrigger
                            className='w-44'
                            aria-label={t('What the domain does')}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                              {typeItems.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                        <Button
                          type='button'
                          variant='ghost'
                          size='icon'
                          aria-label={t('Remove')}
                          onClick={() =>
                            change(rows.filter((_, i) => i !== index))
                          }
                        >
                          <Trash2 aria-hidden='true' />
                        </Button>
                      </div>
                    ))}
                    <div>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        onClick={() =>
                          change([
                            ...rows,
                            { domain: '', type: SPECIAL_DOMAIN_BLANK },
                          ])
                        }
                      >
                        <Plus aria-hidden='true' />
                        {t('Add domain')}
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )
              }}
            />
          </SettingsForm>
        </Form>
      </SettingsSection>
    </>
  )
}

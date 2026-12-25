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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useStatus } from '@/hooks/use-status'
import {
  getInterfaceLanguageOptions,
  isInterfaceLanguageAllowed,
} from '@/i18n/languages'
import { resolvePageLayout, type PageLayout } from '@/lib/page-layout'
import { resolveSiteStyle, type SiteStyle } from '@/lib/site-style'

import { FormDirtyIndicator } from '../components/form-dirty-indicator'
import { FormNavigationGuard } from '../components/form-navigation-guard'
import {
  SettingsForm,
  SettingsFormGrid,
  SettingsSwitchField,
} from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useSettingsForm } from '../hooks/use-settings-form'
import { useUpdateOption } from '../hooks/use-update-option'

/** Select value for "no default language"; saved as an empty string. */
const FOLLOW_BROWSER = 'auto'

/**
 * What "/" shows. Not an option of its own: `show` is the home page on,
 * `sign_in` the home page off with no link, `link` off with a link
 * (interface.home_page_disabled and interface.home_page_link).
 */
type HomePageMode = 'show' | 'sign_in' | 'link'

const interfaceSchema = z.object({
  interface: z
    .object({
      home_page_mode: z.enum(['show', 'sign_in', 'link']),
      home_page_link: z.string().trim(),
      home_page_style: z.string(),
      page_layout: z.string(),
      default_language: z.string(),
      chinese_disabled: z.boolean(),
      status_api_hidden: z.boolean(),
    })
    .superRefine((value, ctx) => {
      if (value.home_page_mode !== 'link') return
      // The backend accepts the same: an absolute http(s) address.
      let valid = false
      try {
        const url = new URL(value.home_page_link)
        valid =
          (url.protocol === 'http:' || url.protocol === 'https:') && !!url.host
      } catch {
        valid = false
      }
      if (valid) return
      ctx.addIssue({
        code: 'custom',
        path: ['home_page_link'],
        message: 'Enter a full address starting with http:// or https://',
      })
    }),
})

type InterfaceFormValues = z.infer<typeof interfaceSchema>

type InterfaceSectionProps = {
  defaultValues: {
    home_page_disabled: boolean
    home_page_link: string
    home_page_style: string
    page_layout: string
    default_language: string
    chinese_disabled: boolean
    status_api_hidden: boolean
  }
}

export function InterfaceSection(props: InterfaceSectionProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const updateOption = useUpdateOption()
  const chineseDisabledByEnv = status?.chinese_disabled_by_env === true

  const savedLink = props.defaultValues.home_page_link
  let savedMode: HomePageMode = 'show'
  if (props.defaultValues.home_page_disabled) {
    savedMode = savedLink ? 'link' : 'sign_in'
  }

  const { form, handleSubmit, handleReset, isDirty, isSubmitting } =
    useSettingsForm<InterfaceFormValues>({
      resolver: zodResolver(interfaceSchema),
      defaultValues: {
        interface: {
          home_page_mode: savedMode,
          home_page_link: savedLink,
          home_page_style: resolveSiteStyle(
            props.defaultValues.home_page_style
          ),
          page_layout: resolvePageLayout(props.defaultValues.page_layout),
          default_language:
            props.defaultValues.default_language || FOLLOW_BROWSER,
          chinese_disabled: props.defaultValues.chinese_disabled,
          status_api_hidden: props.defaultValues.status_api_hidden,
        },
      },
      onSubmit: async (data, changedFields) => {
        const {
          'interface.home_page_mode': modeChange,
          'interface.home_page_link': linkChange,
          ...otherFields
        } = changedFields
        if (modeChange !== undefined || linkChange !== undefined) {
          // The link goes first, so "/" never leads to a half-saved choice
          // that points at a link before it is stored.
          const mode = data.interface.home_page_mode
          const link = mode === 'link' ? data.interface.home_page_link : ''
          if (link !== savedLink) {
            await updateOption.mutateAsync({
              key: 'interface.home_page_link',
              value: link,
            })
          }
          const disabled = mode !== 'show'
          if (disabled !== props.defaultValues.home_page_disabled) {
            await updateOption.mutateAsync({
              key: 'interface.home_page_disabled',
              value: disabled,
            })
          }
        }
        for (const [key, value] of Object.entries(otherFields)) {
          const saved =
            key === 'interface.default_language' && value === FOLLOW_BROWSER
              ? ''
              : value
          await updateOption.mutateAsync({
            key,
            value: saved as string | boolean,
          })
        }
      },
    })

  const chineseDisabled =
    chineseDisabledByEnv || form.watch('interface.chinese_disabled')
  const languageItems = [
    { value: FOLLOW_BROWSER, label: t('Follow browser language') },
    ...getInterfaceLanguageOptions({ chineseDisabled }).map((language) => ({
      value: language.code as string,
      label: language.label as string,
    })),
  ]
  const homePageMode = form.watch('interface.home_page_mode')
  const homePageItems = [
    { value: 'show', label: t('Show the home page') },
    { value: 'sign_in', label: t('Open the sign-in page') },
    { value: 'link', label: t('Go to a link') },
  ]
  const homeStyleItems: { value: SiteStyle; label: string }[] = [
    { value: 'classic', label: t('Classic') },
    { value: 'modern', label: t('Modern') },
    { value: 'kraft', label: t('Kraft') },
  ]

  const pageLayoutItems: { value: PageLayout; label: string }[] = [
    { value: 'classic', label: t('Classic layout') },
    { value: 'compact', label: t('Kraft layout') },
  ]

  const handleChineseDisabledChange = (checked: boolean) => {
    form.setValue('interface.chinese_disabled', checked, { shouldDirty: true })
    const defaultLanguage = form.getValues('interface.default_language')
    if (
      checked &&
      defaultLanguage !== FOLLOW_BROWSER &&
      !isInterfaceLanguageAllowed(defaultLanguage, { chineseDisabled: true })
    ) {
      form.setValue('interface.default_language', FOLLOW_BROWSER, {
        shouldDirty: true,
      })
    }
  }

  return (
    <>
      <FormNavigationGuard when={isDirty} />

      <SettingsSection title={t('Interface')}>
        <Form {...form}>
          <SettingsForm onSubmit={handleSubmit}>
            <SettingsPageFormActions
              onSave={handleSubmit}
              onReset={handleReset}
              isSaving={isSubmitting || updateOption.isPending}
              isResetDisabled={!isDirty}
            />
            <FormDirtyIndicator isDirty={isDirty} />
            <SettingsFormGrid>
              <FormField
                control={form.control}
                name='interface.home_page_mode'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Home page')}</FormLabel>
                    <Select
                      items={homePageItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {homePageItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {t(
                        'What the site address opens. Without the home page, signed-in users still reach the console from the sign-in page. Model Square, Rankings and About keep their own switches under Header navigation.'
                      )}
                    </FormDescription>
                  </FormItem>
                )}
              />

              {homePageMode === 'link' && (
                <FormField
                  control={form.control}
                  name='interface.home_page_link'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('Home page link')}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode='url'
                          placeholder='https://example.com'
                          autoComplete='off'
                          spellCheck={false}
                        />
                      </FormControl>
                      <FormDescription>
                        {t(
                          'Visitors to the site address go straight to this page, for example your company website. The sign-in page links its logo here too.'
                        )}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name='interface.home_page_style'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Home page style')}</FormLabel>
                    <Select
                      items={homeStyleItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {homeStyleItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {t(
                        'The built-in home page; the modern and kraft styles also restyle the sign-in pages, the console and the other pages, except for users who picked a color preset. Home Page Content under System Information replaces the home page when set.'
                      )}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='interface.page_layout'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Page layout')}</FormLabel>
                    <Select
                      items={pageLayoutItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {pageLayoutItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {t(
                        'How the console, Model Square, Rankings and the site header are arranged for everyone. Classic keeps the header across the window and gives every page its own menu entry. Kraft groups pages into tabs with the menu beside the header. Colors follow the home page style.'
                      )}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='interface.default_language'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Default interface language')}</FormLabel>
                    <Select
                      items={languageItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {languageItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {t(
                        'Used by visitors who have not picked a language. A language a user picked or saved in their profile still wins.'
                      )}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <SettingsSwitchField
                controlId='interface-chinese-disabled'
                label={t('Turn off Chinese')}
                description={
                  chineseDisabledByEnv
                    ? t(
                        'Turned off by the DISABLE_CHINESE environment variable. Remove it to manage Chinese here.'
                      )
                    : t(
                        'Remove Simplified and Traditional Chinese from the interface. Visitors on Chinese move to the default language, or English.'
                      )
                }
                checked={chineseDisabled}
                onCheckedChange={handleChineseDisabledChange}
                disabled={chineseDisabledByEnv}
              />

              <SettingsSwitchField
                controlId='interface-status-api-hidden'
                label={t('Hide the public status endpoint')}
                description={t(
                  'Opening /api/status directly or reading it from another program answers 404, and only administrators see the version. The pages of this site still need it, so their requests remain visible in browser developer tools. Outside monitors and other sites that read it stop working.'
                )}
                checked={form.watch('interface.status_api_hidden')}
                onCheckedChange={(checked) =>
                  form.setValue('interface.status_api_hidden', checked, {
                    shouldDirty: true,
                  })
                }
              />
            </SettingsFormGrid>
          </SettingsForm>
        </Form>
      </SettingsSection>
    </>
  )
}

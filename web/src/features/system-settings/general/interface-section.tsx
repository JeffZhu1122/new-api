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
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form'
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

type InterfaceFormValues = {
  interface: {
    home_page_disabled: boolean
    home_page_style: string
    default_language: string
    chinese_disabled: boolean
  }
}

type InterfaceSectionProps = {
  defaultValues: {
    home_page_disabled: boolean
    home_page_style: string
    default_language: string
    chinese_disabled: boolean
  }
}

export function InterfaceSection(props: InterfaceSectionProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const updateOption = useUpdateOption()
  const chineseDisabledByEnv = status?.chinese_disabled_by_env === true

  const { form, handleSubmit, handleReset, isDirty, isSubmitting } =
    useSettingsForm<InterfaceFormValues>({
      defaultValues: {
        interface: {
          home_page_disabled: props.defaultValues.home_page_disabled,
          home_page_style:
            props.defaultValues.home_page_style === 'modern'
              ? 'modern'
              : 'classic',
          default_language:
            props.defaultValues.default_language || FOLLOW_BROWSER,
          chinese_disabled: props.defaultValues.chinese_disabled,
        },
      },
      onSubmit: async (_data, changedFields) => {
        for (const [key, value] of Object.entries(changedFields)) {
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
  const homeStyleItems = [
    { value: 'classic', label: t('Classic') },
    { value: 'modern', label: t('Modern') },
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
                name='interface.home_page_disabled'
                render={({ field }) => (
                  <SettingsSwitchField
                    controlId='interface-home-page-disabled'
                    label={t('Turn off the home page')}
                    description={t(
                      'The site opens on the sign-in page, and signed-in users go to the console. Model Square, Rankings and About keep their own switches under Header navigation.'
                    )}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />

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
                        'The built-in home page; the modern style also restyles the sign-in and sign-up pages. Home Page Content under System Information replaces the home page when set.'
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
            </SettingsFormGrid>
          </SettingsForm>
        </Form>
      </SettingsSection>
    </>
  )
}

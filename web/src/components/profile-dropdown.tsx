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
import { useNavigate } from '@tanstack/react-router'
import {
  Languages,
  LogOut,
  Palette,
  Settings,
  SlidersHorizontal,
  ShieldCheck,
  SunMoon,
  User,
  Wallet,
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { SignOutDialog } from '@/components/sign-out-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePageLayout } from '@/context/page-layout-provider'
import { useTheme } from '@/context/theme-provider'
import { useChangeLanguage } from '@/hooks/use-change-language'
import useDialogState from '@/hooks/use-dialog'
import { useSettingsTabs } from '@/hooks/use-section-tabs'
import { useIsSidebarModuleVisible } from '@/hooks/use-sidebar-config'
import { useUserDisplay } from '@/hooks/use-user-display'
import { useInterfaceLanguageOptions } from '@/i18n/interface-language'
import { normalizeInterfaceLanguage } from '@/i18n/languages'
import { getUserAvatarFallback, getUserAvatarStyle } from '@/lib/avatar'
import { ROLE } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

const avatarFallbackClassName = 'font-semibold text-white'

type ProfileDropdownProps = {
  /** Opens the console's appearance settings; without it the item is absent. */
  onOpenAppearance?: () => void
}

/** Language and theme, which the classic header has buttons of its own for. */
function AppearanceItems(props: ProfileDropdownProps) {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const languageOptions = useInterfaceLanguageOptions()
  const changeLanguage = useChangeLanguage()

  return (
    <>
      <DropdownMenuSeparator />

      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Languages className='size-4' />
          {t('Language')}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup
            value={normalizeInterfaceLanguage(i18n.language)}
            onValueChange={changeLanguage}
          >
            {languageOptions.map((language) => (
              <DropdownMenuRadioItem
                key={language.code}
                value={language.code}
                closeOnClick
              >
                {language.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>

      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <SunMoon className='size-4' />
          {t('Theme')}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            <DropdownMenuRadioItem value='light' closeOnClick>
              {t('Light')}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value='dark' closeOnClick>
              {t('Dark')}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value='system' closeOnClick>
              {t('System')}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>

      {props.onOpenAppearance && (
        <DropdownMenuItem
          className='max-md:hidden'
          onClick={props.onOpenAppearance}
        >
          <Palette className='size-4' />
          {t('Theme Settings')}
        </DropdownMenuItem>
      )}
    </>
  )
}

export function ProfileDropdown(props: ProfileDropdownProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const compact = usePageLayout() === 'compact'
  const [open, setOpen] = useDialogState()
  const user = useAuthStore((state) => state.auth.user)
  const { displayName, roleLabel } = useUserDisplay(user)
  const isSuperAdmin = user?.role === ROLE.SUPER_ADMIN
  const isWalletVisible = useIsSidebarModuleVisible('/wallet')
  const isSecurityVisible = useIsSidebarModuleVisible('/security')
  const settingsPage = useSettingsTabs()[0]?.url ?? '/profile'
  const avatarName = user?.username || displayName
  const avatarFallback = getUserAvatarFallback(avatarName)
  const avatarFallbackStyle = useMemo(
    () => getUserAvatarStyle(avatarName),
    [avatarName]
  )

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            <Button
              variant='ghost'
              className={cn(
                'relative p-0',
                compact ? 'size-8 rounded-full' : 'size-6'
              )}
              aria-label={t('Account')}
            />
          }
        >
          <Avatar className='size-6'>
            <AvatarFallback
              className={`${avatarFallbackClassName} text-[11px]`}
              style={avatarFallbackStyle}
            >
              {avatarFallback}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' sideOffset={8} className='w-56'>
          <div className='flex items-center gap-2 px-1.5 py-1.5'>
            <Avatar className='size-8'>
              <AvatarFallback
                className={`${avatarFallbackClassName} text-xs`}
                style={avatarFallbackStyle}
              >
                {avatarFallback}
              </AvatarFallback>
            </Avatar>
            <div className='flex flex-1 flex-col gap-0.5 overflow-hidden'>
              <p className='text-foreground truncate text-sm font-medium'>
                {displayName}
              </p>
              <div className='flex items-center gap-1.5'>
                <span className='text-muted-foreground text-xs'>
                  {roleLabel}
                </span>
                {user?.group && (
                  <>
                    <span className='text-muted-foreground text-xs'>·</span>
                    <span className='text-muted-foreground truncate text-xs'>
                      {String(user.group)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <DropdownMenuSeparator />

          {compact ? (
            <DropdownMenuItem onClick={() => navigate({ to: settingsPage })}>
              <SlidersHorizontal className='size-4' />
              {t('Settings')}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => navigate({ to: '/profile' })}>
              <User className='size-4' />
              {t('Profile')}
            </DropdownMenuItem>
          )}

          {!compact && isSecurityVisible && (
            <DropdownMenuItem onClick={() => navigate({ to: '/security' })}>
              <ShieldCheck className='size-4' />
              {t('Security & Access')}
            </DropdownMenuItem>
          )}

          {isWalletVisible && (
            <DropdownMenuItem onClick={() => navigate({ to: '/wallet' })}>
              <Wallet className='size-4' />
              {t('Wallet')}
            </DropdownMenuItem>
          )}

          {isSuperAdmin && (
            <DropdownMenuItem
              onClick={() =>
                navigate({
                  to: '/system-settings/site/$section',
                  params: { section: 'system-info' },
                })
              }
            >
              <Settings className='size-4' />
              {t('System Settings')}
            </DropdownMenuItem>
          )}

          {compact && (
            <AppearanceItems onOpenAppearance={props.onOpenAppearance} />
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem variant='destructive' onClick={() => setOpen(true)}>
            <LogOut className='size-4' />
            {t('Sign out')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SignOutDialog open={!!open} onOpenChange={setOpen} />
    </>
  )
}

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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { parseSidebarModulesAdmin } from '@/features/system-settings/maintenance/config'
import { useStatus } from '@/hooks/use-status'
import { api } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { useAuthStore } from '@/stores/auth-store'

/** Sections of the menu, each with its modules and an `enabled` of its own. */
export type SidebarModulesConfig = Record<string, Record<string, boolean>>

type ModuleRef = { section: string; module: string }

/**
 * The user's own choice of menu entries: what the site offers, what the user
 * keeps, and saving it. The settings page of each layout draws the switches.
 */
export function useSidebarModules() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const [loading, setLoading] = useState(false)
  const [config, setConfig] = useState<SidebarModulesConfig>({})
  const currentUser = useAuthStore((state) => state.auth.user)
  const setUser = useAuthStore((state) => state.auth.setUser)
  const siteConfig = parseSidebarModulesAdmin(
    status?.SidebarModulesAdmin as string | null | undefined
  )

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/api/user/self')
        const raw = res.data.success && res.data.data?.sidebar_modules
        setConfig(
          (typeof raw === 'string' && raw ? JSON.parse(raw) : raw) || {}
        )
      } catch {
        /* Without a readable choice every entry counts as shown. */
      }
    }
    void load()
  }, [])

  const save = async () => {
    setLoading(true)
    try {
      const serialized = JSON.stringify(config)
      const res = await api.put('/api/user/self', {
        sidebar_modules: serialized,
      })
      if (res.data.success) {
        // Sync to auth-store so useSidebarConfig re-runs and the sidebar
        // updates immediately without needing a page refresh.
        if (currentUser) {
          setUser({ ...currentUser, sidebar_modules: serialized })
        }
        toast.success(t('Saved successfully'))
      } else {
        handleServerError(res.data, t('Save failed'))
      }
    } catch (error) {
      handleServerError(error, t('Save failed, please retry'))
    } finally {
      setLoading(false)
    }
  }

  /** Shows every entry the site offers; the user still has to save. */
  const reset = (offered: ModuleRef[]) => {
    const defaults: SidebarModulesConfig = {}
    for (const { section, module } of offered) {
      defaults[section] = {
        ...defaults[section],
        enabled: true,
        [module]: true,
      }
    }
    setConfig(defaults)
    toast.success(t('Reset to default configuration'))
  }

  return {
    ready: !!status,
    loading,
    config,
    setConfig,
    save,
    reset,
    isOffered: (entry: ModuleRef) =>
      !!siteConfig[entry.section]?.enabled &&
      siteConfig[entry.section][entry.module] === true,
  }
}

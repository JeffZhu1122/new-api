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

import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'

import { useSidebarModules } from '../../hooks/use-sidebar-modules'

type MenuEntry = { section: string; module: string; title: string }

/** Which menu entries the user keeps, named and grouped as the menu shows them. */
export function SidebarModulesCard() {
  const { t } = useTranslation()
  const { ready, loading, config, setConfig, save, reset, isOffered } =
    useSidebarModules()

  const groups: { title: string; entries: MenuEntry[] }[] = [
    {
      title: t('Home'),
      entries: [
        {
          section: 'console',
          module: 'detail',
          title: `${t('Overview')} · ${t('Usage Analytics')}`,
        },
        { section: 'chat', module: 'playground', title: t('Playground') },
        { section: 'chat', module: 'chat', title: t('Chat') },
      ],
    },
    {
      title: t('Development'),
      entries: [
        { section: 'console', module: 'token', title: t('API Keys') },
        { section: 'console', module: 'log', title: t('Usage Logs') },
        { section: 'console', module: 'task', title: t('Task Logs') },
        { section: 'console', module: 'midjourney', title: t('Drawing Logs') },
      ],
    },
    {
      title: t('Account'),
      entries: [
        { section: 'personal', module: 'topup', title: t('Wallet') },
        { section: 'personal', module: 'personal', title: t('Profile') },
        {
          section: 'personal',
          module: 'security',
          title: t('Security & Access'),
        },
        { section: 'console', module: 'audit', title: t('Audit Logs') },
      ],
    },
  ]
  const offered = groups
    .map((group) => ({
      ...group,
      entries: group.entries.filter(isOffered),
    }))
    .filter((group) => group.entries.length > 0)
  const offeredEntries = offered.flatMap((group) => group.entries)

  const isShown = ({ section, module }: MenuEntry) =>
    config[section]?.enabled !== false && config[section]?.[module] !== false

  const toggle = (entry: MenuEntry, shown: boolean) => {
    setConfig((prev) => {
      const section: Record<string, boolean> = {
        ...prev[entry.section],
        enabled: true,
      }
      // Settings saved before may hide a section as a whole. Showing one of its
      // entries must not bring the others back.
      if (prev[entry.section]?.enabled === false) {
        for (const other of offeredEntries) {
          if (other.section === entry.section) section[other.module] = false
        }
      }
      section[entry.module] = shown
      return { ...prev, [entry.section]: section }
    })
  }

  if (!ready) return null

  return (
    <>
      <div className='grid gap-x-8 gap-y-5 p-4 sm:grid-cols-3 sm:p-5'>
        {offered.map((group) => (
          <fieldset key={group.title} className='min-w-0'>
            <legend className='text-muted-foreground mb-1 text-xs'>
              {group.title}
            </legend>
            {group.entries.map((entry) => {
              const id = `menu-${entry.section}-${entry.module}`
              return (
                <div
                  key={id}
                  className='flex min-h-9 items-center justify-between gap-3'
                >
                  <label htmlFor={id} className='min-w-0 text-sm'>
                    {entry.title}
                  </label>
                  <Switch
                    id={id}
                    checked={isShown(entry)}
                    onCheckedChange={(shown) => toggle(entry, shown)}
                  />
                </div>
              )
            })}
          </fieldset>
        ))}
      </div>
      <div className='flex flex-wrap justify-end gap-2 px-4 py-3 sm:px-5'>
        <Button
          size='sm'
          variant='outline'
          onClick={() => reset(offeredEntries)}
        >
          {t('Reset to Default')}
        </Button>
        <Button size='sm' onClick={() => void save()} disabled={loading}>
          {loading ? t('Saving...') : t('Save Changes')}
        </Button>
      </div>
    </>
  )
}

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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
  type RenderHookResult,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { checkIsActive } from '@/components/layout/lib/url-utils'
import type { NavGroup } from '@/components/layout/types'
import { invalidateModelPricing } from '@/features/model-pricing/api'
import {
  parseSidebarModulesAdmin,
  serializeSidebarModulesAdmin,
} from '@/features/system-settings/maintenance/config'
import {
  MODEL_PRICING_ISSUES_QUERY_KEY,
  type ModelPricingIssue,
} from '@/features/system-settings/models/pricing-issues'
import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { useRequestLogTabs, useSettingsTabs } from '../use-section-tabs'
import { useSidebarConfig } from '../use-sidebar-config'
import { useSidebarData } from '../use-sidebar-data'
import { useSidebarView } from '../use-sidebar-view'

beforeEach(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  useAuthStore.getState().auth.reset()
})

function useConfiguredSidebar() {
  return useSidebarConfig(useSidebarData().navGroups)
}

function sidebarFor(
  admin?: object,
  user?: object,
  canConfigure?: boolean
): RenderHookResult<NavGroup[], unknown>
function sidebarFor<T>(
  admin: object | undefined,
  user: object | undefined,
  canConfigure: boolean | undefined,
  useHook: () => T
): RenderHookResult<T, unknown>
function sidebarFor(
  admin?: object,
  user?: object,
  canConfigure = true,
  useHook: () => unknown = useConfiguredSidebar
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(['status'], {
    SidebarModulesAdmin: admin ? JSON.stringify(admin) : '',
  })
  useAuthStore.getState().auth.setUser({
    id: 1,
    username: 'alice',
    role: 1,
    permissions: { sidebar_settings: canConfigure },
    sidebar_modules: user ? JSON.stringify(user) : '',
  })
  function Wrapper(props: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        {props.children}
      </QueryClientProvider>
    )
  }
  return renderHook(useHook, { wrapper: Wrapper })
}

/** Renders the hook of an entry's tabs under the given module settings. */
function tabsFor(
  useTabs: () => { title: string; url: string }[],
  admin?: object,
  user?: object,
  canConfigure = true
) {
  const { result } = sidebarFor(admin, user, canConfigure, useTabs)
  return result.current.map((tab) => tab.title)
}

describe('settings entry', () => {
  it('old configurations keep every settings page under one entry', () => {
    const admin = { personal: { enabled: true, personal: true, topup: true } }
    const user = { personal: { enabled: true, personal: true } }
    const { result } = sidebarFor(admin, user)
    expect(
      result.current
        .find((group) => group.id === 'account')
        ?.items.map((item) => [item.title, item.url])
    ).toEqual([
      ['Wallet', '/wallet'],
      ['Settings', '/profile'],
    ])
    expect(tabsFor(useSettingsTabs, admin, user)).toEqual([
      'Account',
      'Security & Access',
      'Notifications',
      'Preferences',
      'Audit Logs',
    ])
  })

  it('hiding the profile hides the notifications and preferences with it', () => {
    expect(
      tabsFor(useSettingsTabs, { personal: { enabled: true, personal: false } })
    ).toEqual(['Security & Access', 'Audit Logs'])
  })

  it.each([
    [{ personal: { enabled: true, security: false } }, undefined],
    [{ personal: { enabled: false } }, { personal: { security: true } }],
    [undefined, { personal: { enabled: true, security: false } }],
    [undefined, { personal: { enabled: false } }],
  ])(
    'admin or user disablement hides Security & Access (%j, %j)',
    (admin, user) => {
      expect(tabsFor(useSettingsTabs, admin, user)).not.toContain(
        'Security & Access'
      )
    }
  )

  it('users without sidebar configuration permission retain the admin view', () => {
    expect(
      tabsFor(
        useSettingsTabs,
        undefined,
        { personal: { security: false } },
        false
      )
    ).toContain('Security & Access')
  })

  it('opens the first page left visible, and is gone once none is left', () => {
    const settings = (admin: object) =>
      sidebarFor(admin)
        .result.current.flatMap((group) => group.items)
        .find((item) => item.title === 'Settings')

    expect(
      settings({ personal: { enabled: true, personal: false } })
    ).toMatchObject({ url: '/security' })
    expect(settings({ personal: { enabled: false } })).toMatchObject({
      url: '/usage-logs/audit',
    })
    expect(
      settings({
        personal: { enabled: false },
        console: { enabled: true, audit: false },
      })
    ).toBeUndefined()
  })

  it('stays selected on every page it holds', () => {
    const items = sidebarFor().result.current.flatMap((group) => group.items)
    for (const path of [
      '/profile',
      '/profile/notifications',
      '/security',
      '/usage-logs/audit',
    ]) {
      expect(
        items
          .filter((item) => checkIsActive(path, item))
          .map((item) => item.title)
      ).toEqual(['Settings'])
    }
  })
})

describe('wallet entry', () => {
  it.each(['/wallet', '/wallet/subscriptions', '/wallet/referral'])(
    'is selected on %s',
    (path) => {
      const items = sidebarFor().result.current.flatMap((group) => group.items)
      expect(
        items
          .filter((item) => checkIsActive(path, item))
          .map((item) => item.title)
      ).toEqual(['Wallet'])
    }
  )
})

describe('model square entry', () => {
  it.each(['/pricing', '/pricing/gpt-4o', '/rankings'])(
    'is selected on %s',
    (path) => {
      const items = sidebarFor().result.current.flatMap((group) => group.items)
      expect(
        items
          .filter((item) => checkIsActive(path, item))
          .map((item) => item.title)
      ).toEqual(['Model Square'])
    }
  )
})

describe('request logs and audit logs', () => {
  it('admin settings default Audit Logs to visible and preserve its independent toggle when saved', () => {
    const config = parseSidebarModulesAdmin(
      '{"console":{"enabled":true,"log":true}}'
    )
    expect(config.console.audit).toBe(true)
    config.console.audit = false
    const saved = parseSidebarModulesAdmin(serializeSidebarModulesAdmin(config))
    expect(tabsFor(useSettingsTabs, saved)).not.toContain('Audit Logs')
    expect(tabsFor(useRequestLogTabs, saved)).toContain('Usage Logs')
  })

  it.each([
    [{ console: { enabled: true, audit: false } }, undefined],
    [{ console: { enabled: false } }, { console: { audit: true } }],
    [undefined, { console: { enabled: true, audit: false } }],
    [undefined, { console: { enabled: false } }],
  ])(
    'admin and personal visibility rules can hide Audit Logs (%j, %j)',
    (admin, user) => {
      expect(tabsFor(useSettingsTabs, admin, user)).not.toContain('Audit Logs')
    }
  )

  it('hiding Usage Logs keeps Audit Logs and opens Request Logs at the next log', () => {
    const admin = { console: { enabled: true, log: false } }
    expect(tabsFor(useSettingsTabs, admin)).toContain('Audit Logs')
    expect(tabsFor(useRequestLogTabs, admin)).toEqual([
      'Task Logs',
      'Drawing Logs',
    ])
    expect(
      sidebarFor(admin)
        .result.current.flatMap((group) => group.items)
        .find((item) => item.title === 'Request Logs')
    ).toMatchObject({ url: '/usage-logs/task' })
  })

  it('whoever audits the whole site gets Audit Logs in the admin group instead of Settings', () => {
    const { result } = sidebarFor()
    act(() =>
      useAuthStore
        .getState()
        .auth.setUser({ id: 1, username: 'root', role: ROLE.SUPER_ADMIN })
    )
    expect(
      result.current
        .find((group) => group.id === 'admin')
        ?.items.map((item) => item.title)
    ).toContain('Audit Logs')
  })
})

describe('model pricing badge', () => {
  function issue(modelName: string, pluginKey: string): ModelPricingIssue {
    return {
      model_name: modelName,
      plugin_key: pluginKey,
      plugin_name: pluginKey,
      reason: 'unconfigured',
    }
  }

  /** Lists the sidebar entries of the current view that carry a badge. */
  function BadgedEntries() {
    const { navGroups } = useSidebarView()
    const entries = navGroups
      .flatMap((group) => group.items)
      .flatMap((item) => [item, ...(item.items ?? [])])
      .filter((item) => item.badge)
    return (
      <ul aria-label='Badged entries'>
        {entries.map((item) => (
          <li key={item.title}>{`${item.title}: ${item.badge}`}</li>
        ))}
      </ul>
    )
  }

  async function renderSidebar(
    path: string,
    role: number,
    issues: () => ModelPricingIssue[]
  ) {
    const get = vi.spyOn(api, 'get').mockImplementation(async (url) => ({
      data: {
        success: true,
        data: url === '/api/option/model_pricing/issues' ? issues() : {},
      },
    }))
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    client.setQueryData(['status'], { SidebarModulesAdmin: '' })
    useAuthStore.getState().auth.setUser({ id: 1, username: 'root', role })
    const router = createRouter({
      routeTree: createRootRoute({ component: BadgedEntries }),
      history: createMemoryHistory({ initialEntries: [path] }),
    })
    await router.load()
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    )
    return { client, get }
  }

  function badgedEntries() {
    return screen
      .getByRole('list', { name: 'Badged entries' })
      .querySelectorAll('li')
  }

  it('counts each task model once on the System Settings entry of the main sidebar', async () => {
    await renderSidebar('/dashboard/overview', ROLE.SUPER_ADMIN, () => [
      issue('kling-v3', 'kling'),
      issue('shared-video', 'alpha'),
      issue('shared-video', 'beta'),
    ])

    expect(await screen.findByText('System Settings: 2')).toBeInTheDocument()
    expect(badgedEntries()).toHaveLength(1)
  })

  it('inside System Settings shows the count on Billing & Payment and Model Pricing', async () => {
    await renderSidebar('/system-settings/site', ROLE.SUPER_ADMIN, () => [
      issue('kling-v3', 'kling'),
    ])

    expect(await screen.findByText('Model Pricing: 1')).toBeInTheDocument()
    expect(screen.getByText('Billing & Payment: 1')).toBeInTheDocument()
    expect(badgedEntries()).toHaveLength(2)
  })

  it('follows plugin changes and saved prices without a page reload', async () => {
    let issues = [issue('kling-v3', 'kling')]
    const { client } = await renderSidebar(
      '/dashboard/overview',
      ROLE.SUPER_ADMIN,
      () => issues
    )
    await screen.findByText('System Settings: 1')

    // A plugin action refreshes the count it may have changed.
    issues = [issue('kling-v3', 'kling'), issue('vidu-q3', 'vidu')]
    await act(() =>
      client.invalidateQueries({ queryKey: MODEL_PRICING_ISSUES_QUERY_KEY })
    )
    expect(await screen.findByText('System Settings: 2')).toBeInTheDocument()

    // Every pricing save runs this invalidation.
    issues = []
    await act(() => invalidateModelPricing(client))
    await waitFor(() => expect(badgedEntries()).toHaveLength(0))
  })

  it('never asks for the count below the super administrator role', async () => {
    const { get } = await renderSidebar(
      '/dashboard/overview',
      ROLE.ADMIN,
      () => [issue('kling-v3', 'kling')]
    )

    expect(
      await screen.findByRole('list', { name: 'Badged entries' })
    ).toBeInTheDocument()
    expect(get).not.toHaveBeenCalledWith('/api/option/model_pricing/issues')
    expect(badgedEntries()).toHaveLength(0)
  })
})

describe('asset library sidebar entry', () => {
  function urlsWith(status: object) {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    client.setQueryData(['status'], { SidebarModulesAdmin: '', ...status })
    useAuthStore.getState().auth.setUser({ id: 1, username: 'alice', role: 1 })
    function Wrapper(props: { children: ReactNode }) {
      return (
        <QueryClientProvider client={client}>
          {props.children}
        </QueryClientProvider>
      )
    }
    const { result } = renderHook(
      () => useSidebarConfig(useSidebarData().navGroups),
      { wrapper: Wrapper }
    )
    return result.current.flatMap((group) =>
      group.items.map((item) => ('url' in item ? item.url : undefined))
    )
  }

  it('given the asset library enabled, the entry follows Request Logs', () => {
    const urls = urlsWith({ asset_library_enabled: true })
    expect(urls.indexOf('/asset-library')).toBe(
      urls.indexOf('/usage-logs/common') + 1
    )
  })

  it('given the asset library disabled, there is no entry', () => {
    expect(urlsWith({ asset_library_enabled: false })).not.toContain(
      '/asset-library'
    )
  })
})

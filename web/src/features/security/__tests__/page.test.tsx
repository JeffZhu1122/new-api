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
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountSettings } from '@/features/profile/components/account-settings'
import { NotificationSettings } from '@/features/profile/components/notification-settings'
import { SettingsLayout } from '@/features/profile/components/settings-layout'
import type { UserProfile } from '@/features/profile/types'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { Security } from '../compact/security'

const profile: UserProfile = {
  id: 1,
  username: 'alice',
  display_name: 'Alice',
  role: 1,
  group: 'default',
  quota: 1000000,
  used_quota: 0,
  request_count: 0,
  status: 1,
  aff_count: 0,
  aff_quota: 0,
  aff_history_quota: 0,
  created_time: 0,
  setting: JSON.stringify({
    notify_type: 'email',
    quota_warning_threshold: 500000,
  }),
}

beforeEach(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  useAuthStore
    .getState()
    .auth.setUser({ ...profile, permissions: { sidebar_settings: false } })
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/user/access_tokens') {
      return { data: { success: true, data: { items: [], legacy: null } } }
    }
    if (url === '/api/user/access_tokens/catalog') {
      return {
        data: {
          success: true,
          data: { groups: [], max_tokens: 20, default_expiry_days: 30 },
        },
      }
    }
    if (url === '/api/user/self') {
      return { data: { success: true, data: profile } }
    }
    if (url === '/api/user/passkey') {
      return { data: { success: true, data: { enabled: false } } }
    }
    if (url === '/api/user/2fa/status') {
      return {
        data: {
          success: true,
          data: { enabled: false, locked: false, backup_codes_remaining: 0 },
        },
      }
    }
    if (url === '/api/user/oauth/bindings') {
      return { data: { success: true, data: [] } }
    }
    if (url === '/api/data/overview/self') {
      return { data: { success: true, data: { usage: null } } }
    }
    if (url === '/api/user/sessions') {
      return { data: { success: true, data: [] } }
    }
    throw new Error(`Unexpected GET ${url}`)
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  useAuthStore.getState().auth.reset()
  vi.restoreAllMocks()
})

/** Answers as usual, with these fields on the profile. */
function withProfile(fields: Partial<UserProfile>) {
  const answer = vi.mocked(api.get).getMockImplementation()
  return async (url: string) =>
    url === '/api/user/self'
      ? { data: { success: true, data: { ...profile, ...fields } } }
      : answer?.(url)
}

async function renderPage(path = '/security', status = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(['status'], {
    ...status,
    checkin_enabled: false,
    wechat_login: true,
    github_oauth: true,
    oidc_enabled: true,
    custom_oauth_providers: [
      {
        id: 1,
        name: 'Gitea',
        slug: 'gitea',
        client_id: 'test-client',
        authorization_endpoint: 'https://example.com/oauth/authorize',
        scopes: 'openid',
      },
    ],
  })
  const root = createRootRoute({ component: SettingsLayout })
  const pages = [
    ['/profile', AccountSettings],
    ['/profile/notifications', NotificationSettings],
    ['/security', Security],
  ] as const
  const router = createRouter({
    routeTree: root.addChildren(
      pages.map(([url, component]) =>
        createRoute({ getParentRoute: () => root, path: url, component })
      )
    ),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  await router.load()
  const rendered = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return { ...rendered, router }
}

describe('settings pages', () => {
  it('gives every part of account security its own named section', async () => {
    await renderPage()
    const login = await screen.findByRole('region', {
      name: 'Login & Authentication',
    })
    expect(
      screen
        .getAllByRole('region')
        .map((region) => within(region).getAllByRole('heading')[0].textContent)
    ).toEqual(['Login & Authentication', 'Login sessions', 'Access tokens'])
    expect(
      within(login).getByRole('button', { name: 'Change Password' })
    ).toBeVisible()
    expect(within(login).getByText('Passkey Login')).toBeVisible()
    expect(within(login).getByText('Two-Factor Authentication')).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Enable' })).toBeVisible()
    expect(await screen.findByText('No active login sessions')).toBeVisible()
    expect(
      screen.getByRole('switch', { name: 'Record IP Address' })
    ).toBeVisible()
  })

  it('built-in and custom login methods share one list with a count', async () => {
    vi.mocked(api.get).mockImplementation(
      withProfile({ email: 'alice@example.com' })
    )
    await renderPage('/profile')
    const methods = await screen.findByRole('list', { name: 'Login methods' })
    expect(within(methods).getAllByRole('listitem')).toHaveLength(5)
    expect(
      within(methods).getByRole('button', { name: 'Link Gitea' })
    ).toBeEnabled()
    // A linked method is not a button itself, so a stray click changes nothing.
    expect(
      within(methods).queryByRole('button', { name: 'Link Email' })
    ).not.toBeInTheDocument()
    expect(
      within(methods).getByRole('button', { name: 'Change Email' })
    ).toBeEnabled()
    expect(screen.getByText('1 of 5 linked')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Account' })).toBeVisible()
  })

  it('an account without a password is told to set one before unlinking', async () => {
    vi.mocked(api.get).mockImplementation(withProfile({ has_password: false }))
    const user = userEvent.setup()
    await renderPage('/profile')
    expect(await screen.findByText('No login password yet')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Set Password' }))
    expect(
      await screen.findByRole('dialog', { name: 'Set Password' })
    ).toBeVisible()
  })

  it('shows how much of the protection is set up and marks the security tab', async () => {
    await renderPage('/profile')
    // Password only: no email, two-factor authentication or passkey.
    expect(await screen.findByText('1/4')).toBeVisible()
    expect(screen.getByText('Password: Set up')).toBeInTheDocument()
    expect(screen.getByText('Passkey: Not set up')).toBeInTheDocument()
    expect(
      within(screen.getByRole('tab', { name: /Security & Access/ })).getByText(
        'Needs attention'
      )
    ).toBeInTheDocument()
  })

  it('leaves a protection that failed to load out of the count', async () => {
    const answer = vi.mocked(api.get).getMockImplementation()
    vi.mocked(api.get).mockImplementation(async (url) => {
      if (url === '/api/user/passkey') throw new Error('offline')
      return answer?.(url)
    })
    await renderPage('/profile')
    expect(await screen.findByText('1/3')).toBeVisible()
  })

  it('saves a new display name and shows it right away', async () => {
    const saved = { ...profile }
    vi.mocked(api.get).mockImplementation(withProfile(saved))
    const put = vi.spyOn(api, 'put').mockImplementation(async (_url, body) => {
      Object.assign(saved, body)
      return { data: { success: true } }
    })
    const user = userEvent.setup()
    await renderPage('/profile')
    await user.click(
      await screen.findByRole('button', { name: 'Edit display name' })
    )
    const input = await screen.findByRole('textbox', { name: 'Display Name' })
    await user.clear(input)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a display name')).toBeVisible()
    expect(put).not.toHaveBeenCalled()

    await user.type(input, 'Alice Lin')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByRole('heading', { name: 'Alice Lin' })
    ).toBeInTheDocument()
    expect(put.mock.calls[0].slice(0, 2)).toEqual([
      '/api/user/self',
      { display_name: 'Alice Lin' },
    ])
    expect(useAuthStore.getState().auth.user?.display_name).toBe('Alice Lin')
  })

  it('keeps the login methods in reach when the site hides the account page', async () => {
    await renderPage('/security', {
      SidebarModulesAdmin: JSON.stringify({
        personal: { enabled: true, personal: false },
      }),
    })
    expect(
      await screen.findByRole('list', { name: 'Login methods' })
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Delete Account' })).toBeVisible()
  })

  it('the password action opens the existing dialog by keyboard and Escape closes it', async () => {
    const user = userEvent.setup()
    await renderPage()
    const action = await screen.findByRole('button', {
      name: 'Change Password',
    })
    action.focus()
    await user.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog', {
      name: 'Change Password',
    })
    expect(within(dialog).getByLabelText('Current Password')).toBeVisible()
    expect(
      within(dialog).getByLabelText('New Password', { exact: true })
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    )
  })

  it('notifications do not load the login sessions or offer security controls', async () => {
    await renderPage('/profile/notifications')
    expect(
      await screen.findByRole('button', { name: 'Save Settings' })
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Change Password' })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('switch', { name: 'Record IP Address' })
    ).not.toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalledWith('/api/user/sessions')
  })

  it('a failed profile load offers retry before exposing account actions', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { success: false } })
    const user = userEvent.setup()
    await renderPage()
    expect(await screen.findByText('Failed to load profile')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Change Password' })
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(
      await screen.findByRole('button', { name: 'Change Password' })
    ).toBeVisible()
  })
})

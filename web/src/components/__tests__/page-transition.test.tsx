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
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { AnimatedOutlet } from '../page-transition'

// The test setup asks for reduced motion, which skips the transition.
vi.mock('motion/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('motion/react')>()),
  useReducedMotion: () => false,
}))

/** A console whose settings share a frame, next to a page without one. */
async function renderConsole(path: string) {
  const root = createRootRoute()
  const shell = createRoute({
    getParentRoute: () => root,
    id: '_console',
    component: AnimatedOutlet,
  })
  const settings = createRoute({
    getParentRoute: () => shell,
    path: '/settings',
    component: () => (
      <>
        <input aria-label='Frame' />
        <Outlet />
      </>
    ),
  })
  const account = createRoute({
    getParentRoute: () => settings,
    path: '/account',
    component: () => <h1>Account</h1>,
  })
  const alerts = createRoute({
    getParentRoute: () => settings,
    path: '/alerts',
    component: () => <h1>Alerts</h1>,
  })
  const keys = createRoute({
    getParentRoute: () => shell,
    path: '/keys/$section',
    component: () => <input aria-label='Keys' />,
  })
  const router = createRouter({
    routeTree: root.addChildren([
      shell.addChildren([settings.addChildren([account, alerts]), keys]),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(<RouterProvider router={router as never} />)
  await screen.findAllByRole('textbox')
  return (to: string) => act(() => router.navigate({ to }))
}

it('keeps the frame shared by two pages when moving between them', async () => {
  const navigate = await renderConsole('/settings/account')
  await userEvent.type(screen.getByLabelText('Frame'), 'draft')

  await navigate('/settings/alerts')

  expect(await screen.findByRole('heading', { name: 'Alerts' })).toBeVisible()
  expect(screen.getByLabelText('Frame')).toHaveValue('draft')
})

it('keeps a page when only the parameters in its address change', async () => {
  const navigate = await renderConsole('/keys/one')
  await userEvent.type(screen.getByLabelText('Keys'), 'draft')

  await navigate('/keys/two')

  expect(screen.getByLabelText('Keys')).toHaveValue('draft')
})

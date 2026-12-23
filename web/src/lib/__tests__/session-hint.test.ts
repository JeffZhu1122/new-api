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
import { afterEach, expect, test, vi } from 'vitest'

import { hasSessionHint } from '../session-hint'

afterEach(() => vi.restoreAllMocks())

test.each([
  ['the current hint', 'theme=dark; auth_hint=1', true],
  ['the hint written with secure cookies', '__Secure-auth_hint=1', true],
  ['a hint from before the rename', 'new_api_has_session=1; a=b', true],
  ['no cookies', '', false],
  ['only unrelated cookies', 'a=auth_hint; my_auth_hint=1', false],
])('with %s reports the session as expected', (_name, cookies, expected) => {
  vi.spyOn(document, 'cookie', 'get').mockReturnValue(cookies)

  expect(hasSessionHint()).toBe(expected)
})

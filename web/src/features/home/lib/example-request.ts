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

/** This site's API address: the configured one, else the page's own origin. */
export function resolveBaseUrl(serverAddress: unknown): string {
  const configured =
    typeof serverAddress === 'string' ? serverAddress.trim() : ''
  const base = configured || window.location.origin
  return base.replace(/\/+$/, '')
}

/**
 * The curl call the built-in home pages show, one entry per line: address,
 * key, content type, then the body that names the model.
 */
export function buildExampleRequest(baseUrl: string) {
  return [
    `curl ${baseUrl}/v1/chat/completions \\`,
    '  -H "Authorization: Bearer $API_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"model": "MODEL_ID", "messages": [{"role": "user", "content": "Hello"}]}\'',
  ] as const
}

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

/** What a special domain does instead of showing the site. */
export const SPECIAL_DOMAIN_BLANK = 'blank'

export type SpecialDomain = {
  domain: string
  type: string
}

function parseList(value: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** The ExtraServerAddresses option: a JSON array of addresses. */
export function parseServerAddresses(value: string): string[] {
  return parseList(value).filter((item) => typeof item === 'string')
}

/** The SpecialDomains option: a JSON array of domains with their type. */
export function parseSpecialDomains(value: string): SpecialDomain[] {
  return parseList(value).flatMap((item) => {
    const { domain, type } = (item ?? {}) as Partial<SpecialDomain>
    return typeof domain === 'string' && typeof type === 'string'
      ? [{ domain, type }]
      : []
  })
}

/**
 * The address as the backend stores it, or null when it is not a plain
 * http(s) address. The backend refuses the same ones.
 */
export function normalizeServerAddress(value: string): string | null {
  try {
    const url = new URL(value.trim())
    const plain =
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password &&
      !url.hostname.includes('*')
    return plain ? url.origin : null
  } catch {
    return null
  }
}

/** The bare domain of what was typed or pasted, or null when there is none. */
export function normalizeDomain(value: string): string | null {
  const text = value.trim()
  try {
    const { hostname } = new URL(
      text.includes('://') ? text : `https://${text}`
    )
    return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(hostname) ? hostname : null
  } catch {
    return null
  }
}

/** The first entry whose key already came up before it, if any. */
export function findRepeated(keys: string[]): string | undefined {
  return keys.find((key, index) => keys.indexOf(key) < index)
}

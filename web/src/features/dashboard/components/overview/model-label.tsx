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
import { getLobeIcon } from '@/lib/lobe-icon'
import { resolveModelProvider } from '@/lib/model-provider'

/** A model's name behind its maker's logo. */
export function ModelLabel(props: { name: string }) {
  const provider = resolveModelProvider(props.name)
  return (
    <span className='flex min-w-0 items-center gap-2'>
      <span
        aria-hidden='true'
        className='flex size-5 shrink-0 items-center justify-center'
      >
        {provider?.icon ? (
          getLobeIcon(provider.icon, 18)
        ) : (
          <span className='bg-muted text-muted-foreground flex size-5 items-center justify-center rounded-full text-[10px] font-medium uppercase'>
            {props.name.charAt(0)}
          </span>
        )}
      </span>
      <span className='truncate' title={props.name}>
        {props.name}
      </span>
    </span>
  )
}

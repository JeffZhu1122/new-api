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
import { ChevronDown, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'

import { useApiAddresses } from '../hooks/use-api-addresses'
import { ApiAddressPanel } from './api-address-panel'

/** The address that goes with a key, and the site's other ones on demand. */
export function ApiAddressBar() {
  const { t } = useTranslation()
  const { addresses, loading } = useApiAddresses()
  const [first] = addresses

  return (
    <div className='bg-muted/40 flex min-h-10 min-w-0 items-center gap-2 rounded-lg border px-3 py-1'>
      <Globe
        aria-hidden='true'
        className='text-muted-foreground size-4 shrink-0'
      />
      <span className='text-muted-foreground text-sm whitespace-nowrap max-sm:sr-only'>
        {t('Base URL')}
      </span>
      {loading ? (
        <Skeleton className='h-4 w-48' />
      ) : (
        <>
          <code
            title={first.route}
            className='min-w-0 truncate text-sm select-text'
          >
            {first.url}
          </code>
          <CopyButton
            value={first.url}
            size='sm'
            tooltip={t('Copy API URL')}
            aria-label={`${t('Copy API URL')}: ${first.url}`}
          />
        </>
      )}
      {!loading && addresses.length > 1 && (
        <Popover>
          <PopoverTrigger
            render={
              <Button variant='ghost' size='sm' className='ms-auto shrink-0' />
            }
          >
            {t('All addresses')}
            <ChevronDown aria-hidden='true' />
          </PopoverTrigger>
          <ApiAddressPanel addresses={addresses} loading={loading} />
        </Popover>
      )}
    </div>
  )
}

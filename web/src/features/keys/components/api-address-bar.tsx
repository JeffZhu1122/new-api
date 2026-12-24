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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@/components/ui/item'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useApiInfo } from '@/features/dashboard/hooks/use-status-data'
import { useStatus } from '@/hooks/use-status'

/** The address that goes with a key, and the site's other ones on demand. */
export function ApiAddressBar() {
  const { t } = useTranslation()
  const { status, loading } = useStatus()
  const { items } = useApiInfo()
  const serverAddress =
    (typeof status?.server_address === 'string' &&
      status.server_address.trim()) ||
    ''
  const addresses = items.length
    ? items
    : [
        {
          url: serverAddress || window.location.origin,
          route: serverAddress ? t('Default API address') : t('Current domain'),
          description: '',
        },
      ]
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
          <PopoverContent
            align='end'
            className='max-h-[min(28rem,var(--available-height))] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto'
          >
            <PopoverTitle>{t('API Addresses')}</PopoverTitle>
            <ItemGroup>
              {addresses.map((address) => (
                <Item
                  key={address.url}
                  role='listitem'
                  variant='muted'
                  size='xs'
                  className='flex-nowrap items-start'
                >
                  <ItemContent className='min-w-0 gap-1'>
                    <ItemTitle className='line-clamp-none break-all'>
                      {address.route}
                    </ItemTitle>
                    <code className='text-xs break-all select-text'>
                      {address.url}
                    </code>
                    {address.description && (
                      <ItemDescription className='line-clamp-none break-words'>
                        {address.description}
                      </ItemDescription>
                    )}
                  </ItemContent>
                  <ItemActions>
                    <CopyButton
                      value={address.url}
                      size='sm'
                      tooltip={t('Copy API URL')}
                      aria-label={`${t('Copy API URL')}: ${address.url}`}
                    />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

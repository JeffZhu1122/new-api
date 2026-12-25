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
import { Boxes, ChevronDown, Globe, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { usePageLayout } from '@/context/page-layout-provider'

import { useApiAddresses } from '../hooks/use-api-addresses'
import { useApiKeyOwner } from '../hooks/use-api-key-owner'
import { ApiAddressPanel } from './api-address-panel'
import { useApiKeys } from './api-keys-provider'
import { GroupModelsSheet } from './group-models-sheet'

export function ApiKeysPrimaryButtons() {
  const { t } = useTranslation()
  const { setOpen } = useApiKeys()
  const owner = useApiKeyOwner()
  const [groupModelsOpen, setGroupModelsOpen] = useState(false)

  const compact = usePageLayout() === 'compact'
  const { addresses, loading } = useApiAddresses()

  // Addresses and group models describe the signed-in user's own access.
  if (owner) {
    return (
      <Button size='sm' onClick={() => setOpen('create')}>
        <Plus className='h-4 w-4' />
        {t('Create API Key')}
      </Button>
    )
  }

  return (
    <div className='flex flex-wrap gap-2'>
      {/* The compact layout has an address bar above the table instead. */}
      {!compact && (
        <Popover>
          <PopoverTrigger render={<Button variant='outline' size='sm' />}>
            <Globe aria-hidden='true' />
            {t('API Addresses')}
            <ChevronDown aria-hidden='true' />
          </PopoverTrigger>
          <ApiAddressPanel addresses={addresses} loading={loading} />
        </Popover>
      )}
      <Button
        variant='outline'
        size='sm'
        onClick={() => setGroupModelsOpen(true)}
      >
        <Boxes aria-hidden='true' />
        {t('Groups & Models')}
      </Button>
      <GroupModelsSheet
        open={groupModelsOpen}
        onOpenChange={setGroupModelsOpen}
      />
      <Button size='sm' onClick={() => setOpen('create')}>
        <Plus className='h-4 w-4' />
        {t('Create API Key')}
      </Button>
    </div>
  )
}

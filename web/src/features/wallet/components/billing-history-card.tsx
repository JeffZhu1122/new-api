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
import { Search, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { StatusBadge } from '@/components/status-badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { TitledCard } from '@/components/ui/titled-card'
import { formatCurrencyFromUSD } from '@/lib/currency'
import { formatNumber } from '@/lib/format'

import { useBillingHistory } from '../hooks/use-billing-history'
import {
  getStatusConfig,
  getPaymentMethodName,
  formatTimestamp,
} from '../lib/billing'
import type { TopupRecord } from '../types'

function BillingRow(props: {
  record: TopupRecord
  showUser: boolean
  action?: ReactNode
}) {
  const { t } = useTranslation()
  const { record } = props
  const status = getStatusConfig(record.status)

  return (
    <li className='flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5'>
      <div className='min-w-0 flex-1 basis-52'>
        <div className='flex min-w-0 items-center gap-1'>
          <code className='truncate font-mono text-xs'>{record.trade_no}</code>
          <CopyButton
            value={record.trade_no}
            className='size-6'
            iconClassName='size-3'
            aria-label={t('Copy')}
          />
          {props.showUser && record.user_id != null && (
            <StatusBadge
              label={`${t('User ID')}: ${record.user_id}`}
              variant='neutral'
              size='sm'
              copyText={String(record.user_id)}
            />
          )}
        </div>
        <div className='text-muted-foreground text-xs'>
          {formatTimestamp(record.create_time)}
          {' · '}
          {getPaymentMethodName(record.payment_method, t)}
        </div>
      </div>
      <div className='flex items-center gap-4'>
        <div className='text-right'>
          <div className='text-sm font-semibold tabular-nums'>
            {formatCurrencyFromUSD(record.amount, {
              digitsLarge: 2,
              digitsSmall: 2,
              abbreviate: false,
            })}
          </div>
          <div className='text-muted-foreground text-xs tabular-nums'>
            {t('Payment')} {formatNumber(record.money)}
          </div>
        </div>
        <div className='min-w-16'>
          <StatusBadge
            label={t(status.label)}
            variant={status.variant}
            showDot
            copyable={false}
          />
        </div>
        {props.action}
      </div>
    </li>
  )
}

/** The account's top-up orders; administrators see everyone's. */
export function BillingHistoryCard() {
  const { t } = useTranslation()
  const {
    records,
    total,
    page,
    pageSize,
    keyword,
    loading,
    completing,
    isAdmin,
    handlePageChange,
    handlePageSizeChange,
    handleSearch,
    handleCompleteOrder,
  } = useBillingHistory()
  const [confirmTradeNo, setConfirmTradeNo] = useState<string | null>(null)
  const totalPages = Math.ceil(total / pageSize)

  const handleConfirmComplete = async () => {
    if (confirmTradeNo && (await handleCompleteOrder(confirmTradeNo))) {
      setConfirmTradeNo(null)
    }
  }

  return (
    <>
      <TitledCard
        title={t('Billing History')}
        action={
          <div className='relative w-full sm:w-64'>
            <Search className='text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
            <Input
              placeholder={t('Search by order number...')}
              value={keyword}
              onChange={(e) => handleSearch(e.target.value)}
              className='pl-8'
            />
          </div>
        }
        contentClassName='p-0 sm:p-0'
      >
        {loading && records.length === 0 && (
          <div className='space-y-3 p-4 sm:p-5'>
            {['first', 'second', 'third'].map((key) => (
              <Skeleton key={key} className='h-10 w-full' />
            ))}
          </div>
        )}
        {!loading && records.length === 0 && (
          <div className='text-muted-foreground px-4 py-10 text-center text-sm'>
            {keyword
              ? t('Try adjusting your search')
              : t('No billing records found')}
          </div>
        )}
        {records.length > 0 && (
          <>
            <ul className='divide-y' aria-busy={loading}>
              {records.map((record) => (
                <BillingRow
                  key={record.id}
                  record={record}
                  showUser={isAdmin}
                  action={
                    isAdmin && record.status === 'pending' ? (
                      <Button
                        size='sm'
                        variant='outline'
                        onClick={() => setConfirmTradeNo(record.trade_no)}
                        disabled={completing}
                      >
                        {t('Complete Order')}
                      </Button>
                    ) : null
                  }
                />
              ))}
            </ul>
            <div className='text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs sm:px-5'>
              <span>
                {t('Showing')} {(page - 1) * pageSize + 1}-
                {Math.min(page * pageSize, total)} {t('of')} {total}
              </span>
              <div className='flex items-center gap-2'>
                <Select
                  items={[
                    { value: '10', label: t('10 / page') },
                    { value: '20', label: t('20 / page') },
                    { value: '50', label: t('50 / page') },
                    { value: '100', label: t('100 / page') },
                  ]}
                  value={pageSize.toString()}
                  onValueChange={(value) =>
                    value !== null &&
                    handlePageSizeChange(Number.parseInt(value))
                  }
                >
                  <SelectTrigger className='w-28'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      <SelectItem value='10'>{t('10 / page')}</SelectItem>
                      <SelectItem value='20'>{t('20 / page')}</SelectItem>
                      <SelectItem value='50'>{t('50 / page')}</SelectItem>
                      <SelectItem value='100'>{t('100 / page')}</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Button
                  variant='outline'
                  size='icon-sm'
                  aria-label={t('Previous page')}
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft />
                </Button>
                <span className='tabular-nums'>
                  {page} / {totalPages}
                </span>
                <Button
                  variant='outline'
                  size='icon-sm'
                  aria-label={t('Next page')}
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page >= totalPages}
                >
                  <ChevronRight />
                </Button>
              </div>
            </div>
          </>
        )}
      </TitledCard>

      {/* Confirm Complete Order Dialog */}
      <AlertDialog
        open={!!confirmTradeNo}
        onOpenChange={(open) => !open && setConfirmTradeNo(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Complete Order')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                'Are you sure you want to manually complete this order? The user will be credited with the corresponding quota.'
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={completing}>
              {t('Cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmComplete}
              disabled={completing}
            >
              {completing ? t('Processing...') : t('Confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { Turnstile } from '@/components/turnstile'
import { Button } from '@/components/ui/button'
import { SELF_BALANCE_QUERY_KEY } from '@/hooks/use-self-balance'
import { useStatus } from '@/hooks/use-status'
import { formatQuotaWithCurrency } from '@/lib/currency'
import dayjs from '@/lib/dayjs'
import { handleServerError } from '@/lib/handle-server-error'

import { performCheckin } from '../api'
import { checkinStatusQueryOptions } from '../lib/checkin'

/** Collects today's check-in reward. Renders nothing while check-in is off. */
export function CheckinButton(props: {
  variant?: 'default' | 'outline'
  className?: string
  onCheckedIn?: () => void
}) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const queryClient = useQueryClient()
  const enabled = status?.checkin_enabled === true
  const siteKey = status?.turnstile_site_key || ''
  const turnstileEnabled = !!status?.turnstile_check && !!siteKey
  const [submitting, setSubmitting] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [widgetKey, setWidgetKey] = useState(0)
  const { data } = useQuery({
    ...checkinStatusQueryOptions(dayjs().format('YYYY-MM')),
    enabled,
  })

  if (!enabled || !data) return null

  const needsTurnstile = (message?: string) =>
    turnstileEnabled &&
    (typeof message !== 'string' || message.includes('Turnstile'))

  const checkIn = async (token?: string) => {
    setSubmitting(true)
    try {
      const res = await performCheckin(token)
      if (res.success && res.data) {
        toast.success(
          `${t('Check-in successful! Received')} ${formatQuotaWithCurrency(res.data.quota_awarded)}`
        )
        setVerifying(false)
        void queryClient.invalidateQueries({ queryKey: ['checkin-status'] })
        void queryClient.invalidateQueries({ queryKey: SELF_BALANCE_QUERY_KEY })
        props.onCheckedIn?.()
        return
      }
      if (needsTurnstile(res.message)) {
        if (!token) {
          setVerifying(true)
          return
        }
        setWidgetKey((key) => key + 1)
      }
      handleServerError(res, t('Check-in failed'))
    } catch (error) {
      handleServerError(error, t('Check-in failed'))
    } finally {
      setSubmitting(false)
    }
  }

  const checkedIn = data.stats?.checked_in_today === true

  return (
    <>
      <Button
        size='sm'
        variant={props.variant}
        className={props.className}
        disabled={submitting || checkedIn}
        onClick={() => void checkIn()}
      >
        {checkedIn ? t('Checked in') : t('Check in now')}
      </Button>
      <Dialog
        open={verifying}
        onOpenChange={(open) => {
          setVerifying(open)
          if (!open) setWidgetKey((key) => key + 1)
        }}
        title={t('Security Check')}
        contentClassName='sm:max-w-md'
        contentHeight='auto'
        bodyClassName='space-y-4'
      >
        <div className='text-muted-foreground text-sm'>
          {t('Please complete the security check to continue.')}
        </div>
        <div className='flex justify-center py-4'>
          <Turnstile
            key={widgetKey}
            siteKey={siteKey}
            onVerify={(token) => void checkIn(token)}
            onExpire={() => setWidgetKey((key) => key + 1)}
          />
        </div>
      </Dialog>
    </>
  )
}

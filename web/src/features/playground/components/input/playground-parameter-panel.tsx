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
import { SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PromptInputButton } from '@/components/ai-elements/prompt-input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

import {
  getParameterControlValueText,
  normalizeParameterNumberValue,
  PLAYGROUND_PARAMETER_CONTROLS,
  type PlaygroundParameterKey,
} from '../../lib/parameters/playground-parameters'
import type { ParameterEnabled, PlaygroundConfig } from '../../types'

const PLAYGROUND_PARAMETER_PANEL_ID = 'playground-parameters'

type PlaygroundParameterPanelProps = {
  config: PlaygroundConfig
  disabled?: boolean
  onConfigChange: <K extends keyof PlaygroundConfig>(
    key: K,
    value: PlaygroundConfig[K]
  ) => void
  onParameterEnabledChange: (
    key: PlaygroundParameterKey,
    value: boolean
  ) => void
  parameterEnabled: ParameterEnabled
}

function PlaygroundParameterContent({
  config,
  disabled,
  onConfigChange,
  onParameterEnabledChange,
  parameterEnabled,
}: PlaygroundParameterPanelProps) {
  const { t } = useTranslation()

  const updateParameterConfig = (
    key: PlaygroundParameterKey,
    value: number | null
  ) => {
    if (key === 'seed') {
      onConfigChange('seed', value)
      return
    }

    onConfigChange(key, value ?? 0)
  }

  return (
    <div className='min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain px-4'>
      {PLAYGROUND_PARAMETER_CONTROLS.map((control) => {
        const enabled = parameterEnabled[control.key]
        const value = config[control.key]
        const controlId = `playground-${control.key}`

        return (
          <div
            className={cn(
              'grid gap-2 py-4 transition-opacity',
              (!enabled || disabled) && 'opacity-55'
            )}
            key={control.key}
          >
            <div className='flex items-start justify-between gap-3'>
              <div className='min-w-0 space-y-1'>
                <div className='flex min-w-0 items-center gap-2'>
                  <label
                    className='truncate text-sm leading-5 font-medium'
                    htmlFor={controlId}
                  >
                    {t(control.labelKey)}
                  </label>
                  <Badge
                    className='h-5 max-w-24 shrink-0 px-1.5 font-mono text-[11px]'
                    variant='outline'
                  >
                    {t(getParameterControlValueText(control.key, value))}
                  </Badge>
                </div>
                <p className='text-muted-foreground text-xs leading-4'>
                  {t(control.descriptionKey)}
                </p>
              </div>

              <Switch
                aria-label={t('Enable {{parameter}}', {
                  parameter: t(control.labelKey),
                })}
                checked={enabled}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  onParameterEnabledChange(control.key, checked)
                }
                size='sm'
              />
            </div>

            {control.valueType === 'slider' ? (
              <Slider
                className='py-1.5'
                disabled={disabled || !enabled}
                id={controlId}
                max={control.max}
                min={control.min}
                onValueChange={(nextValue) => {
                  const firstValue = Array.isArray(nextValue)
                    ? nextValue[0]
                    : nextValue
                  updateParameterConfig(
                    control.key,
                    normalizeParameterNumberValue(control.key, firstValue)
                  )
                }}
                step={control.step}
                value={[Number(value)]}
              />
            ) : (
              <Input
                disabled={disabled || !enabled}
                id={controlId}
                inputMode='numeric'
                max={control.max}
                min={control.min}
                onChange={(event) => {
                  updateParameterConfig(
                    control.key,
                    normalizeParameterNumberValue(
                      control.key,
                      event.target.value
                    )
                  )
                }}
                step={control.step}
                type='number'
                value={value ?? ''}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

/** The parameters beside the conversation, on screens wide enough for both. */
export function PlaygroundParameterPanel(
  props: PlaygroundParameterPanelProps & { onClose: () => void }
) {
  const { t } = useTranslation()

  return (
    <aside
      id={PLAYGROUND_PARAMETER_PANEL_ID}
      aria-label={t('Parameter settings')}
      className='bg-background flex w-80 shrink-0 flex-col border-s'
    >
      <div className='flex items-start justify-between gap-2 border-b px-4 py-3'>
        <div className='space-y-0.5'>
          <h2 className='text-sm font-semibold'>{t('Parameter settings')}</h2>
          <p className='text-muted-foreground text-xs'>
            {t('Only enabled parameters are sent with the request.')}
          </p>
        </div>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label={t('Close')}
          onClick={props.onClose}
        >
          <XIcon />
        </Button>
      </div>
      <PlaygroundParameterContent {...props} />
    </aside>
  )
}

/**
 * Shows and hides the parameter panel. Without room for one (no `panel`), the
 * parameters open in a sheet instead.
 */
export function PlaygroundParameterButton(
  props: PlaygroundParameterPanelProps & {
    panel?: { open: boolean; onOpenChange: (open: boolean) => void }
  }
) {
  const { t } = useTranslation()
  const { panel } = props
  const activeCount = PLAYGROUND_PARAMETER_CONTROLS.filter(
    (control) => props.parameterEnabled[control.key]
  ).length

  const trigger = (
    <PromptInputButton
      aria-label={t('Parameters')}
      aria-expanded={panel?.open}
      aria-controls={panel?.open ? PLAYGROUND_PARAMETER_PANEL_ID : undefined}
      className={cn(
        'text-muted-foreground hover:text-foreground hover:bg-muted/70 relative font-medium',
        panel?.open && 'bg-muted text-foreground'
      )}
      disabled={props.disabled}
      onClick={panel ? () => panel.onOpenChange(!panel.open) : undefined}
      variant='ghost'
    >
      <SlidersHorizontalIcon size={16} />
      <span className='bg-primary text-primary-foreground absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] leading-none font-semibold'>
        {activeCount}
      </span>
    </PromptInputButton>
  )
  const tooltip = (
    <TooltipContent>
      <p>{t('Parameters')}</p>
    </TooltipContent>
  )

  if (panel) {
    return (
      <Tooltip>
        <TooltipTrigger render={trigger} />
        {tooltip}
      </Tooltip>
    )
  }

  return (
    <Sheet>
      <Tooltip>
        <TooltipTrigger render={<SheetTrigger render={trigger} />} />
        {tooltip}
      </Tooltip>
      <SheetContent
        className='max-h-[85vh] gap-0 overflow-hidden rounded-t-xl'
        side='bottom'
      >
        <SheetHeader>
          <SheetTitle>{t('Parameter settings')}</SheetTitle>
          <SheetDescription>
            {t('Only enabled parameters are sent with the request.')}
          </SheetDescription>
        </SheetHeader>
        <PlaygroundParameterContent {...props} />
      </SheetContent>
    </Sheet>
  )
}

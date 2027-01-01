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
import { z } from 'zod'

import { parseQuotaFromDollars, quotaUnitsToEditableAmount } from '@/lib/format'

import {
  CLAUDE_FIELD_PASSTHROUGH_TYPES,
  CHANNEL_TYPE_NEW_API,
  CHANNEL_TYPE_OLLAMA,
  CHANNEL_TYPE_TASK_PLUGIN,
  CHANNEL_TYPE_VLLM,
  CHANNEL_TYPE_SGLANG,
  CHANNEL_STATUS,
  ERROR_MESSAGES,
  FIELD_PASSTHROUGH_TYPES,
  GEMINI_NULL_FIELD_CHANNEL_TYPES,
  MODEL_FETCHABLE_TYPES,
  OPENAI_FIELD_PASSTHROUGH_TYPES,
} from '../constants'
import type {
  Channel,
  ChannelExtendSettings,
  ChannelScheduleWindow,
  ClaudeAuthMode,
  ResponseHeaderMode,
} from '../types'
import {
  CHANNEL_TYPE_ADVANCED_CUSTOM,
  advancedCustomConfigUsesRelativeUpstreamPath,
  hasValidAdvancedCustomModelListRoute,
  parseAdvancedCustomConfig,
  stringifyAdvancedCustomConfig,
  validateAdvancedCustomConfig,
} from './advanced-custom'
import { readTaskExtendPluginKeys } from './channel-plugin-extensions'
import { supportsResponsesWebSocket } from './responses-websocket'

// ============================================================================
// Form Validation Schema
// ============================================================================

const SUPPORTED_PROXY_PROTOCOLS = new Set([
  'http:',
  'https:',
  'socks5:',
  'socks5h:',
])

function isOptionalProxyURL(value: string | undefined): boolean {
  const trimmedValue = value?.trim() || ''
  if (!trimmedValue) return true

  const schemeSeparatorIndex = trimmedValue.indexOf('://')
  if (schemeSeparatorIndex <= 0) return false

  const authorityAndSuffix = trimmedValue.slice(schemeSeparatorIndex + 3)
  const suffixIndex = authorityAndSuffix.search(/[/?#]/)
  if (suffixIndex >= 0 && authorityAndSuffix.slice(suffixIndex) !== '/') {
    return false
  }

  try {
    const parsedURL = new URL(trimmedValue)
    return (
      SUPPORTED_PROXY_PROTOCOLS.has(parsedURL.protocol) &&
      Boolean(parsedURL.hostname) &&
      parsedURL.port !== '0'
    )
  } catch {
    return false
  }
}

export const HTTP_PROTOCOL_AUTO = 'auto'
export const HTTP_PROTOCOL_HTTP1 = 'http1'
export const HTTP_PROTOCOL_HTTP3 = 'http3'
export type ChannelHttpProtocol = 'auto' | 'http1' | 'http3'
export const MAX_CHANNEL_TEST_MESSAGE_BYTES = 4096
export const MAX_CHANNEL_TEST_MAX_TOKENS = 65536
export const MAX_HTTP2_CONNECTION_SHARDS = 8
export const MAX_CHANNEL_TIMEOUT_SECONDS = 86400
export const MAX_CHANNEL_INPUT_TOKENS_BOUND = 10000000
export const MAX_CHANNEL_RATE_LIMIT_VALUE = 2147483647
export const MAX_CHANNEL_RESPONSE_HEADER_RULES = 64
export const MAX_CHANNEL_RESPONSE_HEADER_NAME_LENGTH = 128
export const MAX_CHANNEL_COST_RATIO = 1000
// Quota units; matches the JavaScript-safe integer boundary used by the backend
export const MAX_CHANNEL_QUOTA_LIMIT_UNITS = Number.MAX_SAFE_INTEGER
export const MAX_CHANNEL_SCHEDULE_WINDOWS = 16
export const DEFAULT_CHANNEL_SCHEDULE_TIMEZONE = 'Asia/Shanghai'
// Strict HH:MM, the only clock format the backend accepts
const CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

// Form shape of one availability window: days is always present while editing
export type ChannelScheduleWindowDraft = Required<ChannelScheduleWindow>

/** A fresh availability window covering office hours every day. */
export function createChannelScheduleWindow(): ChannelScheduleWindowDraft {
  return { days: [], start: '09:00', end: '18:00' }
}
// RFC 7230 token characters, the only ones legal in a header field name
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/

export type ResponseHeaderModeOption = ResponseHeaderMode | 'off'

/**
 * Split the response header textarea (one name per line, commas also accepted)
 * into trimmed, non-empty header names in their original order.
 */
export function parseResponseHeaderNames(value: string | undefined): string[] {
  if (!value) return []
  return value
    .split(/[\n,]/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0)
}

function parseResponseHeaderMode(
  value: string | undefined
): ResponseHeaderModeOption {
  return value === 'blacklist' || value === 'whitelist' ? value : 'off'
}

export function normalizeHttpProtocol(
  value: string | undefined | null
): ChannelHttpProtocol {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  if (normalized === HTTP_PROTOCOL_HTTP1) {
    return HTTP_PROTOCOL_HTTP1
  }
  if (normalized === HTTP_PROTOCOL_HTTP3) {
    return HTTP_PROTOCOL_HTTP3
  }
  return HTTP_PROTOCOL_AUTO
}

export function normalizeHttp2ConnectionShards(
  value: number | undefined | null
): number {
  if (value == null || Number.isNaN(value) || value === 0) {
    return 1
  }
  if (value < 1) {
    return 1
  }
  if (value > MAX_HTTP2_CONNECTION_SHARDS) {
    return MAX_HTTP2_CONNECTION_SHARDS
  }
  return value
}

function parseOptionalJson(value: string | undefined): unknown {
  if (!value?.trim()) return undefined
  return JSON.parse(value)
}

function isJsonObjectValue(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOptionalJsonObject(value: string | undefined): boolean {
  try {
    const parsed = parseOptionalJson(value)
    return parsed === undefined || isJsonObjectValue(parsed)
  } catch {
    return false
  }
}

function isOptionalModelMapping(value: string | undefined): boolean {
  try {
    const parsed = parseOptionalJson(value)
    if (parsed === undefined) return true
    if (!isJsonObjectValue(parsed)) return false
    return Object.values(parsed).every((item) => typeof item === 'string')
  } catch {
    return false
  }
}

function isOptionalStatusCodeMapping(value: string | undefined): boolean {
  try {
    const parsed = parseOptionalJson(value)
    if (parsed === undefined) return true
    if (!isJsonObjectValue(parsed)) return false
    return Object.entries(parsed).every(([from, to]) => {
      const fromCode = Number(from)
      const toCode = Number(to)
      return (
        Number.isInteger(fromCode) &&
        Number.isInteger(toCode) &&
        fromCode >= 100 &&
        fromCode <= 599 &&
        toCode >= 100 &&
        toCode <= 599
      )
    })
  } catch {
    return false
  }
}

function isCodexCredential(value: string | undefined): boolean {
  try {
    const parsed = parseOptionalJson(value)
    if (parsed === undefined) return true
    return (
      isJsonObjectValue(parsed) &&
      typeof parsed.access_token === 'string' &&
      parsed.access_token.trim().length > 0 &&
      typeof parsed.account_id === 'string' &&
      parsed.account_id.trim().length > 0
    )
  } catch {
    return false
  }
}

function isVertexJsonKey(value: string | undefined): boolean {
  try {
    const parsed = parseOptionalJson(value)
    if (parsed === undefined) return true
    if (Array.isArray(parsed)) {
      return parsed.every((item) => isJsonObjectValue(item))
    }
    return isJsonObjectValue(parsed)
  } catch {
    return false
  }
}

function addRequiredIssue(
  ctx: z.RefinementCtx,
  path: string,
  message: string
): void {
  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    path: [path],
    message,
  })
}

export const channelFormSchema = z
  .object({
    name: z.string().min(1, ERROR_MESSAGES.REQUIRED_NAME),
    type: z.number().min(0, ERROR_MESSAGES.REQUIRED_TYPE),
    base_url: z.string().optional(),
    task_plugin_key: z.string().optional(),
    task_extend_plugin_keys: z.array(z.string()).optional(),
    request_plugins: z.array(z.string()).optional(),
    key: z.string(),
    openai_organization: z.string().optional(),
    models: z.string().min(1, ERROR_MESSAGES.REQUIRED_MODELS),
    group: z.array(z.string()).min(1, ERROR_MESSAGES.REQUIRED_GROUP),
    model_mapping: z
      .string()
      .optional()
      .refine(
        isOptionalModelMapping,
        'Model mapping must be a JSON object with string values'
      ),
    priority: z.number().optional(),
    weight: z.number().optional(),
    test_model: z.string().optional(),
    auto_ban: z.number().optional(),
    status: z.number(),
    status_code_mapping: z
      .string()
      .optional()
      .refine(
        isOptionalStatusCodeMapping,
        'Status code mapping must use valid HTTP status codes'
      ),
    tag: z.string().optional(),
    remark: z
      .string()
      .max(255, 'Remark must be less than 255 characters')
      .optional(),
    setting: z
      .string()
      .optional()
      .refine(isOptionalJsonObject, ERROR_MESSAGES.INVALID_JSON),
    param_override: z
      .string()
      .optional()
      .refine(isOptionalJsonObject, ERROR_MESSAGES.INVALID_JSON),
    header_override: z
      .string()
      .optional()
      .refine(isOptionalJsonObject, ERROR_MESSAGES.INVALID_JSON),
    settings: z
      .string()
      .optional()
      .refine(isOptionalJsonObject, ERROR_MESSAGES.INVALID_JSON),
    advanced_custom: z.string().optional(),
    other: z.string().optional(),
    // Multi-key options (not sent to backend directly)
    multi_key_mode: z.enum(['single', 'batch', 'multi_to_single']).optional(),
    multi_key_type: z.enum(['random', 'polling']).optional(),
    batch_add_set_key_prefix_2_name: z.boolean().optional(),
    key_mode: z.enum(['append', 'replace']).optional(), // For editing multi-key channels
    // Channel extra settings (stored in setting JSON, not sent directly)
    force_format: z.boolean().optional(),
    thinking_to_content: z.boolean().optional(),
    gemini_omit_null_fields: z.boolean().optional(),
    response_model_rewrite: z.enum(['', 'requested', 'mapped']).optional(),
    proxy: z
      .string()
      .optional()
      .refine(isOptionalProxyURL, ERROR_MESSAGES.INVALID_PROXY),
    http_protocol: z.enum(['auto', 'http1', 'http3']).optional(),
    http2_connection_shards: z.number().int().optional(),
    tls_insecure_skip_verify: z.boolean().optional(),
    no_charge_empty_failure: z.boolean().optional(),
    // Outbound fingerprint profile name; empty keeps the default transport
    fingerprint_profile: z.string().optional(),
    // Channel test request overrides; empty and 0 keep the built-in request
    test_message: z.string().optional(),
    test_max_tokens: z.number().int().optional(),
    // Per-channel timeouts (stored in channel_extend table, 0 = global)
    relay_timeout: z.number().int().optional(),
    streaming_timeout: z.number().int().optional(),
    // Estimated input token routing bounds (channel_extend, 0 = off)
    min_input_tokens: z.number().int().optional(),
    max_input_tokens: z.number().int().optional(),
    // Channel-wide rate limits (channel_extend, 0 = no limit)
    rpm_limit: z.number().int().optional(),
    tpm_limit: z.number().int().optional(),
    // Upstream response header filter (channel_extend, 'off' = copy all)
    response_header_mode: z.enum(['off', 'blacklist', 'whitelist']).optional(),
    response_headers: z.string().optional(),
    // Cost ratio and auto-disable quota limit (channel_extend, 0 = off);
    // the limit is edited in the display currency and stored as quota units
    cost_ratio: z.number().optional(),
    quota_limit_amount: z.number().optional(),
    // Retry every relay error from this channel (channel_extend)
    force_retry: z.boolean().optional(),
    // Error on a text generation response without output (channel_extend)
    empty_output_error: z.boolean().optional(),
    usage_correction: z.boolean().optional(),
    // Keep requests with an image / a video out of the channel, and log them (channel_extend)
    reject_image_input: z.boolean().optional(),
    reject_video_input: z.boolean().optional(),
    log_media_input: z.boolean().optional(),
    // Asset library account the key belongs to, 0 = none (channel_extend)
    asset_library_account_id: z.number().int().min(0).optional(),
    // Weekly availability schedule (channel_extend, off = always selectable)
    schedule_enabled: z.boolean().optional(),
    schedule_timezone: z.string().optional(),
    schedule_windows: z
      .array(
        z.object({
          days: z.array(z.number().int()),
          start: z.string(),
          end: z.string(),
        })
      )
      .optional(),
    pass_through_body_enabled: z.boolean().optional(),
    responses_websocket_enabled: z.boolean().optional(),
    system_prompt: z.string().optional(),
    system_prompt_override: z.boolean().optional(),
    // Type-specific settings (stored in settings JSON)
    is_enterprise_account: z.boolean().optional(), // OpenRouter specific
    vertex_key_type: z.enum(['json', 'api_key']).optional(), // Vertex AI specific
    vertex_project_id: z.string().optional(), // Vertex AI specific (api_key mode only)
    vertex_api_version: z.enum(['v1', 'v1beta1']).optional(), // Vertex AI Google model (Gemini, Imagen) path version
    aws_key_type: z.enum(['ak_sk', 'api_key']).optional(), // AWS specific
    aws_api_type: z.enum(['invoke_model', 'mantle']).optional(),
    claude_auth_mode: z.enum(['api_key', 'oauth', 'auto']).optional(), // Anthropic specific (channel_extend)
    azure_responses_version: z.string().optional(), // Azure specific
    // Field passthrough controls (stored in settings JSON)
    allow_service_tier: z.boolean().optional(), // OpenAI/Anthropic
    disable_store: z.boolean().optional(), // OpenAI only
    allow_safety_identifier: z.boolean().optional(), // OpenAI only
    allow_include_obfuscation: z.boolean().optional(), // OpenAI: include usage obfuscation
    allow_inference_geo: z.boolean().optional(), // OpenAI/Anthropic: inference geography
    allow_speed: z.boolean().optional(), // Anthropic: speed mode control
    claude_beta_query: z.boolean().optional(), // Anthropic: beta query passthrough
    count_tokens_enabled: z.boolean().optional(), // Anthropic: serve /v1/messages/count_tokens; OpenAI: serve /v1/responses/input_tokens
    ollama_openai_chat: z.boolean().optional(), // Ollama: OpenAI-compatible /v1/chat/completions instead of native /api/chat
    disable_task_polling_sleep: z.boolean().optional(),
    allow_vendor_params: z.boolean().optional(),
    // Upstream model update settings (stored in settings JSON)
    upstream_model_update_check_enabled: z.boolean().optional(),
    upstream_model_update_auto_sync_enabled: z.boolean().optional(),
    upstream_model_update_ignored_models: z.string().optional(),
    // The bound plugin's channel settings (type 61, stored in settings JSON)
    plugin_config: z.record(z.string(), z.unknown()).optional(),
    // Switches of the bound plugin's relay routes that differ from their
    // defaults (type 61, stored in settings JSON)
    plugin_routes: z.record(z.string(), z.boolean()).optional(),
    // Their values as typed, null until edited (not sent to backend)
    plugin_config_draft: z
      .record(z.string(), z.unknown())
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      [
        3,
        8,
        36,
        45,
        CHANNEL_TYPE_NEW_API,
        CHANNEL_TYPE_TASK_PLUGIN,
        CHANNEL_TYPE_VLLM,
        CHANNEL_TYPE_SGLANG,
      ].includes(data.type) &&
      !data.base_url?.trim()
    ) {
      addRequiredIssue(
        ctx,
        'base_url',
        'Base URL is required for this channel type'
      )
    }
    if (
      data.type === CHANNEL_TYPE_TASK_PLUGIN &&
      !data.task_plugin_key?.trim()
    ) {
      addRequiredIssue(ctx, 'task_plugin_key', 'Task plugin is required')
    }

    if (data.type === CHANNEL_TYPE_ADVANCED_CUSTOM) {
      const advancedCustomConfig = parseAdvancedCustomConfig(
        data.advanced_custom
      )
      const advancedCustomError =
        validateAdvancedCustomConfig(advancedCustomConfig)
      if (advancedCustomError) {
        addRequiredIssue(ctx, 'advanced_custom', advancedCustomError.message)
      }
      if (
        advancedCustomConfigUsesRelativeUpstreamPath(advancedCustomConfig) &&
        !data.base_url?.trim()
      ) {
        addRequiredIssue(
          ctx,
          'base_url',
          'Base URL is required when an advanced route uses an upstream path'
        )
      }
      if (
        data.upstream_model_update_check_enabled === true &&
        !hasValidAdvancedCustomModelListRoute(advancedCustomConfig)
      ) {
        addRequiredIssue(
          ctx,
          'upstream_model_update_check_enabled',
          'OpenAI Models route is required to enable upstream model checks'
        )
      }
    }

    if ([3, 18, 21, 39, 41, 49].includes(data.type) && !data.other?.trim()) {
      addRequiredIssue(
        ctx,
        'other',
        'This channel type requires additional configuration'
      )
    }

    if (data.type === 57) {
      if (data.multi_key_mode && data.multi_key_mode !== 'single') {
        addRequiredIssue(
          ctx,
          'multi_key_mode',
          'Codex channels do not support batch creation'
        )
      }
      if (data.key?.trim() && !isCodexCredential(data.key)) {
        addRequiredIssue(
          ctx,
          'key',
          'Codex credential must be a JSON object with access_token and account_id'
        )
      }
    }

    if (
      data.type === 41 &&
      data.vertex_key_type === 'json' &&
      data.key?.trim() &&
      !isVertexJsonKey(data.key)
    ) {
      addRequiredIssue(
        ctx,
        'key',
        'Vertex AI service account key must be valid JSON'
      )
    }

    if (
      data.type === 41 &&
      data.vertex_key_type === 'api_key' &&
      data.multi_key_mode &&
      data.multi_key_mode !== 'single'
    ) {
      addRequiredIssue(
        ctx,
        'multi_key_mode',
        'Vertex AI API Key mode does not support batch creation'
      )
    }

    const protocol = normalizeHttpProtocol(data.http_protocol)
    const shards = data.http2_connection_shards ?? 1
    if (shards < 1 || shards > MAX_HTTP2_CONNECTION_SHARDS) {
      addRequiredIssue(
        ctx,
        'http2_connection_shards',
        ERROR_MESSAGES.INVALID_HTTP2_CONNECTION_SHARDS
      )
    }
    if (protocol === HTTP_PROTOCOL_HTTP1 && shards > 1) {
      addRequiredIssue(
        ctx,
        'http2_connection_shards',
        ERROR_MESSAGES.INVALID_HTTP1_WITH_SHARDS
      )
    }
    if (protocol === HTTP_PROTOCOL_HTTP3) {
      if (shards > 1) {
        addRequiredIssue(
          ctx,
          'http2_connection_shards',
          ERROR_MESSAGES.INVALID_HTTP3_WITH_SHARDS
        )
      }
      if (data.proxy?.trim()) {
        addRequiredIssue(
          ctx,
          'http_protocol',
          ERROR_MESSAGES.INVALID_HTTP3_WITH_PROXY
        )
      }
      if (data.fingerprint_profile?.trim()) {
        addRequiredIssue(
          ctx,
          'fingerprint_profile',
          ERROR_MESSAGES.INVALID_HTTP3_WITH_FINGERPRINT
        )
      }
    }
    if (
      new TextEncoder().encode(data.test_message ?? '').length >
      MAX_CHANNEL_TEST_MESSAGE_BYTES
    ) {
      addRequiredIssue(
        ctx,
        'test_message',
        ERROR_MESSAGES.INVALID_TEST_MESSAGE_LENGTH
      )
    }
    const testMaxTokens = data.test_max_tokens ?? 0
    if (testMaxTokens < 0 || testMaxTokens > MAX_CHANNEL_TEST_MAX_TOKENS) {
      addRequiredIssue(
        ctx,
        'test_max_tokens',
        ERROR_MESSAGES.INVALID_TEST_MAX_TOKENS
      )
    }

    const relayTimeout = data.relay_timeout ?? 0
    if (relayTimeout < 0 || relayTimeout > MAX_CHANNEL_TIMEOUT_SECONDS) {
      addRequiredIssue(
        ctx,
        'relay_timeout',
        ERROR_MESSAGES.INVALID_CHANNEL_TIMEOUT
      )
    }
    const streamingTimeout = data.streaming_timeout ?? 0
    if (
      streamingTimeout < 0 ||
      streamingTimeout > MAX_CHANNEL_TIMEOUT_SECONDS
    ) {
      addRequiredIssue(
        ctx,
        'streaming_timeout',
        ERROR_MESSAGES.INVALID_CHANNEL_TIMEOUT
      )
    }
    const minInputTokens = data.min_input_tokens ?? 0
    if (minInputTokens < 0 || minInputTokens > MAX_CHANNEL_INPUT_TOKENS_BOUND) {
      addRequiredIssue(
        ctx,
        'min_input_tokens',
        ERROR_MESSAGES.INVALID_CHANNEL_MIN_INPUT_TOKENS
      )
    }
    const maxInputTokens = data.max_input_tokens ?? 0
    if (maxInputTokens < 0 || maxInputTokens > MAX_CHANNEL_INPUT_TOKENS_BOUND) {
      addRequiredIssue(
        ctx,
        'max_input_tokens',
        ERROR_MESSAGES.INVALID_CHANNEL_MAX_INPUT_TOKENS
      )
    }
    // min 为排他下界、max 为包含上界，max <= min 时可接受区间为空
    if (
      minInputTokens > 0 &&
      maxInputTokens > 0 &&
      maxInputTokens <= minInputTokens
    ) {
      addRequiredIssue(
        ctx,
        'max_input_tokens',
        ERROR_MESSAGES.INVALID_CHANNEL_INPUT_TOKENS_RANGE
      )
    }
    const rpmLimit = data.rpm_limit ?? 0
    if (rpmLimit < 0 || rpmLimit > MAX_CHANNEL_RATE_LIMIT_VALUE) {
      addRequiredIssue(
        ctx,
        'rpm_limit',
        ERROR_MESSAGES.INVALID_CHANNEL_RPM_LIMIT
      )
    }
    const tpmLimit = data.tpm_limit ?? 0
    if (tpmLimit < 0 || tpmLimit > MAX_CHANNEL_RATE_LIMIT_VALUE) {
      addRequiredIssue(
        ctx,
        'tpm_limit',
        ERROR_MESSAGES.INVALID_CHANNEL_TPM_LIMIT
      )
    }
    const costRatio = data.cost_ratio ?? 0
    if (
      !Number.isFinite(costRatio) ||
      costRatio < 0 ||
      costRatio > MAX_CHANNEL_COST_RATIO
    ) {
      addRequiredIssue(
        ctx,
        'cost_ratio',
        ERROR_MESSAGES.INVALID_CHANNEL_COST_RATIO
      )
    }
    const quotaLimitAmount = data.quota_limit_amount ?? 0
    if (
      !Number.isFinite(quotaLimitAmount) ||
      quotaLimitAmount < 0 ||
      parseQuotaFromDollars(quotaLimitAmount) > MAX_CHANNEL_QUOTA_LIMIT_UNITS
    ) {
      addRequiredIssue(
        ctx,
        'quota_limit_amount',
        ERROR_MESSAGES.INVALID_CHANNEL_QUOTA_LIMIT
      )
    }
    if (data.schedule_enabled) {
      if (!data.schedule_timezone?.trim()) {
        addRequiredIssue(
          ctx,
          'schedule_timezone',
          ERROR_MESSAGES.INVALID_CHANNEL_SCHEDULE_TIMEZONE
        )
      }
      const windows = data.schedule_windows ?? []
      if (windows.length === 0) {
        addRequiredIssue(
          ctx,
          'schedule_windows',
          ERROR_MESSAGES.INVALID_CHANNEL_SCHEDULE_EMPTY
        )
      } else if (windows.length > MAX_CHANNEL_SCHEDULE_WINDOWS) {
        addRequiredIssue(
          ctx,
          'schedule_windows',
          ERROR_MESSAGES.INVALID_CHANNEL_SCHEDULE_TOO_MANY
        )
      } else if (
        windows.some(
          (window) =>
            !CLOCK_TIME_PATTERN.test(window.start) ||
            !CLOCK_TIME_PATTERN.test(window.end)
        )
      ) {
        addRequiredIssue(
          ctx,
          'schedule_windows',
          ERROR_MESSAGES.INVALID_CHANNEL_SCHEDULE_TIME
        )
      } else if (windows.some((window) => window.start === window.end)) {
        addRequiredIssue(
          ctx,
          'schedule_windows',
          ERROR_MESSAGES.INVALID_CHANNEL_SCHEDULE_SAME_TIME
        )
      }
    }
    if (parseResponseHeaderMode(data.response_header_mode) !== 'off') {
      const names = parseResponseHeaderNames(data.response_headers)
      const lowerCaseNames = new Set(names.map((name) => name.toLowerCase()))
      if (names.length === 0) {
        addRequiredIssue(
          ctx,
          'response_headers',
          ERROR_MESSAGES.INVALID_CHANNEL_RESPONSE_HEADERS_EMPTY
        )
      } else if (names.length > MAX_CHANNEL_RESPONSE_HEADER_RULES) {
        addRequiredIssue(
          ctx,
          'response_headers',
          ERROR_MESSAGES.INVALID_CHANNEL_RESPONSE_HEADERS_TOO_MANY
        )
      } else if (
        names.some(
          (name) =>
            name.length > MAX_CHANNEL_RESPONSE_HEADER_NAME_LENGTH ||
            !HEADER_NAME_PATTERN.test(name)
        )
      ) {
        addRequiredIssue(
          ctx,
          'response_headers',
          ERROR_MESSAGES.INVALID_CHANNEL_RESPONSE_HEADER_NAME
        )
      } else if (lowerCaseNames.size !== names.length) {
        addRequiredIssue(
          ctx,
          'response_headers',
          ERROR_MESSAGES.INVALID_CHANNEL_RESPONSE_HEADERS_DUPLICATE
        )
      }
    }
  })

export type ChannelFormValues = z.infer<typeof channelFormSchema>

// ============================================================================
// Default Form Values
// ============================================================================

export const CHANNEL_FORM_DEFAULT_VALUES: ChannelFormValues = {
  name: '',
  type: 1,
  base_url: '',
  task_plugin_key: '',
  task_extend_plugin_keys: [],
  request_plugins: [],
  key: '',
  openai_organization: '',
  models: '',
  group: ['default'],
  model_mapping: '',
  priority: 0,
  weight: 0,
  test_model: '',
  auto_ban: 1,
  // New channels start disabled so an untested channel never receives traffic;
  // the create form keeps a switch for admins who want to enable immediately.
  status: CHANNEL_STATUS.MANUAL_DISABLED,
  status_code_mapping: '',
  tag: '',
  remark: '',
  setting: '',
  param_override: '',
  header_override: '',
  settings: '{}',
  other: '',
  multi_key_mode: 'single',
  multi_key_type: 'random',
  batch_add_set_key_prefix_2_name: false,
  key_mode: 'append',
  // Channel extra settings
  force_format: false,
  thinking_to_content: false,
  gemini_omit_null_fields: false,
  response_model_rewrite: '',
  proxy: '',
  http_protocol: HTTP_PROTOCOL_AUTO,
  http2_connection_shards: 1,
  tls_insecure_skip_verify: false,
  no_charge_empty_failure: false,
  fingerprint_profile: '',
  test_message: '',
  test_max_tokens: 0,
  relay_timeout: 0,
  streaming_timeout: 0,
  min_input_tokens: 0,
  max_input_tokens: 0,
  rpm_limit: 0,
  tpm_limit: 0,
  response_header_mode: 'off',
  response_headers: '',
  cost_ratio: 0,
  quota_limit_amount: 0,
  force_retry: false,
  empty_output_error: false,
  usage_correction: false,
  reject_image_input: false,
  reject_video_input: false,
  log_media_input: false,
  asset_library_account_id: 0,
  schedule_enabled: false,
  schedule_timezone: DEFAULT_CHANNEL_SCHEDULE_TIMEZONE,
  schedule_windows: [],
  pass_through_body_enabled: false,
  responses_websocket_enabled: false,
  system_prompt: '',
  system_prompt_override: false,
  // Type-specific settings
  is_enterprise_account: false,
  vertex_key_type: 'json',
  vertex_project_id: '',
  vertex_api_version: 'v1',
  aws_key_type: 'ak_sk',
  aws_api_type: 'invoke_model',
  claude_auth_mode: 'api_key',
  azure_responses_version: '',
  // Field passthrough controls
  allow_service_tier: false,
  disable_store: false,
  allow_safety_identifier: false,
  allow_include_obfuscation: false,
  allow_inference_geo: false,
  allow_speed: false,
  claude_beta_query: false,
  count_tokens_enabled: false,
  ollama_openai_chat: false,
  disable_task_polling_sleep: false,
  allow_vendor_params: false,
  upstream_model_update_check_enabled: false,
  upstream_model_update_auto_sync_enabled: false,
  upstream_model_update_ignored_models: '',
  advanced_custom: '',
  plugin_config: {},
  plugin_routes: {},
  plugin_config_draft: null,
}

// ============================================================================
// Transform Functions
// ============================================================================

/**
 * Transform Channel from API to Form default values
 */
export function transformChannelToFormDefaults(
  channel: Channel
): ChannelFormValues {
  // Parse channel extra settings from setting field
  let extraSettings = {
    task_plugin_key: '',
    task_extend_plugin_keys: [] as string[],
    request_plugins: [] as string[],
    force_format: false,
    thinking_to_content: false,
    gemini_omit_null_fields: false,
    response_model_rewrite: '' as '' | 'requested' | 'mapped',
    proxy: '',
    http_protocol: HTTP_PROTOCOL_AUTO as ChannelHttpProtocol,
    http2_connection_shards: 1,
    tls_insecure_skip_verify: false,
    no_charge_empty_failure: false,
    fingerprint_profile: '',
    test_message: '',
    test_max_tokens: 0,
    pass_through_body_enabled: false,
    responses_websocket_enabled: false,
    system_prompt: '',
    system_prompt_override: false,
  }

  if (channel.setting) {
    try {
      const parsed = JSON.parse(channel.setting)
      const protocol = normalizeHttpProtocol(parsed.http_protocol)
      const shards = normalizeHttp2ConnectionShards(
        parsed.http2_connection_shards
      )
      extraSettings = {
        task_plugin_key: parsed.task_plugin_key || '',
        task_extend_plugin_keys: readTaskExtendPluginKeys(channel.type, parsed),
        request_plugins: Array.isArray(parsed.request_plugins)
          ? parsed.request_plugins.filter(
              (id: unknown): id is string => typeof id === 'string'
            )
          : [],
        force_format: parsed.force_format || false,
        thinking_to_content: parsed.thinking_to_content || false,
        gemini_omit_null_fields: parsed.gemini_omit_null_fields === true,
        response_model_rewrite:
          parsed.response_model_rewrite === 'requested' ||
          parsed.response_model_rewrite === 'mapped'
            ? parsed.response_model_rewrite
            : '',
        proxy: parsed.proxy || '',
        http_protocol: protocol,
        http2_connection_shards: protocol === HTTP_PROTOCOL_AUTO ? shards : 1,
        tls_insecure_skip_verify: parsed.tls_insecure_skip_verify === true,
        no_charge_empty_failure: parsed.no_charge_empty_failure === true,
        fingerprint_profile:
          typeof parsed.fingerprint_profile === 'string'
            ? parsed.fingerprint_profile
            : '',
        test_message:
          typeof parsed.test_message === 'string' ? parsed.test_message : '',
        test_max_tokens: Number.isInteger(parsed.test_max_tokens)
          ? parsed.test_max_tokens
          : 0,
        pass_through_body_enabled: parsed.pass_through_body_enabled || false,
        responses_websocket_enabled:
          parsed.responses_websocket_enabled === true,
        system_prompt: parsed.system_prompt || '',
        system_prompt_override: parsed.system_prompt_override || false,
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to parse channel setting:', error)
    }
  }

  // Parse type-specific settings from settings field
  let vertexKeyType: 'json' | 'api_key' = 'json'
  let vertexProjectId = ''
  let vertexApiVersion: 'v1' | 'v1beta1' = 'v1'
  let azureResponsesVersion = ''
  let isEnterpriseAccount = false
  let awsKeyType: 'ak_sk' | 'api_key' = 'ak_sk'
  let awsApiType: 'invoke_model' | 'mantle' = 'invoke_model'
  let allowServiceTier = false
  let disableStore = false
  let allowSafetyIdentifier = false
  let allowIncludeObfuscation = false
  let allowInferenceGeo = false
  let allowSpeed = false
  let claudeBetaQuery = false
  let countTokensEnabled = false
  let ollamaOpenAIChat = false
  let disableTaskPollingSleep = false
  let allowVendorParams = false
  let upstreamModelUpdateCheckEnabled = false
  let upstreamModelUpdateAutoSyncEnabled = false
  let upstreamModelUpdateIgnoredModels = ''
  let advancedCustom = ''
  let pluginConfig: Record<string, unknown> = {}
  let pluginRoutes: Record<string, boolean> = {}

  if (channel.settings) {
    try {
      const parsed = JSON.parse(channel.settings)
      vertexKeyType = parsed.vertex_key_type || 'json'
      vertexProjectId = parsed.vertex_project_id || ''
      vertexApiVersion =
        parsed.vertex_api_version === 'v1beta1' ? 'v1beta1' : 'v1'
      azureResponsesVersion = parsed.azure_responses_version || ''
      isEnterpriseAccount = parsed.openrouter_enterprise === true
      awsKeyType = parsed.aws_key_type || 'ak_sk'
      awsApiType = parsed.aws_api_type || 'invoke_model'
      allowServiceTier = parsed.allow_service_tier === true
      disableStore = parsed.disable_store === true
      allowSafetyIdentifier = parsed.allow_safety_identifier === true
      allowIncludeObfuscation = parsed.allow_include_obfuscation === true
      allowInferenceGeo = parsed.allow_inference_geo === true
      allowSpeed = parsed.allow_speed === true
      claudeBetaQuery = parsed.claude_beta_query === true
      countTokensEnabled = parsed.count_tokens_enabled === true
      ollamaOpenAIChat = parsed.ollama_openai_chat === true
      disableTaskPollingSleep = parsed.disable_task_polling_sleep === true
      allowVendorParams = parsed.allow_vendor_params === true
      upstreamModelUpdateCheckEnabled =
        parsed.upstream_model_update_check_enabled === true
      upstreamModelUpdateAutoSyncEnabled =
        parsed.upstream_model_update_auto_sync_enabled === true
      upstreamModelUpdateIgnoredModels = Array.isArray(
        parsed.upstream_model_update_ignored_models
      )
        ? parsed.upstream_model_update_ignored_models.join(',')
        : ''
      if (parsed.advanced_custom) {
        advancedCustom = stringifyAdvancedCustomConfig(parsed.advanced_custom)
      }
      if (isJsonObjectValue(parsed.plugin_config)) {
        pluginConfig = parsed.plugin_config
      }
      if (isJsonObjectValue(parsed.plugin_routes)) {
        pluginRoutes = Object.fromEntries(
          Object.entries(parsed.plugin_routes).filter(
            (entry): entry is [string, boolean] => typeof entry[1] === 'boolean'
          )
        )
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to parse channel settings:', error)
    }
  }

  return {
    name: channel.name || '',
    type: channel.type,
    base_url: channel.base_url || '',
    key: '', // Never populate key from backend for security
    openai_organization: channel.openai_organization || '',
    models: channel.models || '',
    group: parseGroups(channel.group || 'default'),
    model_mapping: channel.model_mapping || '',
    priority: channel.priority || 0,
    weight: channel.weight || 0,
    test_model: channel.test_model || '',
    auto_ban: channel.auto_ban ?? 1,
    status: channel.status,
    status_code_mapping: channel.status_code_mapping || '',
    tag: channel.tag || '',
    remark: channel.remark || '',
    setting: channel.setting || '',
    param_override: channel.param_override || '',
    header_override: channel.header_override || '',
    settings: channel.settings || '{}',
    other: channel.other || '',
    multi_key_mode: 'single',
    multi_key_type: channel.channel_info.multi_key_mode || 'random',
    batch_add_set_key_prefix_2_name: false,
    key_mode: 'append', // Default to append mode for editing multi-key channels
    // Channel extra settings
    ...extraSettings,
    // Per-channel timeouts (from channel_extend table)
    relay_timeout: channel.extend_config?.relay_timeout || 0,
    streaming_timeout: channel.extend_config?.streaming_timeout || 0,
    min_input_tokens: channel.extend_config?.min_input_tokens || 0,
    max_input_tokens: channel.extend_config?.max_input_tokens || 0,
    rpm_limit: channel.extend_config?.rpm_limit || 0,
    tpm_limit: channel.extend_config?.tpm_limit || 0,
    claude_auth_mode: parseClaudeAuthMode(
      channel.extend_config?.claude_auth_mode
    ),
    response_header_mode: parseResponseHeaderMode(
      channel.extend_config?.response_header_mode
    ),
    response_headers: (channel.extend_config?.response_headers ?? []).join(
      '\n'
    ),
    cost_ratio: channel.extend_config?.cost_ratio || 0,
    quota_limit_amount: quotaUnitsToEditableAmount(
      channel.extend_config?.quota_limit || 0
    ),
    force_retry: Boolean(channel.extend_config?.force_retry),
    empty_output_error: Boolean(channel.extend_config?.empty_output_error),
    usage_correction: Boolean(channel.extend_config?.usage_correction),
    reject_image_input: Boolean(channel.extend_config?.reject_image_input),
    reject_video_input: Boolean(channel.extend_config?.reject_video_input),
    log_media_input: Boolean(channel.extend_config?.log_media_input),
    asset_library_account_id:
      channel.extend_config?.asset_library_account_id || 0,
    schedule_enabled: Boolean(channel.extend_config?.schedule),
    schedule_timezone:
      channel.extend_config?.schedule?.timezone ||
      DEFAULT_CHANNEL_SCHEDULE_TIMEZONE,
    schedule_windows: (channel.extend_config?.schedule?.windows ?? []).map(
      (window) => ({
        days: [...(window.days ?? [])],
        start: window.start,
        end: window.end,
      })
    ),
    // Type-specific settings
    is_enterprise_account: isEnterpriseAccount,
    vertex_key_type: vertexKeyType,
    vertex_project_id: vertexProjectId,
    vertex_api_version: vertexApiVersion,
    azure_responses_version: azureResponsesVersion,
    aws_key_type: awsKeyType,
    aws_api_type: awsApiType,
    allow_service_tier: allowServiceTier,
    disable_store: disableStore,
    allow_include_obfuscation: allowIncludeObfuscation,
    allow_inference_geo: allowInferenceGeo,
    allow_speed: allowSpeed,
    claude_beta_query: claudeBetaQuery,
    count_tokens_enabled: countTokensEnabled,
    ollama_openai_chat: ollamaOpenAIChat,
    disable_task_polling_sleep: disableTaskPollingSleep,
    allow_vendor_params: allowVendorParams,
    allow_safety_identifier: allowSafetyIdentifier,
    upstream_model_update_check_enabled: upstreamModelUpdateCheckEnabled,
    upstream_model_update_auto_sync_enabled: upstreamModelUpdateAutoSyncEnabled,
    upstream_model_update_ignored_models: upstreamModelUpdateIgnoredModels,
    advanced_custom: advancedCustom,
    plugin_config: pluginConfig,
    plugin_routes: pluginRoutes,
    plugin_config_draft: null,
  }
}

/**
 * Build the setting JSON string from form extra settings
 */
export function buildSettingJSON(formData: ChannelFormValues): string {
  const settingObj: Record<string, unknown> = {
    task_plugin_key:
      formData.type === CHANNEL_TYPE_TASK_PLUGIN
        ? formData.task_plugin_key?.trim() || ''
        : undefined,
    task_extend_plugin_keys:
      formData.type === CHANNEL_TYPE_NEW_API &&
      formData.task_extend_plugin_keys?.length
        ? formData.task_extend_plugin_keys
        : undefined,
    request_plugins: formData.request_plugins?.length
      ? formData.request_plugins
      : undefined,
    force_format: formData.force_format || false,
    thinking_to_content: formData.thinking_to_content || false,
    proxy: formData.proxy?.trim() || '',
    pass_through_body_enabled: formData.pass_through_body_enabled === true,
    // A plugin channel shows the switch only when its plugin can serve it.
    responses_websocket_enabled:
      (supportsResponsesWebSocket(formData.type) ||
        formData.type === CHANNEL_TYPE_TASK_PLUGIN) &&
      formData.responses_websocket_enabled === true,
    system_prompt: formData.system_prompt || '',
    system_prompt_override: formData.system_prompt_override || false,
  }

  const protocol = normalizeHttpProtocol(formData.http_protocol)
  const shards =
    protocol === HTTP_PROTOCOL_AUTO
      ? normalizeHttp2ConnectionShards(formData.http2_connection_shards)
      : 1

  // Omit defaults so unchanged channels keep equivalent JSON.
  if (protocol !== HTTP_PROTOCOL_AUTO) {
    settingObj.http_protocol = protocol
  } else if (shards > 1) {
    settingObj.http2_connection_shards = shards
  }
  if (formData.tls_insecure_skip_verify === true) {
    settingObj.tls_insecure_skip_verify = true
  }
  if (formData.no_charge_empty_failure === true) {
    settingObj.no_charge_empty_failure = true
  }
  if (
    formData.gemini_omit_null_fields === true &&
    GEMINI_NULL_FIELD_CHANNEL_TYPES.has(formData.type)
  ) {
    settingObj.gemini_omit_null_fields = true
  }
  if (formData.response_model_rewrite) {
    settingObj.response_model_rewrite = formData.response_model_rewrite
  }
  const fingerprintProfile = formData.fingerprint_profile?.trim()
  if (fingerprintProfile) {
    settingObj.fingerprint_profile = fingerprintProfile
  }
  // A message of only whitespace is no message: the test sends the built-in one.
  if (formData.test_message?.trim()) {
    settingObj.test_message = formData.test_message
  }
  if ((formData.test_max_tokens ?? 0) > 0) {
    settingObj.test_max_tokens = formData.test_max_tokens
  }

  return JSON.stringify(settingObj)
}

/**
 * Build the settings JSON string (for type-specific config like vertex_key_type)
 */
function buildSettingsJSON(formData: ChannelFormValues): string {
  let settingsObj: Record<string, unknown> = {}

  // Try to parse existing settings first
  if (formData.settings && formData.settings !== '{}') {
    try {
      settingsObj = JSON.parse(formData.settings)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to parse existing settings:', error)
    }
  }

  // Add vertex_key_type for Vertex AI channels (type 41)
  if (formData.type === 41) {
    settingsObj.vertex_key_type = formData.vertex_key_type || 'json'
    const vertexProjectId = formData.vertex_project_id?.trim()
    if (settingsObj.vertex_key_type === 'api_key' && vertexProjectId) {
      settingsObj.vertex_project_id = vertexProjectId
    } else {
      delete settingsObj.vertex_project_id
    }
    settingsObj.vertex_api_version = formData.vertex_api_version || 'v1'
  } else {
    delete settingsObj.vertex_key_type
    delete settingsObj.vertex_project_id
    delete settingsObj.vertex_api_version
  }

  // Add azure_responses_version for Azure channels (type 3)
  if (formData.type === 3 && formData.azure_responses_version) {
    settingsObj.azure_responses_version = formData.azure_responses_version
  } else if ('azure_responses_version' in settingsObj) {
    delete settingsObj.azure_responses_version
  }

  // Add enterprise account setting for OpenRouter (type 20)
  if (formData.type === 20) {
    settingsObj.openrouter_enterprise = formData.is_enterprise_account === true
  } else if ('openrouter_enterprise' in settingsObj) {
    delete settingsObj.openrouter_enterprise
  }

  // AWS interface selection is opt-in; existing channels retain InvokeModel.
  if (formData.type === 33) {
    settingsObj.aws_key_type = formData.aws_key_type || 'ak_sk'
    settingsObj.aws_api_type = formData.aws_api_type || 'invoke_model'
  } else {
    delete settingsObj.aws_key_type
    delete settingsObj.aws_api_type
  }

  // Field passthrough controls:
  // - OpenAI, Anthropic, Codex, and New API: allow_service_tier
  // - OpenAI request fields: OpenAI, Codex, and New API
  // - Claude request fields: Anthropic and New API
  if (FIELD_PASSTHROUGH_TYPES.has(formData.type)) {
    settingsObj.allow_service_tier = formData.allow_service_tier === true
  } else if ('allow_service_tier' in settingsObj) {
    delete settingsObj.allow_service_tier
  }

  if (OPENAI_FIELD_PASSTHROUGH_TYPES.has(formData.type)) {
    settingsObj.disable_store = formData.disable_store === true
    settingsObj.allow_safety_identifier =
      formData.allow_safety_identifier === true
    settingsObj.allow_include_obfuscation =
      formData.allow_include_obfuscation === true
  } else {
    if ('disable_store' in settingsObj) {
      delete settingsObj.disable_store
    }
    if ('allow_safety_identifier' in settingsObj) {
      delete settingsObj.allow_safety_identifier
    }
    if ('allow_include_obfuscation' in settingsObj) {
      delete settingsObj.allow_include_obfuscation
    }
  }

  if (
    OPENAI_FIELD_PASSTHROUGH_TYPES.has(formData.type) ||
    CLAUDE_FIELD_PASSTHROUGH_TYPES.has(formData.type)
  ) {
    settingsObj.allow_inference_geo = formData.allow_inference_geo === true
  } else if ('allow_inference_geo' in settingsObj) {
    delete settingsObj.allow_inference_geo
  }

  if (CLAUDE_FIELD_PASSTHROUGH_TYPES.has(formData.type)) {
    settingsObj.allow_speed = formData.allow_speed === true
  } else if ('allow_speed' in settingsObj) {
    delete settingsObj.allow_speed
  }

  // Only the Anthropic adaptor supports forcing the Claude beta query.
  if (formData.type === 14) {
    settingsObj.claude_beta_query = formData.claude_beta_query === true
  } else if ('claude_beta_query' in settingsObj) {
    delete settingsObj.claude_beta_query
  }

  // Free token counting endpoints: Anthropic channels serve
  // /v1/messages/count_tokens, OpenAI channels serve /v1/responses/input_tokens.
  if (formData.type === 14 || formData.type === 1) {
    settingsObj.count_tokens_enabled = formData.count_tokens_enabled === true
  } else if ('count_tokens_enabled' in settingsObj) {
    delete settingsObj.count_tokens_enabled
  }

  // Only the Ollama adaptor can switch chat completions to the OpenAI-compatible endpoint.
  if (formData.type === CHANNEL_TYPE_OLLAMA) {
    settingsObj.ollama_openai_chat = formData.ollama_openai_chat === true
  } else if ('ollama_openai_chat' in settingsObj) {
    delete settingsObj.ollama_openai_chat
  }

  settingsObj.disable_task_polling_sleep =
    formData.disable_task_polling_sleep === true
  settingsObj.allow_vendor_params = formData.allow_vendor_params === true

  // Upstream model update settings (for model-fetchable channel types; a
  // plugin channel shows them when its plugin can list models)
  if (
    MODEL_FETCHABLE_TYPES.has(formData.type) ||
    formData.type === CHANNEL_TYPE_TASK_PLUGIN
  ) {
    settingsObj.upstream_model_update_check_enabled =
      formData.upstream_model_update_check_enabled === true
    settingsObj.upstream_model_update_auto_sync_enabled =
      settingsObj.upstream_model_update_check_enabled === true &&
      formData.upstream_model_update_auto_sync_enabled === true
    settingsObj.upstream_model_update_ignored_models = [
      ...new Set(
        String(formData.upstream_model_update_ignored_models || '')
          .split(',')
          .map((model) => model.trim())
          .filter(Boolean)
      ),
    ]
    if (
      !Array.isArray(settingsObj.upstream_model_update_last_detected_models) ||
      settingsObj.upstream_model_update_check_enabled !== true
    ) {
      settingsObj.upstream_model_update_last_detected_models = []
    }
    if (typeof settingsObj.upstream_model_update_last_check_time !== 'number') {
      settingsObj.upstream_model_update_last_check_time = 0
    }
  }

  if (formData.type === CHANNEL_TYPE_ADVANCED_CUSTOM) {
    const advancedCustomConfig = parseAdvancedCustomConfig(
      formData.advanced_custom
    )
    if (advancedCustomConfig) {
      settingsObj.advanced_custom = advancedCustomConfig
    }
  } else if ('advanced_custom' in settingsObj) {
    delete settingsObj.advanced_custom
  }

  // Only set values are kept; the plugin's defaults apply to the rest.
  if (
    formData.type === CHANNEL_TYPE_TASK_PLUGIN &&
    Object.keys(formData.plugin_config ?? {}).length > 0
  ) {
    settingsObj.plugin_config = formData.plugin_config
  } else {
    delete settingsObj.plugin_config
  }
  if (
    formData.type === CHANNEL_TYPE_TASK_PLUGIN &&
    Object.keys(formData.plugin_routes ?? {}).length > 0
  ) {
    settingsObj.plugin_routes = formData.plugin_routes
  } else {
    delete settingsObj.plugin_routes
  }

  return JSON.stringify(settingsObj)
}

function normalizeBaseUrl(value: string | undefined): string {
  return String(value || '')
    .trim()
    .replace(/\/+$/, '')
}

/**
 * Build the extend_config payload persisted in the channel_extend table.
 * Always included so an all-zero payload clears existing overrides.
 */
function buildExtendConfig(formData: ChannelFormValues): ChannelExtendSettings {
  const responseHeaderMode = parseResponseHeaderMode(
    formData.response_header_mode
  )
  return {
    relay_timeout: formData.relay_timeout || 0,
    streaming_timeout: formData.streaming_timeout || 0,
    min_input_tokens: formData.min_input_tokens || 0,
    max_input_tokens: formData.max_input_tokens || 0,
    rpm_limit: formData.rpm_limit || 0,
    tpm_limit: formData.tpm_limit || 0,
    // Only Anthropic channels carry an auth mode; other types clear it.
    claude_auth_mode:
      formData.type === 14 && formData.claude_auth_mode !== 'api_key'
        ? formData.claude_auth_mode
        : undefined,
    // The response header filter only exists together with a mode; 'off' clears it.
    response_header_mode:
      responseHeaderMode === 'off' ? undefined : responseHeaderMode,
    response_headers:
      responseHeaderMode === 'off'
        ? undefined
        : parseResponseHeaderNames(formData.response_headers),
    cost_ratio: formData.cost_ratio || 0,
    // The form edits the limit in the display currency; persist quota units.
    quota_limit: parseQuotaFromDollars(formData.quota_limit_amount || 0),
    force_retry: Boolean(formData.force_retry),
    empty_output_error: Boolean(formData.empty_output_error),
    usage_correction: Boolean(formData.usage_correction),
    reject_image_input: Boolean(formData.reject_image_input),
    reject_video_input: Boolean(formData.reject_video_input),
    log_media_input: Boolean(formData.log_media_input),
    asset_library_account_id: formData.asset_library_account_id || 0,
    // The schedule only exists while enabled; undefined clears it.
    schedule: formData.schedule_enabled
      ? {
          timezone:
            formData.schedule_timezone?.trim() ||
            DEFAULT_CHANNEL_SCHEDULE_TIMEZONE,
          windows: (formData.schedule_windows ?? []).map((window) => ({
            days: [...window.days].sort((a, b) => a - b),
            start: window.start,
            end: window.end,
          })),
        }
      : undefined,
  }
}

function parseClaudeAuthMode(value: string | undefined): ClaudeAuthMode {
  return value === 'oauth' || value === 'auto' ? value : 'api_key'
}

/**
 * Transform form data to API payload for creating channel
 */
export function transformFormDataToCreatePayload(formData: ChannelFormValues): {
  mode: 'single' | 'batch' | 'multi_to_single'
  multi_key_mode?: 'random' | 'polling'
  batch_add_set_key_prefix_2_name?: boolean
  channel: Partial<Channel>
} {
  const mode = formData.multi_key_mode || 'single'

  const channel: Partial<Channel> = {
    name: formData.name,
    type: formData.type,
    base_url: normalizeBaseUrl(formData.base_url) || null,
    key: formData.key,
    openai_organization: formData.openai_organization || null,
    models: formData.models,
    group: formatGroups(formData.group),
    model_mapping: formData.model_mapping || null,
    priority: formData.priority || null,
    weight: formData.weight || null,
    test_model: formData.test_model || null,
    auto_ban: formData.auto_ban ?? 1,
    status: formData.status,
    status_code_mapping: formData.status_code_mapping || null,
    tag: formData.tag || null,
    remark: formData.remark || '',
    setting: buildSettingJSON(formData),
    param_override: formData.param_override || null,
    header_override: formData.header_override || null,
    settings: buildSettingsJSON(formData),
    other: formData.other || '',
    extend_config: buildExtendConfig(formData),
  }

  // Clean up empty strings to null for optional fields
  Object.keys(channel).forEach((key) => {
    if (channel[key as keyof typeof channel] === '') {
      ;(channel as Record<string, unknown>)[key] = null
    }
  })

  return {
    mode,
    multi_key_mode:
      mode === 'multi_to_single' ? formData.multi_key_type : undefined,
    batch_add_set_key_prefix_2_name:
      mode === 'batch' ? formData.batch_add_set_key_prefix_2_name : undefined,
    channel,
  }
}

/**
 * Transform form data to API payload for updating channel
 */
export function transformFormDataToUpdatePayload(
  formData: ChannelFormValues,
  channelId: number
): Partial<Channel> {
  const payload: Partial<Channel> = {
    id: channelId,
    name: formData.name,
    type: formData.type,
    base_url: normalizeBaseUrl(formData.base_url) || null,
    openai_organization: formData.openai_organization || null,
    models: formData.models,
    group: formatGroups(formData.group),
    model_mapping: formData.model_mapping || null,
    priority: formData.priority ?? 0,
    weight: formData.weight ?? 0,
    test_model: formData.test_model || null,
    auto_ban: formData.auto_ban ?? 1,
    status_code_mapping: formData.status_code_mapping || null,
    tag: formData.tag || null,
    remark: formData.remark || '',
    setting: buildSettingJSON(formData),
    param_override: formData.param_override || null,
    header_override: formData.header_override || null,
    settings: buildSettingsJSON(formData),
    other: formData.other || '',
    extend_config: buildExtendConfig(formData),
  }

  // Only include key if it was changed (not empty)
  if (formData.key && formData.key.trim()) {
    payload.key = formData.key
  }

  // Clean up empty strings to null for optional fields
  Object.keys(payload).forEach((key) => {
    if (payload[key as keyof typeof payload] === '') {
      ;(payload as Record<string, unknown>)[key] = null
    }
  })

  // Send explicit empty strings for nullable fields so GORM updates can clear them.
  payload.base_url = normalizeBaseUrl(formData.base_url) || ''
  payload.openai_organization = formData.openai_organization || ''
  payload.test_model = formData.test_model || ''
  payload.tag = formData.tag || ''
  payload.remark = formData.remark || ''
  payload.model_mapping = formData.model_mapping || ''
  payload.status_code_mapping = formData.status_code_mapping || ''
  payload.param_override = formData.param_override || ''
  payload.header_override = formData.header_override || ''

  return payload
}

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Validate JSON string
 */
export function validateJSON(value: string): boolean {
  if (!value || value.trim() === '') return true
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

/**
 * Validate model mapping format
 */
export function validateModelMapping(value: string): boolean {
  if (!value || value.trim() === '') return true
  return validateJSON(value)
}

/**
 * Parse models string to array
 */
export function parseModels(models: string): string[] {
  if (!models) return []
  return models
    .split(',')
    .map((m) => m.trim())
    .filter((m) => m.length > 0)
}

/**
 * Parse groups string to array
 */
export function parseGroups(groups: string): string[] {
  if (!groups) return []
  return groups
    .split(',')
    .map((g) => g.trim())
    .filter((g) => g.length > 0)
}

/**
 * Format models array to string
 */
export function formatModels(models: string[]): string {
  return models.join(',')
}

/**
 * Format groups array to string
 */
export function formatGroups(groups: string[]): string {
  return groups.join(',')
}

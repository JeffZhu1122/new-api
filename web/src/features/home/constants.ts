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
/**
 * Home page constants
 * All hardcoded data for home page sections
 */
import type { TFunction } from 'i18next'

// Layout - Main base classes
export const MAIN_BASE_CLASSES = 'bg-background text-foreground w-full'

// Hero section - AI Applications (Left side)
export const AI_APPLICATIONS = [
  'LobeHub.Color',
  'Dify.Color',
  'OpenWebUI',
  'Cline',
] as const

// Hero section - AI Models (Right side)
export const AI_MODELS = [
  'Qwen.Color',
  'DeepSeek.Color',
  'Doubao.Color',
  'OpenAI',
  'Claude.Color',
  'Gemini.Color',
] as const

// Hero section - Gateway Features
export const GATEWAY_FEATURES = [
  'Cost Tracking',
  'Model Access',
  'Guardrails',
  'Observability',
  'Budgets',
  'Load Balancing',
  'Rate Limiting',
  'Token Mgmt',
  'Prompt Caching',
  'Pass-Through',
] as const

// Stats section - Default statistics
export const DEFAULT_STATS = [
  {
    value: '50',
    suffix: '+',
    description: 'upstream services integrated',
  },
  {
    value: '100',
    suffix: '+',
    description: 'model billing support',
  },
  {
    value: '50',
    suffix: '+',
    description: 'compatible API routes',
  },
  {
    value: '10',
    suffix: '+',
    description: 'scheduling controls',
  },
] as const

// Features section - Default features
export const DEFAULT_FEATURES = [
  {
    title: 'Lightning Fast',
    description:
      'Optimized network architecture ensures millisecond response times',
    iconName: 'Zap',
  },
  {
    title: 'Secure & Reliable',
    description:
      'Enterprise-grade security with comprehensive permission management',
    iconName: 'Shield',
  },
  {
    title: 'Global Coverage',
    description: 'Multi-region deployment for stable global access',
    iconName: 'Globe',
  },
  {
    title: 'Developer Friendly',
    description: 'Compatible API routes for common AI application workflows',
    iconName: 'Code',
  },
  {
    title: 'High Performance',
    description: 'Support for high concurrency with automatic load balancing',
    iconName: 'Gauge',
  },
  {
    title: 'Transparent Billing',
    description: 'Pay-as-you-go with real-time usage monitoring',
    iconName: 'DollarSign',
  },
  {
    title: 'Team Collaboration',
    description: 'Multi-user management with flexible permission allocation',
    iconName: 'Users',
  },
  {
    title: 'Open Source',
    description: 'Community driven, self-hosted, and extensible',
    iconName: 'HeartHandshake',
  },
] as const

export function getGatewayFeatures(t: TFunction) {
  return GATEWAY_FEATURES.map((feature) => t(feature))
}

export function getDefaultStats(t: TFunction) {
  return DEFAULT_STATS.map((stat) => ({
    ...stat,
    description: stat.description ? t(stat.description) : undefined,
  }))
}

export function getDefaultFeatures(t: TFunction) {
  return DEFAULT_FEATURES.map((feature) => ({
    ...feature,
    title: t(feature.title),
    description: t(feature.description),
  }))
}

// Modern home page ---------------------------------------------------------

/**
 * Stages of the hero diagram, numbered 1 to 4 above the drawing and listed
 * under it.
 */
export const MODERN_STAGES = [
  {
    title: 'Open models',
    description: 'Llama, Mistral, DeepSeek, Qwen and more',
  },
  { title: 'Gateway', description: 'Checks the key and picks a channel' },
  {
    title: 'Billing',
    description: 'Counts the tokens and cost of each request',
  },
  { title: 'Your app', description: 'One OpenAI-compatible endpoint' },
] as const

// The families, capabilities, steps and questions below are the copy of both
// the modern and the kraft home page.

/**
 * Open model families only, no closed-source ones: open models from outside
 * mainland China first, then those from mainland China. `icon` names a
 * @lobehub/icons logo (src/lib/lobe-icon.tsx).
 */
export const MODERN_MODEL_FAMILIES = [
  { name: 'Llama', vendor: 'Meta', icon: 'Meta.Color' },
  { name: 'Mistral', vendor: 'Mistral AI', icon: 'Mistral.Color' },
  { name: 'Gemma', vendor: 'Google', icon: 'Gemma.Color' },
  { name: 'gpt-oss', vendor: 'OpenAI', icon: 'OpenAI' },
  { name: 'DeepSeek', vendor: 'DeepSeek', icon: 'DeepSeek.Color' },
  { name: 'Qwen', vendor: 'Alibaba Cloud', icon: 'Qwen.Color' },
  { name: 'Kimi', vendor: 'Moonshot AI', icon: 'Kimi' },
  { name: 'GLM', vendor: 'Z.ai', icon: 'ZAI' },
] as const

export const MODERN_CAPABILITIES = [
  {
    title: 'A single API key',
    description:
      'Call any model offered here with one key and one request format.',
  },
  {
    title: 'Routing and failover',
    description:
      'Requests spread across upstream channels by priority and weight; a failed call can retry on another channel.',
  },
  {
    title: 'Usage you can audit',
    description:
      'Every request is logged with its model, tokens and cost, so spend is never a guess.',
  },
  {
    title: 'Quotas and groups',
    description:
      'Give each key its own quota, expiry, model list and IP allowlist, and price by user group.',
  },
  {
    title: 'Images, video and audio',
    description:
      'Asynchronous generation tasks run on the same keys and the same bill.',
  },
] as const

export const MODERN_STEPS = [
  {
    title: 'Create an account',
    description: 'Sign up, then add balance in the wallet.',
  },
  {
    title: 'Create an API key',
    description: 'Make a key in the console and set its group and limits.',
  },
  {
    title: 'Change the base URL',
    description:
      'Point your SDK or client at this site and keep the rest of your code.',
  },
  {
    title: 'Watch the usage',
    description: 'Follow requests, tokens and spend in the usage logs.',
  },
] as const

export const MODERN_FAQ = [
  {
    question: 'Which SDKs and clients work?',
    answer:
      'Any client that speaks an OpenAI-compatible API, which most SDKs and open-model tools support. Set its base URL to this site and use a key created in the console.',
  },
  {
    question: 'How is usage billed?',
    answer:
      'Each request is priced by its model and your group. Every charge appears in the usage log with its tokens and cost.',
  },
  {
    question: 'What happens when an upstream fails?',
    answer:
      'Requests are routed across channels. Depending on the site settings, a failed call retries on another channel and a failing channel is disabled automatically.',
  },
  {
    question: 'Can I limit what a key can do?',
    answer:
      'Yes. Each key can have its own quota, expiry, model list, IP allowlist and group.',
  },
  {
    question: 'Where do I see the models and prices?',
    answer:
      'The pricing page lists every model this site offers with its current price.',
  },
] as const

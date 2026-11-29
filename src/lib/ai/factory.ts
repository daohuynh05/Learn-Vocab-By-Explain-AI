import { decryptSecret } from '@/lib/crypto';
import type { AIProviderId, UserProfile, UserSettings } from '@/lib/types';
import { GeminiAdapter } from './gemini-adapter';
import { HeuristicFallbackAdapter } from './heuristic-adapter';
import { OpenAICompatibleAdapter } from './openai-compatible-adapter';
import { PROVIDER_PRESETS, type AIProviderAdapter } from './types';

function getSystemApiKey(provider: AIProviderId): string {
  switch (provider) {
    case 'gemini':
      return process.env.GEMINI_API_KEY || '';
    case 'deepseek':
      return process.env.DEEPSEEK_API_KEY || '';
    case 'openai':
      return process.env.OPENAI_API_KEY || '';
    case 'custom':
      return process.env.CUSTOM_AI_API_KEY || '';
    default:
      return '';
  }
}

export interface ResolvedAIContext {
  adapter: AIProviderAdapter;
  source: 'byok' | 'system' | 'heuristic';
  quotaExceeded: boolean;
}

export function createAdapterFromConfig(
  provider: AIProviderId,
  apiKey: string,
  model?: string,
  baseUrl?: string
): AIProviderAdapter {
  const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.gemini;
  if (provider === 'gemini') {
    return new GeminiAdapter({
      provider,
      apiKey,
      model: model || preset.defaultModel,
      baseUrl: baseUrl || preset.defaultBaseUrl,
    });
  }

  return new OpenAICompatibleAdapter({
    provider,
    apiKey,
    model: model || preset.defaultModel,
    baseUrl: baseUrl || preset.defaultBaseUrl,
  });
}

/**
 * Dual-mode AI resolver:
 * 1. If user provided a BYOK key in Settings -> always use their chosen provider & key (no SaaS quota).
 * 2. Else if System API key is configured -> check SaaS daily quota (if APP_MODE=saas & free tier).
 * 3. Else -> gracefully fall back to HeuristicFallbackAdapter so the app remains usable out-of-the-box.
 */
export function resolveAIAdapter(
  settings: UserSettings,
  profile?: UserProfile
): ResolvedAIContext {
  const personalKey = decryptSecret(settings.encryptedApiKey);
  if (personalKey) {
    return {
      adapter: createAdapterFromConfig(
        settings.aiProvider,
        personalKey,
        settings.aiModel,
        settings.aiBaseUrl
      ),
      source: 'byok',
      quotaExceeded: false,
    };
  }

  const appMode = process.env.APP_MODE === 'saas' ? 'saas' : 'personal';
  const freeDailyLimit = Number(process.env.FREE_DAILY_AI_CREDITS || '15');

  const preferredProvider =
    settings.aiProvider || ((process.env.DEFAULT_AI_PROVIDER as AIProviderId) || 'gemini');

  const systemKey =
    getSystemApiKey(preferredProvider) ||
    getSystemApiKey('gemini') ||
    getSystemApiKey('deepseek') ||
    getSystemApiKey('openai');

  if (systemKey) {
    const resolvedProvider: AIProviderId = getSystemApiKey(preferredProvider)
      ? preferredProvider
      : getSystemApiKey('gemini')
        ? 'gemini'
        : getSystemApiKey('deepseek')
          ? 'deepseek'
          : 'openai';

    if (
      appMode === 'saas' &&
      profile &&
      profile.planTier === 'free' &&
      profile.aiCreditsUsedToday >= freeDailyLimit
    ) {
      return {
        adapter: new HeuristicFallbackAdapter(),
        source: 'heuristic',
        quotaExceeded: true,
      };
    }

    const systemModel =
      resolvedProvider === settings.aiProvider && settings.aiModel
        ? settings.aiModel
        : resolvedProvider === process.env.DEFAULT_AI_PROVIDER && process.env.DEFAULT_AI_MODEL
          ? process.env.DEFAULT_AI_MODEL
          : PROVIDER_PRESETS[resolvedProvider].defaultModel;

    return {
      adapter: createAdapterFromConfig(
        resolvedProvider,
        systemKey,
        systemModel,
        resolvedProvider === 'custom' ? process.env.CUSTOM_AI_BASE_URL : undefined
      ),
      source: 'system',
      quotaExceeded: false,
    };
  }

  return {
    adapter: new HeuristicFallbackAdapter(),
    source: 'heuristic',
    quotaExceeded: false,
  };
}

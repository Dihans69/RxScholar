import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { resolveIntegrationRuntimeConfig } from '../integrations';
import {
  AIConfigurationDoc,
  AIFeatureKey,
  AIModelConfig,
  ThinkingLevelOption,
} from '../types';
import { buildGenerationParamsForModel, getAIConfiguration } from './aiConfiguration';
import { resolveModelRoute } from './aiModelManager';

export interface GeminiGenerateInput {
  featureKey: AIFeatureKey | string;
  systemInstruction: string;
  prompt: string;
  modelOverride?: string | null;
  temperatureOverride?: number | null;
  maxTokensOverride?: number | null;
  thinkingLevelOverride?: ThinkingLevelOption | null;
  responseMimeType?: 'application/json' | 'text/plain';
  responseSchema?: Record<string, unknown>;
  /** Optional injection hook used in automated unit tests */
  clientFactory?: (apiKey: string) => {
    models: {
      generateContent: (params: Record<string, unknown>) => Promise<{
        text?: string;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      }>;
    };
  };
}

export interface GeminiGenerateResult {
  text: string;
  requestedModel: string;
  executedModel: string;
  fallbackUsed: boolean;
  attempts: Array<{ model: string; attempt: number; error?: string }>;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  sdkConfigUsed: Record<string, unknown>;
}

function mapThinkingLevel(level: ThinkingLevelOption): ThinkingLevel {
  switch (level) {
    case 'MINIMAL':
      return ThinkingLevel.MINIMAL;
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'MEDIUM':
      return ThinkingLevel.MEDIUM;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    default:
      return ThinkingLevel.LOW;
  }
}

export function estimateCostFromModel(
  modelCfg: AIModelConfig | undefined,
  inputTokens: number,
  outputTokens: number
): number {
  const inRate = modelCfg?.inputCostPerMillionUsd ?? 0.15;
  const outRate = modelCfg?.outputCostPerMillionUsd ?? 0.6;
  const cost = (inputTokens / 1_000_000) * inRate + (outputTokens / 1_000_000) * outRate;
  return Number(cost.toFixed(6));
}

function isNonRetriableKeyError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('gemini api key is missing') ||
    lower.includes('disabled by administrator')
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms.`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateWithConfiguredGemini(
  input: GeminiGenerateInput,
  configOverride?: AIConfigurationDoc
): Promise<GeminiGenerateResult> {
  const config = configOverride || (await getAIConfiguration());

  if (!config.aiEnabled) {
    throw new Error('AI Engine is globally disabled by administrator.');
  }

  const featureFlag = config.enabledFeatures?.[input.featureKey as AIFeatureKey];
  if (featureFlag === false) {
    throw new Error(`AI feature '${input.featureKey}' is currently disabled by administrator.`);
  }

  let apiKey = '';
  if (input.clientFactory) {
    apiKey = 'injected-test-key';
  } else {
    const runtime = await resolveIntegrationRuntimeConfig('gemini');
    if (!runtime.isEnabled) {
      throw new Error('Google Gemini integration is disabled in Admin → Settings → API & Integrations.');
    }
    apiKey = runtime.secrets.apiKey || process.env.GEMINI_API_KEY || '';
  }

  if (!apiKey) {
    throw new Error(
      'Gemini API key is not configured. Add it in Admin → Settings → API & Integrations → Google Gemini.'
    );
  }

  const route = resolveModelRoute(config, input.featureKey, input.modelOverride);
  const requestedModel = route.primaryModelId;
  const ai = input.clientFactory
    ? input.clientFactory(apiKey)
    : new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

  const attempts: Array<{ model: string; attempt: number; error?: string }> = [];
  const startedAt = Date.now();
  const maxRetriesPerModel = Math.max(0, Math.min(3, config.parameters.maxRetries ?? 1));
  const timeoutMs = Math.max(5_000, config.parameters.requestTimeoutMs ?? 60_000);

  let lastError: Error | null = null;

  for (const modelId of route.candidateOrder) {
    const modelCfg = route.modelConfigsById.get(modelId);
    const safeParams = buildGenerationParamsForModel(modelCfg, config, {
      temperature: input.temperatureOverride,
      maxOutputTokens: input.maxTokensOverride,
      thinkingLevel: input.thinkingLevelOverride,
    });

    const sdkConfig: Record<string, unknown> = {
      systemInstruction: input.systemInstruction,
      maxOutputTokens: safeParams.maxOutputTokens,
    };
    if (typeof safeParams.temperature === 'number') sdkConfig.temperature = safeParams.temperature;
    if (typeof safeParams.topP === 'number') sdkConfig.topP = safeParams.topP;
    if (typeof safeParams.topK === 'number') sdkConfig.topK = safeParams.topK;
    if (safeParams.thinkingConfig) {
      sdkConfig.thinkingConfig = {
        thinkingLevel: mapThinkingLevel(safeParams.thinkingConfig.thinkingLevel),
      };
    }
    if (input.responseMimeType) {
      sdkConfig.responseMimeType = input.responseMimeType;
    }
    if (input.responseSchema) {
      sdkConfig.responseSchema = input.responseSchema;
    }

    for (let attempt = 1; attempt <= maxRetriesPerModel + 1; attempt++) {
      try {
        const res = await withTimeout(
          ai.models.generateContent({
            model: modelId,
            contents: input.prompt,
            config: sdkConfig,
          }),
          timeoutMs,
          `Gemini(${modelId})`
        );

        const text = typeof res?.text === 'string' ? res.text : '';
        if (!text.trim()) {
          throw new Error(`Model '${modelId}' returned an empty completion.`);
        }

        const inputTokens = Number(res.usageMetadata?.promptTokenCount || 0);
        const outputTokens = Number(res.usageMetadata?.candidatesTokenCount || 0);
        const totalTokens = Number(res.usageMetadata?.totalTokenCount || inputTokens + outputTokens);
        const estimatedCostUsd = estimateCostFromModel(modelCfg, inputTokens, outputTokens);

        attempts.push({ model: modelId, attempt });

        return {
          text,
          requestedModel,
          executedModel: modelId,
          fallbackUsed: modelId !== requestedModel,
          attempts,
          inputTokens,
          outputTokens,
          totalTokens,
          estimatedCostUsd,
          latencyMs: Date.now() - startedAt,
          sdkConfigUsed: sdkConfig,
        };
      } catch (err) {
        const errObj = err instanceof Error ? err : new Error(String(err));
        lastError = errObj;
        attempts.push({ model: modelId, attempt, error: errObj.message });

        if (isNonRetriableKeyError(errObj.message)) {
          throw errObj;
        }
        if (attempt <= maxRetriesPerModel) {
          await sleep(Math.min(1500, 250 * attempt));
        }
      }
    }
  }

  throw lastError || new Error('All configured Gemini models failed to respond.');
}

import { HttpsError } from 'firebase-functions/v2/https';
import {
  AIConfigurationDoc,
  AIFeatureKey,
  AIModelConfig,
} from '../types';
import { getAIConfiguration, updateAIConfiguration } from './aiConfiguration';

export interface ResolvedModelRoute {
  primaryModelId: string;
  candidateOrder: string[];
  modelConfigsById: Map<string, AIModelConfig>;
}

export function resolveModelRoute(
  config: AIConfigurationDoc,
  featureKey?: AIFeatureKey | string,
  explicitModelOverride?: string | null
): ResolvedModelRoute {
  const map = new Map<string, AIModelConfig>();
  for (const m of config.models || []) {
    map.set(m.modelId, m);
  }

  const isEnabled = (id?: string | null): id is string => {
    if (!id || !id.trim()) return false;
    const cfg = map.get(id.trim());
    return cfg ? cfg.isEnabled : false;
  };

  const ordered: string[] = [];
  const pushUnique = (id?: string | null) => {
    if (isEnabled(id) && !ordered.includes(id.trim())) {
      ordered.push(id.trim());
    }
  };

  // 1. Prompt / request explicit model override
  pushUnique(explicitModelOverride);
  // 2. Per-feature model mapping
  if (featureKey && config.featureModels) {
    pushUnique(config.featureModels[featureKey as AIFeatureKey]);
  }
  // 3. Global active model
  pushUnique(config.activeModel);
  // 4. Primary fallback model
  pushUnique(config.fallbackModel);
  // 5. Fallback chain
  for (const fb of config.fallbackChain || []) {
    pushUnique(fb);
  }
  // 6. Any remaining enabled models sorted by priority
  for (const m of [...(config.models || [])].sort((a, b) => a.priorityOrder - b.priorityOrder)) {
    pushUnique(m.modelId);
  }

  if (ordered.length === 0) {
    throw new HttpsError(
      'failed-precondition',
      'No enabled Gemini models are configured in AI Management. Enable at least one model in Admin → AI Control Center.'
    );
  }

  return {
    primaryModelId: ordered[0],
    candidateOrder: ordered,
    modelConfigsById: map,
  };
}

export async function listAIModels(): Promise<{
  activeModel: string;
  fallbackModel: string;
  fallbackChain: string[];
  models: AIModelConfig[];
  featureModels: Partial<Record<AIFeatureKey, string>>;
}> {
  const cfg = await getAIConfiguration();
  return {
    activeModel: cfg.activeModel,
    fallbackModel: cfg.fallbackModel,
    fallbackChain: cfg.fallbackChain,
    models: cfg.models,
    featureModels: cfg.featureModels,
  };
}

export async function upsertAIModel(
  modelInput: Partial<AIModelConfig> & { modelId: string },
  actorUid: string
): Promise<AIConfigurationDoc> {
  const modelId = modelInput.modelId.trim();
  if (!modelId) {
    throw new HttpsError('invalid-argument', 'modelId is required.');
  }
  const cfg = await getAIConfiguration();
  const isG4 = modelId.startsWith('gemini-4-');
  const existingIdx = cfg.models.findIndex((m) => m.modelId === modelId);

  const merged: AIModelConfig = existingIdx >= 0
    ? { ...cfg.models[existingIdx], ...modelInput, modelId }
    : {
        modelId,
        displayName: modelInput.displayName || modelId,
        provider: modelInput.provider || 'google-gemini',
        description: modelInput.description || 'Custom Gemini model configured by administrator.',
        role: modelInput.role || 'custom',
        isEnabled: modelInput.isEnabled !== false,
        isDefault: Boolean(modelInput.isDefault),
        isFallback: Boolean(modelInput.isFallback),
        priorityOrder: modelInput.priorityOrder ?? cfg.models.length + 1,
        supportsTemperature: modelInput.supportsTemperature ?? !isG4,
        supportsTopP: modelInput.supportsTopP ?? !isG4,
        supportsTopK: modelInput.supportsTopK ?? !isG4,
        supportsThinkingLevel: modelInput.supportsThinkingLevel ?? isG4,
        allowedThinkingLevels: modelInput.allowedThinkingLevels ?? (isG4 ? ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'] : undefined),
        supportsStructuredJson: modelInput.supportsStructuredJson ?? true,
        maxContextTokens: modelInput.maxContextTokens ?? 1_048_576,
        maxOutputTokensCap: modelInput.maxOutputTokensCap ?? 65_536,
        recommendedFeatures: modelInput.recommendedFeatures || [],
        inputCostPerMillionUsd: modelInput.inputCostPerMillionUsd ?? 0.25,
        outputCostPerMillionUsd: modelInput.outputCostPerMillionUsd ?? 1.0,
      };

  let nextModels = existingIdx >= 0
    ? cfg.models.map((m, i) => (i === existingIdx ? merged : m))
    : [...cfg.models, merged];

  let nextActive = cfg.activeModel;
  let nextFallback = cfg.fallbackModel;

  if (merged.isDefault) {
    nextActive = merged.modelId;
    nextModels = nextModels.map((m) => ({ ...m, isDefault: m.modelId === merged.modelId }));
  }
  if (merged.isFallback) {
    nextFallback = merged.modelId;
    nextModels = nextModels.map((m) => ({ ...m, isFallback: m.modelId === merged.modelId }));
  }

  return updateAIConfiguration(
    {
      activeModel: nextActive,
      fallbackModel: nextFallback,
      models: nextModels,
    },
    actorUid
  );
}

export async function setDefaultAndFallbackModel(
  activeModel: string,
  fallbackModel: string,
  fallbackChain: string[] | undefined,
  featureModels: Partial<Record<AIFeatureKey, string>> | undefined,
  actorUid: string
): Promise<AIConfigurationDoc> {
  const cfg = await getAIConfiguration();
  const knownIds = new Set(cfg.models.map((m) => m.modelId));
  if (!knownIds.has(activeModel)) {
    throw new HttpsError('invalid-argument', `Active model '${activeModel}' does not exist in configured models.`);
  }
  if (!knownIds.has(fallbackModel)) {
    throw new HttpsError('invalid-argument', `Fallback model '${fallbackModel}' does not exist in configured models.`);
  }

  const nextModels = cfg.models.map((m) => ({
    ...m,
    isDefault: m.modelId === activeModel,
    isFallback: m.modelId === fallbackModel,
    isEnabled: m.modelId === activeModel || m.modelId === fallbackModel ? true : m.isEnabled,
  }));

  return updateAIConfiguration(
    {
      activeModel,
      fallbackModel,
      fallbackChain: fallbackChain ?? cfg.fallbackChain,
      featureModels: featureModels ?? cfg.featureModels,
      models: nextModels,
    },
    actorUid
  );
}

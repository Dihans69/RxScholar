import { adminDb } from '../firebaseAdmin';
import {
  AIConfigurationDoc,
  AIFeatureKey,
  AIModelConfig,
  ThinkingLevelOption,
} from '../types';

export const AI_CONFIG_DOC_ID = 'global';

export const DEFAULT_AI_MODELS: AIModelConfig[] = [
  {
    modelId: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen (Default)',
    provider: 'google-gemini',
    description:
      'Default fast frontier model for pharmaceutical summarization, pharmacy study notes, MCQs, Q&A, and structured JSON generation.',
    role: 'default',
    isEnabled: true,
    isDefault: true,
    isFallback: false,
    priorityOrder: 1,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: [
      'paper_summarization',
      'evidence_extraction',
      'paper_qa',
      'pharmacy_notes',
      'mcq_generation',
      'tutorial_generation',
      'article_generation',
      'topic_explanation',
      'diagram_specification',
    ],
    inputCostPerMillionUsd: 0.15,
    outputCostPerMillionUsd: 0.60,
  },
  {
    modelId: 'gemini-3.1-flash-lite',
    displayName: 'Gemini 3.1 Flash Lite (Fast)',
    provider: 'google-gemini',
    description:
      'Ultra-low-latency model for quick classification, topic tagging, verification checks, and lightweight fallback.',
    role: 'fast',
    isEnabled: true,
    isDefault: false,
    isFallback: true,
    priorityOrder: 2,
    supportsTemperature: true,
    supportsTopP: true,
    supportsTopK: true,
    supportsThinkingLevel: false,
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 32_768,
    recommendedFeatures: ['paper_qa', 'topic_explanation', 'evidence_extraction'],
    inputCostPerMillionUsd: 0.075,
    outputCostPerMillionUsd: 0.30,
  },
  {
    modelId: 'gemini-4-neon',
    displayName: 'Gemini 4 Neon (Deep Synthesis)',
    provider: 'google-gemini',
    description:
      'High-capability reasoning model for multi-paper literature reviews, research gap detection, hypotheses, and cross-study comparison.',
    role: 'reasoning',
    isEnabled: true,
    isDefault: false,
    isFallback: false,
    priorityOrder: 3,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: [
      'literature_review',
      'gap_analysis',
      'research_question_generation',
      'paper_comparison',
    ],
    inputCostPerMillionUsd: 1.25,
    outputCostPerMillionUsd: 5.00,
  },
  {
    modelId: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon (Scientific Audit)',
    provider: 'google-gemini',
    description:
      'High-precision model for deep pharmacology audits, statistical validation, and complex synthesis fallback.',
    role: 'deep_analysis',
    isEnabled: true,
    isDefault: false,
    isFallback: false,
    priorityOrder: 4,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: ['gap_analysis', 'literature_review', 'paper_comparison'],
    inputCostPerMillionUsd: 2.00,
    outputCostPerMillionUsd: 8.00,
  },
  {
    modelId: 'gemini-4-argon',
    displayName: 'Gemini 4 Argon (Balanced Reasoning)',
    provider: 'google-gemini',
    description:
      'Balanced reasoning model for pharmaceutical mechanism diagrams, synthesis planning, and advanced study guides.',
    role: 'reasoning',
    isEnabled: true,
    isDefault: false,
    isFallback: false,
    priorityOrder: 5,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: ['diagram_specification', 'tutorial_generation', 'article_generation'],
    inputCostPerMillionUsd: 0.60,
    outputCostPerMillionUsd: 2.40,
  },
];

export const DEFAULT_ENABLED_FEATURES: Record<AIFeatureKey, boolean> = {
  paper_summarization: true,
  evidence_extraction: true,
  literature_review: true,
  gap_analysis: true,
  research_question_generation: true,
  paper_comparison: true,
  paper_qa: true,
  pharmacy_notes: true,
  mcq_generation: true,
  tutorial_generation: true,
  article_generation: true,
  topic_explanation: true,
  diagram_specification: true,
};

export function createDefaultAIConfiguration(actorUid = 'system'): AIConfigurationDoc {
  const now = new Date().toISOString();
  return {
    id: AI_CONFIG_DOC_ID,
    configId: AI_CONFIG_DOC_ID,
    aiEnabled: true,
    activeModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    fallbackChain: ['gemini-3.1-flash-lite', 'gemini-4-argon', 'gemini-4-neon'],
    models: DEFAULT_AI_MODELS.map((m) => ({ ...m })),
    featureModels: {
      paper_summarization: 'gemini-4-hydrogen',
      evidence_extraction: 'gemini-4-hydrogen',
      literature_review: 'gemini-4-neon',
      gap_analysis: 'gemini-4-neon',
      research_question_generation: 'gemini-4-neon',
      paper_comparison: 'gemini-4-neon',
      paper_qa: 'gemini-4-hydrogen',
      pharmacy_notes: 'gemini-4-hydrogen',
      mcq_generation: 'gemini-4-hydrogen',
      tutorial_generation: 'gemini-4-hydrogen',
      article_generation: 'gemini-4-hydrogen',
      topic_explanation: 'gemini-4-hydrogen',
      diagram_specification: 'gemini-4-argon',
    },
    enabledFeatures: { ...DEFAULT_ENABLED_FEATURES },
    parameters: {
      temperature: 0.3,
      maxOutputTokens: 4096,
      topP: 0.9,
      topK: 40,
      thinkingLevel: 'LOW',
      requestTimeoutMs: 60_000,
      maxRetries: 2,
    },
    contentDefaults: {
      defaultOutputFormat: 'structured_json',
      defaultWritingStyle: 'academic',
      defaultLanguage: 'English',
      supportedLanguages: ['English', 'Spanish', 'Hindi', 'French', 'German', 'Arabic'],
      educationLevels: ['D.Pharm', 'B.Pharm', 'M.Pharm', 'Pharm.D', 'PhD', 'Competitive'],
      researchCategories: [
        'Pharmacology',
        'Pharmaceutics',
        'Medicinal Chemistry',
        'Pharmacognosy',
        'Clinical Pharmacy',
        'Pharmaceutical Analysis',
        'Regulatory Affairs',
        'Biopharmaceutics & PK',
        'Nanomedicine & Drug Delivery',
        'Pharmaceutical Biotechnology',
      ],
      difficultyLevels: ['Beginner', 'Intermediate', 'Advanced', 'Research / PG'],
      defaultCitationStyle: 'Vancouver',
      minPapersForLiteratureReview: 2,
      maxPapersPerBatch: 10,
      maxPapersForComparison: 5,
      requireSourceGrounding: true,
      allowAbstractOnlyAnalysis: true,
      enableDiagramSpecification: true,
    },
    policies: {
      requireManualReviewBeforePublish: true,
      autoPublishGeneratedNotes: false,
      autoPublishMcqs: false,
      autoPublishResearchSummaries: false,
      autoApproveVerifiedOnly: false,
      enableDailyAutoGeneration: false,
      enableWeeklyResearchDigest: false,
      enableWeeklyGapDetection: false,
      enableAutoExpansionOnImport: false,
      maxItemsPerScheduledRun: 5,
    },
    quotas: {
      dailyRequestLimit: 500,
      monthlyRequestLimit: 10_000,
      dailyTokenBudget: 2_000_000,
      monthlyTokenBudget: 40_000_000,
      perUserDailyLimit: 40,
      blockOnBudgetExceeded: true,
    },
    schedules: {
      dailyContentCron: '0 4 * * *',
      weeklyDigestCron: '0 5 * * 1',
      weeklyGapCron: '0 6 * * 3',
    },
    version: 1,
    updatedBy: actorUid,
    createdAt: now,
    updatedAt: now,
  };
}

export async function ensureAIConfigurationInitialized(actorUid = 'system'): Promise<AIConfigurationDoc> {
  const ref = adminDb.collection('aiConfigurations').doc(AI_CONFIG_DOC_ID);
  const snap = await ref.get();
  if (snap.exists) {
    const existing = snap.data() as AIConfigurationDoc;
    const defaults = createDefaultAIConfiguration(actorUid);
    return {
      ...defaults,
      ...existing,
      models: Array.isArray(existing.models) && existing.models.length > 0 ? existing.models : defaults.models,
      featureModels: { ...defaults.featureModels, ...(existing.featureModels || {}) },
      enabledFeatures: { ...defaults.enabledFeatures, ...(existing.enabledFeatures || {}) },
      parameters: { ...defaults.parameters, ...(existing.parameters || {}) },
      contentDefaults: { ...defaults.contentDefaults, ...(existing.contentDefaults || {}) },
      policies: { ...defaults.policies, ...(existing.policies || {}) },
      quotas: { ...defaults.quotas, ...(existing.quotas || {}) },
      schedules: { ...defaults.schedules, ...(existing.schedules || {}) },
    };
  }
  const initial = createDefaultAIConfiguration(actorUid);
  await ref.set(initial);
  return initial;
}

export async function getAIConfiguration(): Promise<AIConfigurationDoc> {
  return ensureAIConfigurationInitialized('system');
}

export async function updateAIConfiguration(
  updates: Partial<AIConfigurationDoc>,
  actorUid: string
): Promise<AIConfigurationDoc> {
  const current = await ensureAIConfigurationInitialized(actorUid);
  const next: AIConfigurationDoc = {
    ...current,
    aiEnabled: typeof updates.aiEnabled === 'boolean' ? updates.aiEnabled : current.aiEnabled,
    activeModel: typeof updates.activeModel === 'string' && updates.activeModel.trim() ? updates.activeModel.trim() : current.activeModel,
    fallbackModel:
      typeof updates.fallbackModel === 'string' && updates.fallbackModel.trim()
        ? updates.fallbackModel.trim()
        : current.fallbackModel,
    fallbackChain: Array.isArray(updates.fallbackChain)
      ? updates.fallbackChain.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
      : current.fallbackChain,
    models: Array.isArray(updates.models) && updates.models.length > 0 ? updates.models : current.models,
    featureModels: updates.featureModels
      ? { ...current.featureModels, ...updates.featureModels }
      : current.featureModels,
    enabledFeatures: updates.enabledFeatures
      ? { ...current.enabledFeatures, ...updates.enabledFeatures }
      : current.enabledFeatures,
    parameters: updates.parameters
      ? {
          ...current.parameters,
          ...updates.parameters,
          maxOutputTokens: Math.min(65_536, Math.max(128, Number(updates.parameters.maxOutputTokens ?? current.parameters.maxOutputTokens))),
          requestTimeoutMs: Math.min(180_000, Math.max(5_000, Number(updates.parameters.requestTimeoutMs ?? current.parameters.requestTimeoutMs))),
          maxRetries: Math.min(5, Math.max(0, Number(updates.parameters.maxRetries ?? current.parameters.maxRetries))),
        }
      : current.parameters,
    contentDefaults: updates.contentDefaults
      ? { ...current.contentDefaults, ...updates.contentDefaults }
      : current.contentDefaults,
    policies: updates.policies
      ? {
          ...current.policies,
          ...updates.policies,
          maxItemsPerScheduledRun: Math.min(25, Math.max(1, Number(updates.policies.maxItemsPerScheduledRun ?? current.policies.maxItemsPerScheduledRun))),
        }
      : current.policies,
    quotas: updates.quotas ? { ...current.quotas, ...updates.quotas } : current.quotas,
    schedules: updates.schedules ? { ...current.schedules, ...updates.schedules } : current.schedules,
    version: (current.version || 1) + 1,
    updatedBy: actorUid,
    updatedAt: new Date().toISOString(),
  };

  await adminDb.collection('aiConfigurations').doc(AI_CONFIG_DOC_ID).set(next);
  return next;
}

/**
 * Builds model-safe generation parameters according to each model's declared capability matrix.
 * Critically prevents sending `temperature`, `topP`, `topK`, `candidateCount`, or `thinkingBudget`
 * to Gemini 4 models (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-argon`, `gemini-4-carbon`),
 * which reject those parameters with HTTP 400.
 */
export function buildGenerationParamsForModel(
  modelCfg: AIModelConfig | undefined,
  config: AIConfigurationDoc,
  overrides?: {
    temperature?: number | null;
    maxOutputTokens?: number | null;
    thinkingLevel?: ThinkingLevelOption | null;
  }
): {
  maxOutputTokens: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  thinkingConfig?: { thinkingLevel: ThinkingLevelOption };
} {
  const isGemini4 =
    modelCfg?.modelId.startsWith('gemini-4-') ||
    modelCfg?.supportsTemperature === false;

  const cap = modelCfg?.maxOutputTokensCap || 32_768;
  const requestedTokens = Number(overrides?.maxOutputTokens ?? config.parameters.maxOutputTokens ?? 4096);
  const maxOutputTokens = Math.min(cap, Math.max(128, requestedTokens));

  const result: {
    maxOutputTokens: number;
    temperature?: number;
    topP?: number;
    topK?: number;
    thinkingConfig?: { thinkingLevel: ThinkingLevelOption };
  } = { maxOutputTokens };

  if (!isGemini4 && modelCfg?.supportsTemperature) {
    result.temperature = Number(overrides?.temperature ?? config.parameters.temperature ?? 0.3);
  }
  if (!isGemini4 && modelCfg?.supportsTopP) {
    result.topP = Number(config.parameters.topP ?? 0.9);
  }
  if (!isGemini4 && modelCfg?.supportsTopK) {
    result.topK = Number(config.parameters.topK ?? 40);
  }

  if (modelCfg?.supportsThinkingLevel) {
    const allowed = modelCfg.allowedThinkingLevels || ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'];
    const preferred = overrides?.thinkingLevel || config.parameters.thinkingLevel || 'LOW';
    const chosen = allowed.includes(preferred) ? preferred : allowed[0];
    result.thinkingConfig = { thinkingLevel: chosen };
  }

  return result;
}

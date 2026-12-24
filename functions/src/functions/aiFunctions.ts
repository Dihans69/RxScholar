import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { requireAdmin } from '../authGuards';
import { writeAuditLog } from '../auditLogger';
import {
  getAIConfiguration,
  updateAIConfiguration,
} from '../ai/aiConfiguration';
import {
  listAIModels,
  setDefaultAndFallbackModel,
  upsertAIModel,
} from '../ai/aiModelManager';
import {
  createPromptTemplate,
  deletePromptTemplate,
  getPromptVersions,
  listPromptTemplates,
  renderPromptTemplate,
  rollbackPromptVersion,
  updatePromptTemplate,
} from '../ai/aiPromptManager';
import {
  deleteOutputTemplate,
  listOutputTemplates,
  upsertOutputTemplate,
} from '../ai/outputTemplateManager';
import { getAIUsageSummary } from '../ai/aiCostTracker';
import { generateWithConfiguredGemini } from '../ai/geminiClient';
import {
  AIConfigurationDoc,
  AIFeatureKey,
  AIModelConfig,
  AIPromptTemplateDoc,
  OutputTemplateDoc,
} from '../types';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

export const getAIConfigurationFn = onCall(async (request) => {
  await requireAdmin(request);
  const config = await getAIConfiguration();
  return { success: true, config };
});

export const updateAIConfigurationFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIConfigurations');
  const updates = (request.data || {}) as Partial<AIConfigurationDoc>;
  const config = await updateAIConfiguration(updates, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_CONFIGURATION_UPDATED',
    targetCollection: 'aiConfigurations',
    targetId: 'global',
    details: { version: config.version, activeModel: config.activeModel, aiEnabled: config.aiEnabled },
    result: 'SUCCESS',
  });

  return { success: true, config };
});

export const listAIModelsFn = onCall(async (request) => {
  await requireAdmin(request);
  const data = await listAIModels();
  return { success: true, ...data };
});

export const upsertAIModelFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIModels');
  const modelInput = (request.data || {}) as Partial<AIModelConfig> & { modelId: string };
  const config = await upsertAIModel(modelInput, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_MODEL_UPSERTED',
    targetCollection: 'aiConfigurations',
    targetId: modelInput.modelId,
    details: { activeModel: config.activeModel, fallbackModel: config.fallbackModel },
    result: 'SUCCESS',
  });

  return { success: true, config };
});

export const setDefaultAndFallbackModelFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIModels');
  const data = (request.data || {}) as {
    activeModel: string;
    fallbackModel: string;
    fallbackChain?: string[];
    featureModels?: Partial<Record<AIFeatureKey, string>>;
  };
  const config = await setDefaultAndFallbackModel(
    data.activeModel,
    data.fallbackModel,
    data.fallbackChain,
    data.featureModels,
    actor.uid
  );

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_MODEL_ROUTING_UPDATED',
    targetCollection: 'aiConfigurations',
    targetId: 'global',
    details: { activeModel: data.activeModel, fallbackModel: data.fallbackModel },
    result: 'SUCCESS',
  });

  return { success: true, config };
});

export const listPromptTemplatesFn = onCall(async (request) => {
  await requireAdmin(request, 'manageAIPrompts');
  const featureKey = typeof request.data?.featureKey === 'string' ? request.data.featureKey : undefined;
  const items = await listPromptTemplates(featureKey);
  return { success: true, items };
});

export const createPromptTemplateFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIPrompts');
  const data = (request.data || {}) as Parameters<typeof createPromptTemplate>[0];
  const prompt = await createPromptTemplate(data, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_PROMPT_CREATED',
    targetCollection: 'aiPromptTemplates',
    targetId: prompt.promptId,
    details: { featureKey: prompt.featureKey, name: prompt.name },
    result: 'SUCCESS',
  });

  return { success: true, prompt };
});

export const updatePromptTemplateFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIPrompts');
  const data = (request.data || {}) as {
    promptId: string;
    updates: Partial<AIPromptTemplateDoc> & { changeNote?: string };
  };
  if (!data.promptId) throw new HttpsError('invalid-argument', 'promptId is required.');
  const prompt = await updatePromptTemplate(data.promptId, data.updates || {}, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_PROMPT_UPDATED',
    targetCollection: 'aiPromptTemplates',
    targetId: prompt.promptId,
    details: { version: prompt.currentVersion, name: prompt.name },
    result: 'SUCCESS',
  });

  return { success: true, prompt };
});

export const getPromptVersionsFn = onCall(async (request) => {
  await requireAdmin(request, 'manageAIPrompts');
  const promptId = String(request.data?.promptId || '').trim();
  if (!promptId) throw new HttpsError('invalid-argument', 'promptId is required.');
  const versions = await getPromptVersions(promptId);
  return { success: true, versions };
});

export const rollbackPromptVersionFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIPrompts');
  const promptId = String(request.data?.promptId || '').trim();
  const versionNumber = Number(request.data?.versionNumber || 0);
  if (!promptId || versionNumber < 1) {
    throw new HttpsError('invalid-argument', 'Valid promptId and versionNumber are required.');
  }
  const prompt = await rollbackPromptVersion(promptId, versionNumber, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_PROMPT_ROLLED_BACK',
    targetCollection: 'aiPromptTemplates',
    targetId: promptId,
    details: { restoredVersion: versionNumber, newVersion: prompt.currentVersion },
    result: 'SUCCESS',
  });

  return { success: true, prompt };
});

export const deletePromptTemplateFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIPrompts');
  const promptId = String(request.data?.promptId || '').trim();
  if (!promptId) throw new HttpsError('invalid-argument', 'promptId is required.');
  await deletePromptTemplate(promptId);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_PROMPT_DELETED',
    targetCollection: 'aiPromptTemplates',
    targetId: promptId,
    details: {},
    result: 'SUCCESS',
  });

  return { success: true, promptId };
});

export const testPromptTemplateFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 120 },
  async (request) => {
    const actor = await requireAdmin(request, 'manageAIPrompts');
    const data = (request.data || {}) as {
      featureKey?: AIFeatureKey;
      systemInstruction: string;
      userPromptTemplate: string;
      variables?: Record<string, string>;
      modelOverride?: string;
      expectJson?: boolean;
    };

    const renderedSystem = renderPromptTemplate(data.systemInstruction || '', data.variables || {});
    const renderedUser = renderPromptTemplate(data.userPromptTemplate || '', data.variables || {});

    const result = await generateWithConfiguredGemini({
      featureKey: data.featureKey || 'paper_summarization',
      systemInstruction: renderedSystem,
      prompt: renderedUser,
      modelOverride: data.modelOverride || null,
      responseMimeType: data.expectJson ? 'application/json' : 'text/plain',
    });

    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'AI_PROMPT_TESTED',
      targetCollection: 'aiPromptTemplates',
      targetId: data.featureKey || 'sandbox',
      details: { executedModel: result.executedModel, fallbackUsed: result.fallbackUsed },
      result: 'SUCCESS',
    });

    return {
      success: true,
      output: result.text,
      executedModel: result.executedModel,
      requestedModel: result.requestedModel,
      fallbackUsed: result.fallbackUsed,
      tokenUsage: {
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        totalTokens: result.totalTokens,
        estimatedCostUsd: result.estimatedCostUsd,
      },
      latencyMs: result.latencyMs,
    };
  }
);

export const listOutputTemplatesFn = onCall(async (request) => {
  await requireAdmin(request);
  const featureKey = typeof request.data?.featureKey === 'string' ? request.data.featureKey : undefined;
  const items = await listOutputTemplates(featureKey);
  return { success: true, items };
});

export const upsertOutputTemplateFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIPrompts');
  const data = (request.data || {}) as Partial<OutputTemplateDoc> & {
    name: string;
    featureKey: AIFeatureKey | string;
  };
  const template = await upsertOutputTemplate(data, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_OUTPUT_TEMPLATE_SAVED',
    targetCollection: 'outputTemplates',
    targetId: template.templateId,
    details: { featureKey: template.featureKey, name: template.name },
    result: 'SUCCESS',
  });

  return { success: true, template };
});

export const deleteOutputTemplateFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIPrompts');
  const templateId = String(request.data?.templateId || '').trim();
  if (!templateId) throw new HttpsError('invalid-argument', 'templateId is required.');
  await deleteOutputTemplate(templateId);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_OUTPUT_TEMPLATE_DELETED',
    targetCollection: 'outputTemplates',
    targetId: templateId,
    details: {},
    result: 'SUCCESS',
  });

  return { success: true, templateId };
});

export const getAIUsageSummaryFn = onCall(async (request) => {
  await requireAdmin(request, 'manageAIUsage');
  const limitCount = Number(request.data?.limitCount ?? 150);
  const summary = await getAIUsageSummary(limitCount);
  const config = await getAIConfiguration();
  return { success: true, summary, quotas: config.quotas };
});

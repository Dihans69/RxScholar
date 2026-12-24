import { HttpsError } from 'firebase-functions/v2/https';
import {
  AIConfigurationDoc,
  AIFeatureKey,
  ThinkingLevelOption,
} from '../types';
import { getAIConfiguration } from './aiConfiguration';
import { checkQuotaAllowance, recordAIUsage } from './aiCostTracker';
import { generateWithConfiguredGemini, GeminiGenerateInput } from './geminiClient';
import { renderPromptTemplate, resolvePromptForFeature } from './aiPromptManager';
import { resolveOutputTemplateForFeature } from './outputTemplateManager';
import { extractAndParseJson } from './aiValidationService';
import { SourcePaperInput, verifyAndSanitizeCitations } from './aiCitationService';

export interface RunAIPipelineInput {
  featureKey: AIFeatureKey;
  actorUid: string;
  actorEmail?: string;
  variables: Record<string, string | number | undefined | null>;
  sourcePapers?: SourcePaperInput[];
  promptId?: string | null;
  outputTemplateId?: string | null;
  modelOverride?: string | null;
  writingStyle?: string;
  language?: string;
  thinkingLevelOverride?: ThinkingLevelOption | null;
  expectJson?: boolean;
  contentIdForLog?: string | null;
  clientFactory?: GeminiGenerateInput['clientFactory'];
  configOverride?: AIConfigurationDoc;
}

export async function runAIGenerationPipeline<T = Record<string, unknown>>(
  input: RunAIPipelineInput
): Promise<{
  parsed: T;
  rawText: string;
  requestedModel: string;
  executedModel: string;
  fallbackUsed: boolean;
  promptId: string;
  promptVersion: number;
  outputTemplateId: string | null;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  verifiedCitations: ReturnType<typeof verifyAndSanitizeCitations>['verifiedCitations'];
  sourceBasis: ReturnType<typeof verifyAndSanitizeCitations>['sourceBasis'];
  citationWarnings: string[];
}> {
  const config = input.configOverride || (await getAIConfiguration());

  if (!config.aiEnabled) {
    throw new HttpsError('failed-precondition', 'AI generation is currently disabled in Admin AI Control Center.');
  }
  if (config.enabledFeatures?.[input.featureKey] === false) {
    throw new HttpsError('failed-precondition', `AI feature '${input.featureKey}' is disabled by administrator.`);
  }

  const quota = await checkQuotaAllowance(input.actorUid, config);
  if (!quota.allowed) {
    await recordAIUsage({
      featureKey: input.featureKey,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      requestedModel: config.activeModel,
      executedModel: config.activeModel,
      fallbackUsed: false,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: 0,
      success: false,
      errorCode: 'QUOTA_EXCEEDED',
      errorMessage: quota.reason || 'Quota exceeded',
      paperIds: input.sourcePapers?.map((p) => p.paperId || p.id || p.pmid || '').filter(Boolean),
      contentId: input.contentIdForLog || null,
    });
    throw new HttpsError('resource-exhausted', quota.reason || 'AI usage budget or quota exceeded.');
  }

  const promptTpl = await resolvePromptForFeature(input.featureKey, input.promptId);
  const outTpl = await resolveOutputTemplateForFeature(input.featureKey, input.outputTemplateId);

  const templateInstructions = outTpl
    ? `Required Output Template (${outTpl.name}):\nSections: ${outTpl.sections
        .map((s) => `${s.label} (${s.key}${s.required ? ', required' : ''})`)
        .join('; ')}.\nFormatting: ${outTpl.formattingInstructions}`
    : '';

  const writingStyle = input.writingStyle || config.contentDefaults.defaultWritingStyle || 'academic';
  const language = input.language || config.contentDefaults.defaultLanguage || 'English';

  const mergedVars: Record<string, string | number | undefined | null> = {
    writingStyle,
    language,
    citationStyle: config.contentDefaults.defaultCitationStyle || 'Vancouver',
    templateInstructions,
    ...input.variables,
  };

  const systemInstruction = renderPromptTemplate(promptTpl.systemInstruction, mergedVars);
  const renderedPrompt = renderPromptTemplate(promptTpl.userPromptTemplate, mergedVars);
  const expectJson = input.expectJson !== false && promptTpl.outputFormat !== 'plain_text';

  try {
    const res = await generateWithConfiguredGemini(
      {
        featureKey: input.featureKey,
        systemInstruction,
        prompt: renderedPrompt,
        modelOverride: input.modelOverride || promptTpl.modelOverride || null,
        temperatureOverride: promptTpl.temperatureOverride,
        maxTokensOverride: promptTpl.maxTokensOverride,
        thinkingLevelOverride: input.thinkingLevelOverride,
        responseMimeType: expectJson ? 'application/json' : 'text/plain',
        clientFactory: input.clientFactory,
      },
      config
    );

    const parsed = (expectJson ? extractAndParseJson<T>(res.text) : ({ text: res.text } as unknown as T));

    const rawCitations =
      parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>).citations : undefined;
    const grounding = verifyAndSanitizeCitations(rawCitations, input.sourcePapers || []);

    await recordAIUsage({
      featureKey: input.featureKey,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      requestedModel: res.requestedModel,
      executedModel: res.executedModel,
      fallbackUsed: res.fallbackUsed,
      promptId: promptTpl.promptId,
      promptVersion: promptTpl.currentVersion,
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      totalTokens: res.totalTokens,
      estimatedCostUsd: res.estimatedCostUsd,
      latencyMs: res.latencyMs,
      success: true,
      paperIds: input.sourcePapers?.map((p) => p.paperId || p.id || p.pmid || '').filter(Boolean),
      contentId: input.contentIdForLog || null,
    });

    return {
      parsed,
      rawText: res.text,
      requestedModel: res.requestedModel,
      executedModel: res.executedModel,
      fallbackUsed: res.fallbackUsed,
      promptId: promptTpl.promptId,
      promptVersion: promptTpl.currentVersion,
      outputTemplateId: outTpl?.templateId || null,
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      totalTokens: res.totalTokens,
      estimatedCostUsd: res.estimatedCostUsd,
      latencyMs: res.latencyMs,
      verifiedCitations: grounding.verifiedCitations,
      sourceBasis: grounding.sourceBasis,
      citationWarnings: grounding.warnings,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await recordAIUsage({
      featureKey: input.featureKey,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      requestedModel: input.modelOverride || config.activeModel,
      executedModel: input.modelOverride || config.activeModel,
      fallbackUsed: false,
      promptId: promptTpl.promptId,
      promptVersion: promptTpl.currentVersion,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: 0,
      success: false,
      errorCode: 'GENERATION_FAILED',
      errorMessage: msg.slice(0, 400),
      paperIds: input.sourcePapers?.map((p) => p.paperId || p.id || p.pmid || '').filter(Boolean),
      contentId: input.contentIdForLog || null,
    });
    throw new HttpsError('internal', msg);
  }
}

import { AIGeneratedContentDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { normalizeDiagramSpecs } from '../ai/aiValidationService';
import { loadResearchPaperForAI } from '../research/evidenceExtractor';
import { saveGeneratedContentDraft } from './contentDraftService';

export async function generateTopicOrDrugExplanation(input: {
  topic: string;
  isDrugMonograph?: boolean;
  category?: string;
  educationLevel?: string;
  writingStyle?: string;
  language?: string;
  paperIds?: string[];
  inlinePapers?: SourcePaperInput[];
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<AIGeneratedContentDoc> {
  const config = await getAIConfiguration();
  const category = input.category || config.contentDefaults.researchCategories[0] || 'Pharmacology';
  const educationLevel = input.educationLevel || config.contentDefaults.educationLevels[1] || 'B.Pharm';
  const writingStyle = input.writingStyle || 'beginner-friendly';
  const language = input.language || config.contentDefaults.defaultLanguage || 'English';

  const papers: SourcePaperInput[] = [];
  for (const pid of input.paperIds || []) {
    try {
      papers.push(await loadResearchPaperForAI(pid));
    } catch {
      // ignore
    }
  }
  if (Array.isArray(input.inlinePapers)) papers.push(...input.inlinePapers);

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'topic_explanation',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: papers,
    writingStyle,
    language,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topic,
      category,
      educationLevel,
      papersContext:
        papers.length > 0
          ? papers.map((p) => `${p.title} (PMID: ${p.pmid || 'N/A'}) — ${p.abstract || ''}`).join('\n\n')
          : 'Standard clinical pharmacology & pharmacy textbook reference.',
    },
  });

  const p = res.parsed || {};
  const title = String(p.title || `${input.topic} (${educationLevel} Guide)`);

  return saveGeneratedContentDraft({
    contentType: input.isDrugMonograph ? 'drug_explanation' : 'topic_explanation',
    featureKey: 'topic_explanation',
    title,
    category,
    educationLevel,
    difficulty: 'Intermediate',
    writingStyle,
    language,
    summary: String(p.plainLanguageAnalogy || p.coreScientificMechanism || ''),
    structuredBody: p,
    markdownBody: `# ${title}\n\n## Core Analogy\n${String(p.plainLanguageAnalogy || '')}\n\n## Scientific Mechanism\n${String(p.coreScientificMechanism || '')}`,
    diagramSpecs: normalizeDiagramSpecs(p.diagramSpec ? [p.diagramSpec] : p.diagramSpecs),
    sourcePaperIds: papers.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
    citations: res.verifiedCitations,
    sourceBasis: res.sourceBasis,
    verificationNotes: res.citationWarnings.join(' '),
    modelUsed: res.executedModel,
    requestedModel: res.requestedModel,
    fallbackUsed: res.fallbackUsed,
    promptId: res.promptId,
    promptVersion: res.promptVersion,
    outputTemplateId: res.outputTemplateId,
    tokenUsage: {
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      totalTokens: res.totalTokens,
      estimatedCostUsd: res.estimatedCostUsd,
    },
    actorUid: input.actorUid,
    configOverride: config,
  });
}

import { AIGeneratedContentDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { normalizeDiagramSpecs } from '../ai/aiValidationService';
import { loadResearchPaperForAI } from '../research/evidenceExtractor';
import { saveGeneratedContentDraft } from './contentDraftService';

export async function generatePharmacyTutorial(input: {
  topic: string;
  category?: string;
  educationLevel?: string;
  difficulty?: string;
  language?: string;
  paperIds?: string[];
  inlinePapers?: SourcePaperInput[];
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<AIGeneratedContentDoc> {
  const config = await getAIConfiguration();
  const category = input.category || 'Pharmaceutical Analysis';
  const educationLevel = input.educationLevel || config.contentDefaults.educationLevels[1] || 'B.Pharm';
  const difficulty = input.difficulty || config.contentDefaults.difficultyLevels[1] || 'Intermediate';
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
    featureKey: 'tutorial_generation',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: papers,
    language,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topic,
      category,
      educationLevel,
      difficulty,
      papersContext:
        papers.length > 0
          ? papers.map((p) => `${p.title} (PMID: ${p.pmid || 'N/A'}) — ${p.abstract || ''}`).join('\n\n')
          : 'Standard pharmacopoeial (USP/IP/BP) and GLP educational methodology.',
    },
  });

  const p = res.parsed || {};
  const title = String(p.title || `Step-by-Step Protocol: ${input.topic}`);
  const steps = Array.isArray(p.stepByStepProcedure)
    ? (p.stepByStepProcedure as Array<Record<string, unknown>>)
    : [];
  const mdSteps = steps
    .map((s, idx) => `### Step ${s.stepNumber ?? idx + 1}: ${s.title || ''}\n${s.instruction || ''}\n*Critical Parameter:* ${s.criticalParameter || 'Standard'}`)
    .join('\n\n');

  return saveGeneratedContentDraft({
    contentType: 'tutorial',
    featureKey: 'tutorial_generation',
    title,
    category,
    educationLevel,
    difficulty,
    writingStyle: 'detailed',
    language,
    summary: String(p.summary || ''),
    structuredBody: p,
    markdownBody: `# ${title}\n\n${String(p.summary || '')}\n\n${mdSteps}`,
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

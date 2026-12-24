import { AIGeneratedContentDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { normalizeDiagramSpecs } from '../ai/aiValidationService';
import { loadResearchPaperForAI } from '../research/evidenceExtractor';
import { saveGeneratedContentDraft } from './contentDraftService';

export async function generatePharmacyNotes(input: {
  topic: string;
  category?: string;
  educationLevel?: string;
  difficulty?: string;
  writingStyle?: string;
  language?: string;
  paperIds?: string[];
  inlinePapers?: SourcePaperInput[];
  promptId?: string;
  outputTemplateId?: string;
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<AIGeneratedContentDoc> {
  const config = await getAIConfiguration();
  const category = input.category || config.contentDefaults.researchCategories[0] || 'Pharmacology';
  const educationLevel = input.educationLevel || config.contentDefaults.educationLevels[1] || 'B.Pharm';
  const difficulty = input.difficulty || config.contentDefaults.difficultyLevels[1] || 'Intermediate';
  const writingStyle = input.writingStyle || config.contentDefaults.defaultWritingStyle || 'academic';
  const language = input.language || config.contentDefaults.defaultLanguage || 'English';

  const papers: SourcePaperInput[] = [];
  for (const pid of input.paperIds || []) {
    try {
      papers.push(await loadResearchPaperForAI(pid));
    } catch {
      // ignore unresolved id
    }
  }
  if (Array.isArray(input.inlinePapers)) {
    papers.push(...input.inlinePapers);
  }

  const papersContext =
    papers.length > 0
      ? papers
          .slice(0, 6)
          .map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'})\n${p.abstract || ''}`)
          .join('\n\n')
      : 'No external paper attached; use authoritative peer-reviewed pharmacology & pharmacopoeial syllabus standards.';

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'pharmacy_notes',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: papers,
    writingStyle,
    language,
    promptId: input.promptId,
    outputTemplateId: input.outputTemplateId,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topic,
      category,
      educationLevel,
      difficulty,
      papersContext,
    },
  });

  const p = res.parsed || {};
  const title = String(p.title || `${input.topic} — ${educationLevel} Study Notes`);
  const sections = Array.isArray(p.sections) ? (p.sections as Array<{ heading?: string; content?: string }>) : [];
  const markdownParts = [
    `# ${title}`,
    String(p.summary || ''),
    p.mechanismOfAction ? `## Mechanism of Action\n${String(p.mechanismOfAction)}` : '',
    p.pharmacokineticsAndDynamics ? `## Pharmacokinetics & Pharmacodynamics\n${String(p.pharmacokineticsAndDynamics)}` : '',
    ...sections.map((s) => `## ${s.heading || 'Section'}\n${s.content || ''}`),
  ].filter(Boolean);

  return saveGeneratedContentDraft({
    contentType: 'pharmacy_note',
    featureKey: 'pharmacy_notes',
    title,
    category,
    educationLevel,
    difficulty,
    writingStyle,
    language,
    summary: String(p.summary || ''),
    structuredBody: p,
    markdownBody: markdownParts.join('\n\n'),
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

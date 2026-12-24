import { HttpsError } from 'firebase-functions/v2/https';
import { AIGeneratedContentDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { validateMcqSet } from '../ai/aiValidationService';
import { loadResearchPaperForAI } from '../research/evidenceExtractor';
import { saveGeneratedContentDraft } from './contentDraftService';

export async function generatePharmacyMcqs(input: {
  topic: string;
  category?: string;
  educationLevel?: string;
  difficulty?: string;
  questionCount?: number;
  language?: string;
  paperIds?: string[];
  inlinePapers?: SourcePaperInput[];
  promptId?: string;
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<AIGeneratedContentDoc & { validationReport: { validCount: number; rejectedReasons: string[] } }> {
  const config = await getAIConfiguration();
  const category = input.category || config.contentDefaults.researchCategories[0] || 'Pharmacology';
  const educationLevel = input.educationLevel || config.contentDefaults.educationLevels[1] || 'B.Pharm';
  const difficulty = input.difficulty || config.contentDefaults.difficultyLevels[1] || 'Intermediate';
  const language = input.language || config.contentDefaults.defaultLanguage || 'English';
  const questionCount = Math.max(1, Math.min(20, Number(input.questionCount ?? 5)));

  const papers: SourcePaperInput[] = [];
  for (const pid of input.paperIds || []) {
    try {
      papers.push(await loadResearchPaperForAI(pid));
    } catch {
      // ignore missing
    }
  }
  if (Array.isArray(input.inlinePapers)) {
    papers.push(...input.inlinePapers);
  }

  const papersContext =
    papers.length > 0
      ? papers
          .slice(0, 5)
          .map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'}) — ${p.abstract || ''}`)
          .join('\n\n')
      : 'No external paper attached; use verified pharmacology and pharmacotherapy curriculum principles.';

  const res = await runAIGenerationPipeline<{ title?: string; mcqs?: unknown }>({
    featureKey: 'mcq_generation',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: papers,
    language,
    promptId: input.promptId,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topic,
      category,
      educationLevel,
      difficulty,
      questionCount,
      papersContext,
    },
  });

  const validation = validateMcqSet(res.parsed?.mcqs);
  if (validation.validMcqs.length === 0) {
    throw new HttpsError(
      'internal',
      `Generated MCQs failed structural validation: ${validation.rejectedReasons.join(' | ')}`
    );
  }

  const title = String(res.parsed?.title || `${input.topic} — Verified MCQ Set (${validation.validMcqs.length} Qs)`);
  const markdownBody = validation.validMcqs
    .map(
      (q, i) =>
        `### Q${i + 1}. ${q.question}\n${q.options.map((o) => `- **${o.id}.** ${o.text}`).join('\n')}\n\n**Answer:** ${q.correctOptionId}\n**Explanation:** ${q.explanation}`
    )
    .join('\n\n---\n\n');

  const saved = await saveGeneratedContentDraft({
    contentType: 'mcq_set',
    featureKey: 'mcq_generation',
    title,
    category,
    educationLevel,
    difficulty,
    writingStyle: 'exam-oriented',
    language,
    summary: `${validation.validMcqs.length} verified 4-option MCQs on ${input.topic} (${educationLevel}).`,
    structuredBody: {
      title,
      mcqs: validation.validMcqs,
      rejectedReasons: validation.rejectedReasons,
    },
    markdownBody,
    diagramSpecs: [],
    sourcePaperIds: papers.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
    citations: res.verifiedCitations,
    sourceBasis: res.sourceBasis,
    verificationNotes: [res.citationWarnings.join(' '), ...validation.rejectedReasons].filter(Boolean).join(' | '),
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

  return {
    ...saved,
    validationReport: {
      validCount: validation.validMcqs.length,
      rejectedReasons: validation.rejectedReasons,
    },
  };
}

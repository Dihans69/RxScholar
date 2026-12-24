import { adminDb } from '../firebaseAdmin';
import { AIGeneratedContentDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { normalizeDiagramSpecs } from '../ai/aiValidationService';
import { loadResearchPaperForAI } from './evidenceExtractor';

export async function generateLiteratureReview(input: {
  topic: string;
  paperIds: string[];
  inlinePapers?: SourcePaperInput[];
  actorUid: string;
  actorEmail?: string;
  writingStyle?: string;
  language?: string;
  category?: string;
  educationLevel?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<AIGeneratedContentDoc> {
  const config = await getAIConfiguration();
  const minPapers = Math.max(1, config.contentDefaults.minPapersForLiteratureReview || 2);

  const papers: SourcePaperInput[] = [];
  for (const pid of input.paperIds || []) {
    try {
      papers.push(await loadResearchPaperForAI(pid));
    } catch {
      // Skip unresolved ID if inline fallback exists
    }
  }
  if (Array.isArray(input.inlinePapers)) {
    for (const ip of input.inlinePapers) {
      if (ip?.title && !papers.some((p) => (p.pmid && p.pmid === ip.pmid) || p.title === ip.title)) {
        papers.push(ip);
      }
    }
  }

  if (papers.length < minPapers) {
    throw new Error(
      `Literature Review requires at least ${minPapers} verified source papers (supplied: ${papers.length}).`
    );
  }

  const boundedPapers = papers.slice(0, config.contentDefaults.maxPapersPerBatch || 10);
  const papersContext = boundedPapers
    .map(
      (p, i) =>
        `[${i + 1}] Title: ${p.title}\nPMID: ${p.pmid || 'N/A'} | DOI: ${p.doi || 'N/A'} | Journal: ${p.journal || 'N/A'} (${p.publicationYear || ''})\nAbstract: ${p.abstract || 'Unavailable'}`
    )
    .join('\n\n---\n\n');

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'literature_review',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: boundedPapers,
    writingStyle: input.writingStyle,
    language: input.language,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topic,
      papersContext,
    },
  });

  const p = res.parsed || {};
  const contentId = `aic_lit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const title = String(p.title || `Literature Review: ${input.topic}`);

  const doc: AIGeneratedContentDoc = {
    id: contentId,
    contentId,
    contentType: 'literature_review',
    featureKey: 'literature_review',
    title,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 100),
    category: input.category || config.contentDefaults.researchCategories[0] || 'Pharmacology',
    educationLevel: input.educationLevel || 'M.Pharm',
    difficulty: 'Advanced',
    writingStyle: input.writingStyle || config.contentDefaults.defaultWritingStyle,
    language: input.language || config.contentDefaults.defaultLanguage,
    summary: String(p.executiveSummary || p.researchLandscapeOverview || ''),
    structuredBody: p,
    markdownBody: `# ${title}\n\n${String(p.executiveSummary || '')}\n\n## Research Landscape\n${String(p.researchLandscapeOverview || '')}`,
    diagramSpecs: normalizeDiagramSpecs(p.diagramSpec ? [p.diagramSpec] : p.diagramSpecs),
    sourcePaperIds: boundedPapers.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
    citations: res.verifiedCitations,
    sourceBasis: res.sourceBasis,
    verificationNotes: res.citationWarnings.join(' '),
    publicationStatus: config.policies.requireManualReviewBeforePublish ? 'draft' : 'pending_review',
    version: 1,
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
    createdBy: input.actorUid,
    updatedBy: input.actorUid,
    createdAt: now,
    updatedAt: now,
  };

  await adminDb.collection('aiGeneratedContent').doc(contentId).set(doc);
  return doc;
}

import { AIGeneratedContentDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { loadResearchPaperForAI } from '../research/evidenceExtractor';
import { saveGeneratedContentDraft } from './contentDraftService';

export async function generateResearchArticle(input: {
  topic: string;
  category?: string;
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
  const writingStyle = input.writingStyle || config.contentDefaults.defaultWritingStyle || 'academic';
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
    featureKey: 'article_generation',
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
      papersContext:
        papers.length > 0
          ? papers.map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'}) — ${p.abstract || ''}`).join('\n\n')
          : 'No external paper attached; summarize current scientific consensus honestly without fabricating trial data.',
    },
  });

  const p = res.parsed || {};
  const title = String(p.title || `Research Digest: ${input.topic}`);
  const sections = Array.isArray(p.sections) ? (p.sections as Array<{ heading?: string; body?: string }>) : [];
  const markdownBody = `# ${title}\n\n${String(p.summary || '')}\n\n${sections
    .map((s) => `## ${s.heading || ''}\n${s.body || ''}`)
    .join('\n\n')}`;

  return saveGeneratedContentDraft({
    contentType: 'research_article',
    featureKey: 'article_generation',
    title,
    category,
    educationLevel: 'M.Pharm',
    difficulty: 'Intermediate',
    writingStyle,
    language,
    summary: String(p.summary || ''),
    structuredBody: p,
    markdownBody,
    diagramSpecs: [],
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

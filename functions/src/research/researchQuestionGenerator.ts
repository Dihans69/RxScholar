import { SourcePaperInput } from '../ai/aiCitationService';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { loadResearchPaperForAI } from './evidenceExtractor';

export async function generateResearchQuestions(input: {
  topic: string;
  paperIds?: string[];
  inlinePapers?: SourcePaperInput[];
  educationLevel?: string;
  language?: string;
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}) {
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
          .slice(0, 8)
          .map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'}) — ${p.abstract || ''}`)
          .join('\n\n')
      : 'No specific paper IDs attached; focus on current pharmaceutical domain literature.';

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'research_question_generation',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: papers,
    language: input.language,
    clientFactory: input.clientFactory,
    variables: {
      topic: input.topic,
      educationLevel: input.educationLevel || 'M.Pharm / PhD',
      papersContext,
    },
  });

  return {
    ...(res.parsed || {}),
    citations: res.verifiedCitations,
    sourceBasis: res.sourceBasis,
    modelUsed: res.executedModel,
  };
}

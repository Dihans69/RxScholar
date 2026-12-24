import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { loadResearchPaperForAI } from './evidenceExtractor';

export async function compareResearchPapers(input: {
  paperIds: string[];
  inlinePapers?: SourcePaperInput[];
  focusCriteria?: string;
  language?: string;
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}) {
  const config = await getAIConfiguration();
  const papers: SourcePaperInput[] = [];
  for (const pid of input.paperIds || []) {
    try {
      papers.push(await loadResearchPaperForAI(pid));
    } catch {
      // ignore
    }
  }
  if (Array.isArray(input.inlinePapers)) {
    papers.push(...input.inlinePapers);
  }
  if (papers.length < 2) {
    throw new Error('At least 2 research papers are required for multi-paper comparison.');
  }

  const maxPapers = Math.max(2, config.contentDefaults.maxPapersForComparison || 5);
  const bounded = papers.slice(0, maxPapers);

  const papersContext = bounded
    .map(
      (p, i) =>
        `Paper ${i + 1}: ${p.title}\nPMID: ${p.pmid || 'N/A'} | DOI: ${p.doi || 'N/A'} | Journal: ${p.journal || 'N/A'} (${p.publicationYear || ''})\nAbstract: ${p.abstract || 'Unavailable'}`
    )
    .join('\n\n---\n\n');

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'paper_comparison',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: bounded,
    language: input.language,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      papersContext,
      focusCriteria:
        input.focusCriteria || 'Study Design, Drug/Formulation, Analytical Method, Sample Size, Primary Outcomes, Limitations',
    },
  });

  return {
    ...(res.parsed || {}),
    citations: res.verifiedCitations,
    sourceBasis: res.sourceBasis,
    modelUsed: res.executedModel,
    comparedCount: bounded.length,
  };
}

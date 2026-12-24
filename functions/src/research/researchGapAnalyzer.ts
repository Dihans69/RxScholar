import { adminDb } from '../firebaseAdmin';
import { ResearchGapReportDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { loadResearchPaperForAI } from './evidenceExtractor';

export async function analyzeResearchGaps(input: {
  topicOrCategory: string;
  paperIds: string[];
  inlinePapers?: SourcePaperInput[];
  actorUid: string;
  actorEmail?: string;
  language?: string;
  writingStyle?: string;
  isPublic?: boolean;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<ResearchGapReportDoc> {
  const config = await getAIConfiguration();
  const papers: SourcePaperInput[] = [];
  for (const pid of input.paperIds || []) {
    try {
      papers.push(await loadResearchPaperForAI(pid));
    } catch {
      // Ignore missing ID if inline papers cover it
    }
  }
  if (Array.isArray(input.inlinePapers)) {
    papers.push(...input.inlinePapers);
  }
  if (papers.length === 0) {
    throw new Error('At least one peer-reviewed paper is required for gap analysis.');
  }

  const bounded = papers.slice(0, config.contentDefaults.maxPapersPerBatch || 10);
  const papersContext = bounded
    .map(
      (p, i) =>
        `[${i + 1}] Title: ${p.title}\nPMID: ${p.pmid || 'N/A'} | DOI: ${p.doi || 'N/A'}\nAbstract: ${p.abstract || 'Unavailable'}`
    )
    .join('\n\n---\n\n');

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'gap_analysis',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: bounded,
    language: input.language,
    writingStyle: input.writingStyle,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topicOrCategory,
      papersContext,
    },
  });

  const p = res.parsed || {};
  const reportId = `gap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const report: ResearchGapReportDoc = {
    id: reportId,
    reportId,
    topicOrCategory: String(p.topicOrCategory || input.topicOrCategory),
    paperIds: bounded.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
    underExploredAreas: Array.isArray(p.underExploredAreas) ? p.underExploredAreas.map(String) : [],
    conflictingFindings: Array.isArray(p.conflictingFindings)
      ? (p.conflictingFindings as ResearchGapReportDoc['conflictingFindings'])
      : [],
    methodologicalWeaknesses: Array.isArray(p.methodologicalWeaknesses)
      ? p.methodologicalWeaknesses.map(String)
      : [],
    sampleSizeAndPopulationLimitations: Array.isArray(p.sampleSizeAndPopulationLimitations)
      ? p.sampleSizeAndPopulationLimitations.map(String)
      : [],
    formulationAndDeliveryGaps: Array.isArray(p.formulationAndDeliveryGaps)
      ? p.formulationAndDeliveryGaps.map(String)
      : [],
    clinicalTranslationBarriers: Array.isArray(p.clinicalTranslationBarriers)
      ? p.clinicalTranslationBarriers.map(String)
      : [],
    highPriorityResearchOpportunities: Array.isArray(p.highPriorityResearchOpportunities)
      ? (p.highPriorityResearchOpportunities as ResearchGapReportDoc['highPriorityResearchOpportunities'])
      : [],
    proposedHypotheses: Array.isArray(p.proposedHypotheses) ? p.proposedHypotheses.map(String) : [],
    suggestedResearchQuestions: Array.isArray(p.suggestedResearchQuestions)
      ? p.suggestedResearchQuestions.map(String)
      : [],
    citations: res.verifiedCitations,
    isPublic: Boolean(input.isPublic),
    modelUsed: res.executedModel,
    createdBy: input.actorUid,
    createdAt: now,
  };

  await adminDb.collection('researchGapReports').doc(reportId).set(report);
  return report;
}

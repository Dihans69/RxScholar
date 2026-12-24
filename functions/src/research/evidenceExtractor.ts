import { adminDb } from '../firebaseAdmin';
import { ResearchPaperRecordDoc } from '../types';
import { SourcePaperInput } from '../ai/aiCitationService';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';

export async function loadResearchPaperForAI(
  paperId: string,
  inlinePaper?: SourcePaperInput
): Promise<SourcePaperInput> {
  if (paperId) {
    const snap = await adminDb.collection('researchPapers').doc(paperId).get();
    if (snap.exists) {
      const p = snap.data() as ResearchPaperRecordDoc;
      return {
        id: snap.id,
        paperId: p.paperId || snap.id,
        pmid: p.pmid,
        doi: p.doi,
        title: p.title,
        abstract: p.abstract,
        authors: p.authors,
        journal: p.journal,
        publicationDate: p.publicationDate,
        publicationYear: p.publicationYear,
        sourceURL: p.sourceURL,
        fullTextAvailability: p.fullTextAvailability,
        fullTextUrl: p.fullTextUrl,
        verificationStatus: p.verificationStatus,
        keywords: p.keywords,
        meshTerms: p.meshTerms,
      };
    }
  }
  if (inlinePaper?.title) {
    return inlinePaper;
  }
  throw new Error(`Research paper '${paperId}' not found in researchPapers.`);
}

export async function extractPaperEvidence(input: {
  paperId: string;
  inlinePaper?: SourcePaperInput;
  actorUid: string;
  actorEmail?: string;
  language?: string;
  writingStyle?: string;
  promptId?: string;
  modelOverride?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}) {
  const paper = await loadResearchPaperForAI(input.paperId, input.inlinePaper);

  const res = await runAIGenerationPipeline<{
    studyObjective?: string;
    experimentalDesign?: string;
    sampleOrPopulation?: string;
    drugsStudied?: string[];
    formulationsStudied?: string[];
    analyticalMethods?: string[];
    statisticalOutcomes?: string[];
    directSourceFacts?: string[];
    limitations?: string[];
  }>({
    featureKey: 'evidence_extraction',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: [paper],
    language: input.language,
    writingStyle: input.writingStyle,
    promptId: input.promptId,
    modelOverride: input.modelOverride,
    clientFactory: input.clientFactory,
    variables: {
      title: paper.title,
      pmid: paper.pmid || 'Not indexed',
      doi: paper.doi || 'Not indexed',
      abstract: paper.abstract || 'Abstract unavailable in source metadata.',
    },
  });

  return {
    paperId: paper.paperId || paper.id || input.paperId,
    evidence: res.parsed,
    citations: res.verifiedCitations,
    sourceBasis: res.sourceBasis,
    modelUsed: res.executedModel,
    tokenUsage: {
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      totalTokens: res.totalTokens,
      estimatedCostUsd: res.estimatedCostUsd,
    },
  };
}

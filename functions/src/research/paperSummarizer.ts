import { adminDb } from '../firebaseAdmin';
import { ResearchAnalysisDoc } from '../types';
import {
  determinePaperSourceBasis,
  SourcePaperInput,
} from '../ai/aiCitationService';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { loadResearchPaperForAI } from './evidenceExtractor';

function toStrArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((x) => String(x).trim()).filter(Boolean);
}

export async function summarizeResearchPaper(input: {
  paperId: string;
  inlinePaper?: SourcePaperInput;
  actorUid: string;
  actorEmail?: string;
  language?: string;
  writingStyle?: string;
  promptId?: string;
  outputTemplateId?: string;
  modelOverride?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<ResearchAnalysisDoc> {
  const config = await getAIConfiguration();
  const paper = await loadResearchPaperForAI(input.paperId, input.inlinePaper);

  if (
    !config.contentDefaults.allowAbstractOnlyAnalysis &&
    paper.fullTextAvailability !== 'available'
  ) {
    throw new Error(
      'Admin policy prohibits abstract-only AI analysis when verified full-text is unavailable.'
    );
  }

  const { sourceBasis, depthNote } = determinePaperSourceBasis(paper);
  const language = input.language || config.contentDefaults.defaultLanguage || 'English';
  const writingStyle = input.writingStyle || config.contentDefaults.defaultWritingStyle || 'academic';

  const res = await runAIGenerationPipeline<Record<string, unknown>>({
    featureKey: 'paper_summarization',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: [paper],
    language,
    writingStyle,
    promptId: input.promptId,
    outputTemplateId: input.outputTemplateId,
    modelOverride: input.modelOverride,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      title: paper.title,
      authors: (paper.authors || []).slice(0, 12).join(', ') || 'Not listed',
      journal: paper.journal || 'Unknown Journal',
      year: paper.publicationYear || paper.publicationDate || 'Unknown',
      pmid: paper.pmid || 'Not reported',
      doi: paper.doi || 'Not reported',
      sourceBasis,
      abstract: paper.abstract || 'No abstract text available.',
    },
  });

  const p = res.parsed || {};
  const resolvedPaperId = paper.paperId || paper.id || input.paperId || `paper_${Date.now()}`;
  const analysisId = `ana_${resolvedPaperId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const now = new Date().toISOString();

  const autoPublish =
    !config.policies.requireManualReviewBeforePublish &&
    config.policies.autoPublishResearchSummaries &&
    (!config.policies.autoApproveVerifiedOnly ||
      paper.verificationStatus === 'Verified' ||
      paper.verificationStatus === 'verified');

  const analysisDoc: ResearchAnalysisDoc = {
    id: analysisId,
    analysisId,
    paperId: resolvedPaperId,
    pmid: paper.pmid || '',
    doi: paper.doi || '',
    title: paper.title,
    sourceBasis,
    analysisDepthNote: depthNote,
    plainSummary: String(p.plainSummary || 'Not reported in available source.'),
    technicalSummary: String(p.technicalSummary || 'Not reported in available source.'),
    keyFindings: toStrArray(p.keyFindings),
    studyObjective: String(p.studyObjective || 'Not reported in available source.'),
    methodologySummary: String(p.methodologySummary || 'Not reported in available source.'),
    experimentalDesign: String(p.experimentalDesign || 'Not reported in available source.'),
    sampleOrPopulation: String(p.sampleOrPopulation || 'Not reported in available source.'),
    drugsStudied: toStrArray(p.drugsStudied),
    formulationsStudied: toStrArray(p.formulationsStudied),
    analyticalMethods: toStrArray(p.analyticalMethods),
    statisticalOutcomes: toStrArray(p.statisticalOutcomes),
    strengths: toStrArray(p.strengths),
    limitations: toStrArray(p.limitations),
    researchGaps: toStrArray(p.researchGaps),
    futureResearchDirections: toStrArray(p.futureResearchDirections),
    clinicalOrIndustrySignificance: String(
      p.clinicalOrIndustrySignificance || 'Not reported in available source.'
    ),
    practicalImplications: String(p.practicalImplications || 'Not reported in available source.'),
    directSourceFacts: toStrArray(p.directSourceFacts),
    aiInterpretation: toStrArray(p.aiInterpretation),
    evidenceStrength: (['Strong', 'Moderate', 'Preliminary', 'Limited'].includes(
      String(p.evidenceStrength)
    )
      ? String(p.evidenceStrength)
      : sourceBasis === 'metadata_only'
      ? 'Limited'
      : 'Moderate') as ResearchAnalysisDoc['evidenceStrength'],
    confidenceNotes: String(p.confidenceNotes || depthNote),
    citations: res.verifiedCitations,
    publicationStatus: autoPublish ? 'published' : 'draft',
    modelUsed: res.executedModel,
    requestedModel: res.requestedModel,
    fallbackUsed: res.fallbackUsed,
    promptId: res.promptId,
    promptVersion: res.promptVersion,
    language,
    writingStyle,
    createdBy: input.actorUid,
    createdAt: now,
    updatedAt: now,
  };

  await adminDb.collection('researchAnalysis').doc(analysisId).set(analysisDoc);

  // Append non-destructive AI summary link without mutating original bibliographic fields
  if (resolvedPaperId) {
    const paperRef = adminDb.collection('researchPapers').doc(resolvedPaperId);
    const existingPaper = await paperRef.get();
    if (existingPaper.exists) {
      await paperRef.set(
        {
          aiSummary: {
            analysisId,
            simpleExplanation: analysisDoc.plainSummary,
            practicalSignificance: analysisDoc.clinicalOrIndustrySignificance,
            importantPoints: analysisDoc.keyFindings.slice(0, 6),
            limitations: analysisDoc.limitations.slice(0, 6),
            sourceBasis: analysisDoc.sourceBasis,
            model: analysisDoc.modelUsed,
            generatedAt: now,
          },
          updatedAt: now,
        },
        { merge: true }
      );
    }
  }

  return analysisDoc;
}

export async function answerPaperQuestion(input: {
  paperId: string;
  inlinePaper?: SourcePaperInput;
  question: string;
  actorUid: string;
  actorEmail?: string;
  language?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}) {
  const question = input.question.trim();
  if (!question) {
    throw new Error('A research question is required.');
  }
  const paper = await loadResearchPaperForAI(input.paperId, input.inlinePaper);

  const res = await runAIGenerationPipeline<{
    answer?: string;
    directEvidenceFromPaper?: string[];
    limitationsOrMissingDetails?: string;
    confidenceLevel?: string;
  }>({
    featureKey: 'paper_qa',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    sourcePapers: [paper],
    language: input.language,
    clientFactory: input.clientFactory,
    variables: {
      title: paper.title,
      pmid: paper.pmid || 'Not indexed',
      doi: paper.doi || 'Not indexed',
      journal: paper.journal || 'Peer-Reviewed Journal',
      abstract: paper.abstract || 'No abstract text available.',
      question,
    },
  });

  return {
    answer: String(res.parsed?.answer || 'No grounded answer returned.'),
    directEvidenceFromPaper: Array.isArray(res.parsed?.directEvidenceFromPaper)
      ? res.parsed.directEvidenceFromPaper
      : [],
    limitationsOrMissingDetails:
      res.parsed?.limitationsOrMissingDetails || determinePaperSourceBasis(paper).depthNote,
    confidenceLevel: res.parsed?.confidenceLevel || 'Moderate',
    citations: res.verifiedCitations,
    modelUsed: res.executedModel,
    fallbackUsed: res.fallbackUsed,
  };
}

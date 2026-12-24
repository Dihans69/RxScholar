import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { adminDb } from '../firebaseAdmin';
import { requireAdmin, requireAuthenticated } from '../authGuards';
import { writeAuditLog } from '../auditLogger';
import { SourcePaperInput } from '../ai/aiCitationService';
import { answerPaperQuestion, summarizeResearchPaper } from '../research/paperSummarizer';
import { extractPaperEvidence } from '../research/evidenceExtractor';
import { generateLiteratureReview } from '../research/literatureAnalyzer';
import { analyzeResearchGaps } from '../research/researchGapAnalyzer';
import { generateResearchQuestions } from '../research/researchQuestionGenerator';
import { compareResearchPapers } from '../research/researchComparison';
import { ResearchAnalysisDoc, ResearchGapReportDoc } from '../types';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

export const analyzeResearchPaperFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 120 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      paperId: string;
      inlinePaper?: SourcePaperInput;
      language?: string;
      writingStyle?: string;
      promptId?: string;
      outputTemplateId?: string;
      modelOverride?: string;
    };
    if (!data.paperId && !data.inlinePaper?.title) {
      throw new HttpsError('invalid-argument', 'paperId or inlinePaper metadata is required.');
    }

    const analysis = await summarizeResearchPaper({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });

    return { success: true, analysis };
  }
);

export const extractPaperEvidenceFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 90 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      paperId: string;
      inlinePaper?: SourcePaperInput;
      language?: string;
      writingStyle?: string;
    };
    const result = await extractPaperEvidence({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, ...result };
  }
);

export const askPaperQuestionFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 90 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      paperId: string;
      inlinePaper?: SourcePaperInput;
      question: string;
      language?: string;
    };
    const result = await answerPaperQuestion({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, ...result };
  }
);

export const generateLiteratureReviewFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 180 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      topic: string;
      paperIds: string[];
      inlinePapers?: SourcePaperInput[];
      writingStyle?: string;
      language?: string;
      category?: string;
      educationLevel?: string;
    };
    if (!data.topic?.trim()) {
      throw new HttpsError('invalid-argument', 'A research topic is required for literature review.');
    }
    const content = await generateLiteratureReview({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, content };
  }
);

export const analyzeResearchGapsFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 150 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      topicOrCategory: string;
      paperIds: string[];
      inlinePapers?: SourcePaperInput[];
      language?: string;
      writingStyle?: string;
      isPublic?: boolean;
    };
    if (!data.topicOrCategory?.trim()) {
      throw new HttpsError('invalid-argument', 'topicOrCategory is required.');
    }
    const report = await analyzeResearchGaps({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, report };
  }
);

export const generateResearchQuestionsFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 120 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      topic: string;
      paperIds?: string[];
      inlinePapers?: SourcePaperInput[];
      educationLevel?: string;
      language?: string;
    };
    if (!data.topic?.trim()) {
      throw new HttpsError('invalid-argument', 'topic is required.');
    }
    const result = await generateResearchQuestions({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, ...result };
  }
);

export const compareResearchPapersFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 150 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      paperIds: string[];
      inlinePapers?: SourcePaperInput[];
      focusCriteria?: string;
      language?: string;
    };
    const result = await compareResearchPapers({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, ...result };
  }
);

export const listResearchAnalysesFn = onCall(async (request) => {
  await requireAdmin(request, 'manageResearchAnalysis');
  const snap = await adminDb
    .collection('researchAnalysis')
    .orderBy('createdAt', 'desc')
    .limit(60)
    .get();
  return {
    success: true,
    items: snap.docs.map((d) => d.data() as ResearchAnalysisDoc),
  };
});

export const reviewResearchAnalysisFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'approveAIContent');
  const data = (request.data || {}) as {
    analysisId: string;
    publicationStatus: 'approved' | 'rejected' | 'published' | 'revision_requested';
    reviewNotes?: string;
  };
  if (!data.analysisId) throw new HttpsError('invalid-argument', 'analysisId is required.');

  const ref = adminDb.collection('researchAnalysis').doc(data.analysisId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Research analysis not found.');

  const now = new Date().toISOString();
  await ref.set(
    {
      publicationStatus: data.publicationStatus,
      reviewNotes: data.reviewNotes || '',
      reviewedBy: actor.uid,
      reviewedAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_RESEARCH_ANALYSIS_REVIEWED',
    targetCollection: 'researchAnalysis',
    targetId: data.analysisId,
    details: { publicationStatus: data.publicationStatus },
    result: 'SUCCESS',
  });

  const updated = (await ref.get()).data() as ResearchAnalysisDoc;
  return { success: true, analysis: updated };
});

export const listResearchGapReportsFn = onCall(async (request) => {
  const authCtx = requireAuthenticated(request);
  const snap = await adminDb
    .collection('researchGapReports')
    .orderBy('createdAt', 'desc')
    .limit(40)
    .get();
  const claims = (request.auth?.token || {}) as Record<string, unknown>;
  const isAdmin = claims.admin === true || claims.superAdmin === true;
  const items = snap.docs
    .map((d) => d.data() as ResearchGapReportDoc)
    .filter((r) => isAdmin || r.isPublic || r.createdBy === authCtx.uid);
  return { success: true, items };
});

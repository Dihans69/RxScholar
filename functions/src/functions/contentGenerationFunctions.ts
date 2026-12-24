import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { requireAdmin, requireAuthenticated } from '../authGuards';
import { writeAuditLog } from '../auditLogger';
import { SourcePaperInput } from '../ai/aiCitationService';
import { completeGenerationJob, createGenerationJob, listGenerationJobs } from '../ai/aiTaskManager';
import { generatePharmacyNotes } from '../content/notesGenerator';
import { generatePharmacyMcqs } from '../content/mcqGenerator';
import { generatePharmacyTutorial } from '../content/tutorialGenerator';
import { generateResearchArticle } from '../content/articleGenerator';
import { generateTopicOrDrugExplanation } from '../content/explanationGenerator';
import { generateDiagramSpecification } from '../content/diagramSpecificationGenerator';
import {
  listGeneratedContent,
  restoreGeneratedContentVersion,
  reviewGeneratedContentAction,
} from '../content/contentDraftService';
import { summarizeResearchPaper } from '../research/paperSummarizer';
import { DiagramSpecification } from '../types';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

export const generatePharmacyNotesFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 150 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as Parameters<typeof generatePharmacyNotes>[0];
    if (!data.topic?.trim()) throw new HttpsError('invalid-argument', 'topic is required.');
    const content = await generatePharmacyNotes({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, content };
  }
);

export const generatePharmacyMcqsFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 150 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as Parameters<typeof generatePharmacyMcqs>[0];
    if (!data.topic?.trim()) throw new HttpsError('invalid-argument', 'topic is required.');
    const content = await generatePharmacyMcqs({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, content };
  }
);

export const generatePharmacyTutorialFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 150 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as Parameters<typeof generatePharmacyTutorial>[0];
    if (!data.topic?.trim()) throw new HttpsError('invalid-argument', 'topic is required.');
    const content = await generatePharmacyTutorial({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, content };
  }
);

export const generateResearchArticleFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 150 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as Parameters<typeof generateResearchArticle>[0];
    if (!data.topic?.trim()) throw new HttpsError('invalid-argument', 'topic is required.');
    const content = await generateResearchArticle({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, content };
  }
);

export const generateTopicOrDrugExplanationFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 120 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as Parameters<typeof generateTopicOrDrugExplanation>[0];
    if (!data.topic?.trim()) throw new HttpsError('invalid-argument', 'topic is required.');
    const content = await generateTopicOrDrugExplanation({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, content };
  }
);

export const generateDiagramSpecificationFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 90 },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const data = (request.data || {}) as {
      topic: string;
      diagramType?: DiagramSpecification['diagramType'];
      contextText?: string;
      language?: string;
    };
    if (!data.topic?.trim()) throw new HttpsError('invalid-argument', 'topic is required.');
    const result = await generateDiagramSpecification({
      ...data,
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
    });
    return { success: true, ...result };
  }
);

export const listGeneratedContentFn = onCall(async (request) => {
  await requireAdmin(request, 'manageGeneratedContent');
  const filters = (request.data || {}) as {
    contentType?: string;
    publicationStatus?: string;
    category?: string;
    limitCount?: number;
  };
  const items = await listGeneratedContent(filters);
  return { success: true, items };
});

export const reviewGeneratedContentFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageGeneratedContent');
  const data = (request.data || {}) as {
    contentId: string;
    action: 'submit_review' | 'approve' | 'reject' | 'request_revision' | 'publish' | 'edit';
    reviewComments?: string;
    title?: string;
    markdownBody?: string;
    structuredBody?: Record<string, unknown>;
  };

  const content = await reviewGeneratedContentAction({
    ...data,
    actorUid: actor.uid,
    canApprove: actor.isSuperAdmin || actor.permissions?.approveAIContent === true,
    canPublish: actor.isSuperAdmin || actor.permissions?.publishAIContent === true,
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: `AI_CONTENT_${data.action.toUpperCase()}`,
    targetCollection: 'aiGeneratedContent',
    targetId: content.contentId,
    details: { publicationStatus: content.publicationStatus, version: content.version },
    result: 'SUCCESS',
  });

  return { success: true, content };
});

export const restoreGeneratedContentVersionFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageGeneratedContent');
  const contentId = String(request.data?.contentId || '').trim();
  const targetVersion = Number(request.data?.targetVersion || 0);
  if (!contentId || targetVersion < 1) {
    throw new HttpsError('invalid-argument', 'Valid contentId and targetVersion are required.');
  }
  const content = await restoreGeneratedContentVersion(contentId, targetVersion, actor.uid);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'AI_CONTENT_VERSION_RESTORED',
    targetCollection: 'aiGeneratedContent',
    targetId: contentId,
    details: { restoredFromVersion: targetVersion, currentVersion: content.version },
    result: 'SUCCESS',
  });

  return { success: true, content };
});

export const batchGenerateFromPapersFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 300 },
  async (request) => {
    const actor = await requireAdmin(request, 'manageGeneratedContent');
    const data = (request.data || {}) as {
      paperIds: string[];
      inlinePapers?: SourcePaperInput[];
      operations: Array<'summarize' | 'notes' | 'mcqs' | 'article'>;
      educationLevel?: string;
      language?: string;
      writingStyle?: string;
    };

    const targets = (data.paperIds || []).slice(0, 5);
    const job = await createGenerationJob({
      featureKey: 'batch_pipeline',
      requestedBy: actor.uid,
      inputSummary: `Batch operations [${(data.operations || ['summarize']).join(', ')}] on ${targets.length} papers`,
      paperIds: targets,
      totalItems: targets.length,
    });

    const resultIds: string[] = [];
    let processedItems = 0;
    let failedItems = 0;
    let lastError: string | null = null;

    for (const paperId of targets) {
      try {
        if (data.operations.includes('summarize')) {
          const ana = await summarizeResearchPaper({
            paperId,
            actorUid: actor.uid,
            actorEmail: actor.email,
            language: data.language,
            writingStyle: data.writingStyle,
          });
          resultIds.push(ana.analysisId);
        }
        if (data.operations.includes('notes')) {
          const note = await generatePharmacyNotes({
            topic: `Study Note from Paper ${paperId}`,
            paperIds: [paperId],
            educationLevel: data.educationLevel,
            language: data.language,
            writingStyle: data.writingStyle,
            actorUid: actor.uid,
            actorEmail: actor.email,
          });
          resultIds.push(note.contentId);
        }
        if (data.operations.includes('mcqs')) {
          const mcq = await generatePharmacyMcqs({
            topic: `Assessment from Paper ${paperId}`,
            paperIds: [paperId],
            educationLevel: data.educationLevel,
            language: data.language,
            questionCount: 4,
            actorUid: actor.uid,
            actorEmail: actor.email,
          });
          resultIds.push(mcq.contentId);
        }
        if (data.operations.includes('article')) {
          const art = await generateResearchArticle({
            topic: `Scientific Digest: ${paperId}`,
            paperIds: [paperId],
            language: data.language,
            writingStyle: data.writingStyle,
            actorUid: actor.uid,
            actorEmail: actor.email,
          });
          resultIds.push(art.contentId);
        }
        processedItems += 1;
      } catch (err) {
        failedItems += 1;
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    await completeGenerationJob(job.jobId, {
      status: processedItems === 0 && failedItems > 0 ? 'failed' : 'completed',
      processedItems,
      failedItems,
      resultIds,
      errorMessage: lastError,
    });

    return {
      success: true,
      jobId: job.jobId,
      processedItems,
      failedItems,
      resultIds,
    };
  }
);

export const listAIGenerationJobsFn = onCall(async (request) => {
  await requireAdmin(request, 'manageGeneratedContent');
  const items = await listGenerationJobs(40);
  return { success: true, items };
});

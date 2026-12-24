import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { adminDb } from '../firebaseAdmin';
import { requireAdmin } from '../authGuards';
import { writeAuditLog } from '../auditLogger';
import { assertNonEmptyString } from '../types';
import {
  deleteResearchTopic,
  listImportedResearchPapers,
  listResearchTopics,
  updateImportedPaperMetadata,
  updatePaperPublicationWorkflow,
  upsertResearchTopic,
} from '../services/researchService';
import { cancelResearchJob, listResearchJobs } from '../services/researchJobService';
import { runTopicPubMedDiscovery } from '../services/researchScheduler';
import { importAllByQuery } from '../integrations/pubmed/pubmedImport';
import type { ResearchJobRecordDoc, ResearchTopicRecordDoc } from '../types';

const ncbiApiKeySecret = defineSecret('NCBI_API_KEY');

export const listResearchPapersFn = onCall(async (request) => {
  await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as {
    search?: string;
    category?: string;
    publicationStatus?: string;
    verificationStatus?: string;
    fullTextAvailability?: string;
    journal?: string;
    topicId?: string;
    limitCount?: number;
  };
  const result = await listImportedResearchPapers(data);
  return { success: true, ...result };
});

export const updateResearchPaperMetaFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as {
    paperId?: string;
    researchArea?: string;
    keywords?: string[];
    topicIds?: string[];
    editorialNotes?: string;
  };
  const paperId = assertNonEmptyString(data.paperId, 'paperId', 128);
  const paper = await updateImportedPaperMetadata({
    paperId,
    researchArea: data.researchArea,
    keywords: data.keywords,
    topicIds: data.topicIds,
    editorialNotes: data.editorialNotes,
    actorId: actor.uid,
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'RESEARCH_PAPER_METADATA_UPDATED',
    targetCollection: 'researchPapers',
    targetId: paperId,
    details: {
      researchArea: paper.researchArea,
      topicIds: paper.topicIds,
    },
    result: 'SUCCESS',
  });

  return { success: true, paper };
});

export const reviewResearchPaperFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as {
    paperId?: string;
    action?: 'approve_publish' | 'mark_pending_review' | 'archive' | 'reject';
    editorialNotes?: string;
  };
  const paperId = assertNonEmptyString(data.paperId, 'paperId', 128);
  if (
    !data.action ||
    !['approve_publish', 'mark_pending_review', 'archive', 'reject'].includes(data.action)
  ) {
    throw new HttpsError('invalid-argument', 'Invalid paper review action.');
  }

  const paper = await updatePaperPublicationWorkflow({
    paperId,
    action: data.action,
    editorialNotes: data.editorialNotes,
    actorId: actor.uid,
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: `RESEARCH_PAPER_${data.action.toUpperCase()}`,
    targetCollection: 'researchPapers',
    targetId: paperId,
    details: { publicationStatus: paper.publicationStatus, verificationStatus: paper.verificationStatus },
    result: 'SUCCESS',
  });

  return { success: true, paper };
});

export const listResearchTopicsFn = onCall(async (request) => {
  await requireAdmin(request, 'manageResearch');
  const items = await listResearchTopics();
  return { success: true, items };
});

export const upsertResearchTopicFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as Record<string, unknown>;
  const topicName = assertNonEmptyString(data.topicName, 'topicName', 200);
  const category = assertNonEmptyString(data.category || 'Pharmacology', 'category', 100);
  const searchQuery = assertNonEmptyString(
    data.searchQuery || data.pubmedQuery || topicName,
    'searchQuery',
    500
  );
  const updateFrequency = (data.updateFrequency as ResearchTopicRecordDoc['updateFrequency']) || 'weekly';
  if (!['daily', 'weekly', 'monthly', 'manual'].includes(updateFrequency)) {
    throw new HttpsError('invalid-argument', 'Invalid updateFrequency value.');
  }

  const topic = await upsertResearchTopic({
    id: typeof data.id === 'string' ? data.id : undefined,
    topicName,
    description: typeof data.description === 'string' ? data.description : '',
    category,
    keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
    searchQuery,
    updateFrequency,
    isActive: data.isActive !== false,
    autoDiscoveryEnabled: data.autoDiscoveryEnabled !== false,
    dateWindowDays: typeof data.dateWindowDays === 'number' ? data.dateWindowDays : 14,
    overlapHours: typeof data.overlapHours === 'number' ? data.overlapHours : 24,
    maxResultsPerRun: typeof data.maxResultsPerRun === 'number' ? data.maxResultsPerRun : 20,
    sortBy:
      data.sortBy === 'best_match' || data.sortBy === 'publication_date' || data.sortBy === 'most_recent'
        ? data.sortBy
        : 'most_recent',
    actorId: actor.uid,
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: data.id ? 'RESEARCH_TOPIC_UPDATED' : 'RESEARCH_TOPIC_CREATED',
    targetCollection: 'researchTopics',
    targetId: topic.id,
    details: { topicName: topic.topicName, updateFrequency: topic.updateFrequency, isActive: topic.isActive },
    result: 'SUCCESS',
  });

  return { success: true, topic };
});

export const deleteResearchTopicFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const topicId = assertNonEmptyString(request.data?.topicId, 'topicId', 128);
  await deleteResearchTopic(topicId);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'RESEARCH_TOPIC_DELETED',
    targetCollection: 'researchTopics',
    targetId: topicId,
    details: { topicId },
    result: 'SUCCESS',
  });

  return { success: true, topicId };
});

export const runTopicDiscoveryNowFn = onCall(
  { secrets: [ncbiApiKeySecret], timeoutSeconds: 180 },
  async (request) => {
    const actor = await requireAdmin(request, 'manageResearch');
    const topicId = assertNonEmptyString(request.data?.topicId, 'topicId', 128);
    const snap = await adminDb.collection('researchTopics').doc(topicId).get();
    if (!snap.exists) {
      throw new HttpsError('not-found', `Research topic '${topicId}' not found.`);
    }
    const topic = { ...(snap.data() as ResearchTopicRecordDoc), id: snap.id };
    const summary = await runTopicPubMedDiscovery(topic, actor.uid);

    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'RESEARCH_TOPIC_DISCOVERY_RUN',
      targetCollection: 'researchTopics',
      targetId: topicId,
      details: {
        jobId: summary.jobId,
        discovered: summary.discovered,
        imported: summary.imported,
        skippedDuplicates: summary.skippedDuplicates,
      },
      result: 'SUCCESS',
    });

    return { success: true, summary };
  }
);

export const listResearchJobsFn = onCall(async (request) => {
  await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as { status?: string; topicId?: string; limitCount?: number };
  const items = await listResearchJobs(data);
  return { success: true, items };
});

export const cancelResearchJobFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const jobId = assertNonEmptyString(request.data?.jobId, 'jobId', 128);
  const job = await cancelResearchJob(jobId, actor.uid);
  if (!job) {
    throw new HttpsError('not-found', `Research job '${jobId}' not found.`);
  }

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'RESEARCH_JOB_CANCELLED',
    targetCollection: 'researchJobs',
    targetId: jobId,
    details: { status: job.status },
    result: 'SUCCESS',
  });

  return { success: true, job };
});

export const retryResearchJobFn = onCall(
  { secrets: [ncbiApiKeySecret], timeoutSeconds: 180 },
  async (request) => {
    const actor = await requireAdmin(request, 'manageResearch');
    const jobId = assertNonEmptyString(request.data?.jobId, 'jobId', 128);
    const snap = await adminDb.collection('researchJobs').doc(jobId).get();
    if (!snap.exists) {
      throw new HttpsError('not-found', `Research job '${jobId}' not found.`);
    }
    const existing = snap.data() as ResearchJobRecordDoc;
    if (!existing.queryUsed && existing.topicId === 'general') {
      throw new HttpsError('failed-precondition', 'Job has no replayable query or topic configuration.');
    }

    let summary;
    if (existing.topicId && existing.topicId !== 'general') {
      const topicSnap = await adminDb.collection('researchTopics').doc(existing.topicId).get();
      if (topicSnap.exists) {
        const topic = { ...(topicSnap.data() as ResearchTopicRecordDoc), id: topicSnap.id };
        summary = await runTopicPubMedDiscovery(topic, actor.uid);
      }
    }
    if (!summary) {
      summary = await importAllByQuery({
        searchInput: {
          query: existing.queryUsed || 'pharmacology',
          dateRange: (existing.dateRange as any) || '30d',
          retmax: 20,
        },
        topicId: existing.topicId,
        actorId: actor.uid,
        maxImportCap: 25,
      });
    }

    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'RESEARCH_JOB_RETRIED',
      targetCollection: 'researchJobs',
      targetId: jobId,
      details: {
        newJobId: summary.jobId,
        imported: summary.imported,
        skippedDuplicates: summary.skippedDuplicates,
      },
      result: 'SUCCESS',
    });

    return { success: true, summary };
  }
);

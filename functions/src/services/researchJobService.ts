import { adminDb } from '../firebaseAdmin';
import type { ResearchJobRecordDoc } from '../types';

const LOCK_TTL_MS = 10 * 60 * 1000;

export async function acquireTopicLock(topicId: string, ownerId: string): Promise<string | null> {
  const lockKey = `researchTopic_${topicId}`;
  const lockRef = adminDb.collection('systemLocks').doc(lockKey);
  const now = Date.now();
  const expiresAt = new Date(now + LOCK_TTL_MS).toISOString();

  const acquired = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(lockRef);
    if (snap.exists) {
      const data = snap.data() as { locked?: boolean; expiresAt?: string };
      const expMs = data.expiresAt ? Date.parse(data.expiresAt) : 0;
      if (data.locked && expMs > now) {
        return false;
      }
    }
    tx.set(lockRef, {
      locked: true,
      topicId,
      ownerId,
      acquiredAt: new Date(now).toISOString(),
      expiresAt,
    });
    return true;
  });

  return acquired ? lockKey : null;
}

export async function releaseTopicLock(lockKey?: string | null): Promise<void> {
  if (!lockKey) return;
  try {
    await adminDb.collection('systemLocks').doc(lockKey).delete();
  } catch {
    // Non-fatal cleanup error
  }
}

export async function createResearchJob(input: {
  jobType: ResearchJobRecordDoc['jobType'];
  source: string;
  topicId: string;
  createdBy: string;
  queryUsed?: string;
  dateRange?: string;
  lockKey?: string | null;
  retryCount?: number;
}): Promise<ResearchJobRecordDoc> {
  const now = new Date().toISOString();
  const jobId = `job_${input.source}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const doc: ResearchJobRecordDoc = {
    id: jobId,
    jobId,
    jobType: input.jobType,
    status: 'running',
    source: input.source,
    topicId: input.topicId,
    startedAt: now,
    completedAt: null,
    totalItems: 0,
    processedItems: 0,
    failedItems: 0,
    papersDiscovered: 0,
    papersImported: 0,
    papersSkippedDuplicates: 0,
    failedRecords: 0,
    retryCount: input.retryCount ?? 0,
    errorDetails: [],
    lockKey: input.lockKey ?? null,
    queryUsed: input.queryUsed,
    dateRange: input.dateRange,
    errorMessage: null,
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };

  await adminDb.collection('researchJobs').doc(jobId).set(doc);
  return doc;
}

export async function completeResearchJob(
  jobId: string,
  stats: {
    discovered: number;
    imported: number;
    skippedDuplicates: number;
    failed: number;
    errorDetails?: Array<{ pmid?: string; reason: string }>;
  }
): Promise<void> {
  const now = new Date().toISOString();
  await adminDb
    .collection('researchJobs')
    .doc(jobId)
    .update({
      status: 'completed',
      completedAt: now,
      updatedAt: now,
      totalItems: stats.discovered,
      processedItems: stats.imported,
      failedItems: stats.failed,
      papersDiscovered: stats.discovered,
      papersImported: stats.imported,
      papersSkippedDuplicates: stats.skippedDuplicates,
      failedRecords: stats.failed,
      errorDetails: (stats.errorDetails || []).slice(0, 50),
      errorMessage: null,
    });
}

export async function failResearchJob(
  jobId: string,
  errorMessage: string,
  partial?: {
    discovered?: number;
    imported?: number;
    skippedDuplicates?: number;
    failed?: number;
    errorDetails?: Array<{ pmid?: string; reason: string }>;
  }
): Promise<void> {
  const now = new Date().toISOString();
  await adminDb
    .collection('researchJobs')
    .doc(jobId)
    .update({
      status: 'failed',
      completedAt: now,
      updatedAt: now,
      errorMessage: errorMessage.slice(0, 500),
      ...(partial
        ? {
            totalItems: partial.discovered ?? 0,
            processedItems: partial.imported ?? 0,
            failedItems: partial.failed ?? 0,
            papersDiscovered: partial.discovered ?? 0,
            papersImported: partial.imported ?? 0,
            papersSkippedDuplicates: partial.skippedDuplicates ?? 0,
            failedRecords: partial.failed ?? 0,
            errorDetails: (partial.errorDetails || []).slice(0, 50),
          }
        : {}),
    });
}

export async function cancelResearchJob(jobId: string, actorUid: string): Promise<ResearchJobRecordDoc | null> {
  const ref = adminDb.collection('researchJobs').doc(jobId);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const existing = snap.data() as ResearchJobRecordDoc;
  if (existing.status === 'completed' || existing.status === 'cancelled') {
    return existing;
  }
  const now = new Date().toISOString();
  await ref.update({
    status: 'cancelled',
    completedAt: now,
    updatedAt: now,
    errorMessage: `Cancelled by admin ${actorUid}`,
  });
  await releaseTopicLock(existing.lockKey);
  const updated = await ref.get();
  return updated.data() as ResearchJobRecordDoc;
}

export async function isJobCancelled(jobId: string): Promise<boolean> {
  const snap = await adminDb.collection('researchJobs').doc(jobId).get();
  if (!snap.exists) return false;
  return snap.data()?.status === 'cancelled';
}

export async function listResearchJobs(options?: {
  status?: string;
  topicId?: string;
  limitCount?: number;
}): Promise<ResearchJobRecordDoc[]> {
  let query: FirebaseFirestore.Query = adminDb.collection('researchJobs');
  if (options?.status && options.status !== 'all') {
    query = query.where('status', '==', options.status);
  }
  if (options?.topicId && options.topicId !== 'all') {
    query = query.where('topicId', '==', options.topicId);
  }
  const snap = await query
    .orderBy('createdAt', 'desc')
    .limit(Math.min(100, Math.max(1, options?.limitCount || 40)))
    .get();
  return snap.docs.map((d) => ({ ...(d.data() as ResearchJobRecordDoc), id: d.id }));
}

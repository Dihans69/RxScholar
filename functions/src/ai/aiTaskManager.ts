import { adminDb } from '../firebaseAdmin';
import { AIGenerationJobDoc } from '../types';

export async function createGenerationJob(input: {
  featureKey: string;
  requestedBy: string;
  inputSummary: string;
  paperIds?: string[];
  totalItems?: number;
}): Promise<AIGenerationJobDoc> {
  const jobId = `aijob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const job: AIGenerationJobDoc = {
    id: jobId,
    jobId,
    featureKey: input.featureKey,
    status: 'running',
    requestedBy: input.requestedBy,
    inputSummary: input.inputSummary.slice(0, 300),
    paperIds: input.paperIds || [],
    totalItems: input.totalItems ?? 1,
    processedItems: 0,
    failedItems: 0,
    resultIds: [],
    retryCount: 0,
    startedAt: now,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await adminDb.collection('aiGenerationJobs').doc(jobId).set(job);
  return job;
}

export async function completeGenerationJob(
  jobId: string,
  updates: {
    status: 'completed' | 'failed' | 'cancelled';
    processedItems: number;
    failedItems: number;
    resultIds?: string[];
    modelUsed?: string;
    errorMessage?: string | null;
  }
): Promise<void> {
  const now = new Date().toISOString();
  await adminDb
    .collection('aiGenerationJobs')
    .doc(jobId)
    .set(
      {
        ...updates,
        completedAt: now,
        updatedAt: now,
      },
      { merge: true }
    );
}

export async function listGenerationJobs(limitCount = 40): Promise<AIGenerationJobDoc[]> {
  const snap = await adminDb
    .collection('aiGenerationJobs')
    .orderBy('createdAt', 'desc')
    .limit(Math.max(10, Math.min(100, limitCount)))
    .get();
  return snap.docs.map((d) => d.data() as AIGenerationJobDoc);
}

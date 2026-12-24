import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { adminDb, DEFAULT_FIRESTORE_DATABASE_ID } from '../firebaseAdmin';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { completeGenerationJob, createGenerationJob } from '../ai/aiTaskManager';
import { summarizeResearchPaper } from '../research/paperSummarizer';
import { generateLiteratureReview } from '../research/literatureAnalyzer';
import { analyzeResearchGaps } from '../research/researchGapAnalyzer';
import { generatePharmacyNotes } from '../content/notesGenerator';
import { generatePharmacyMcqs } from '../content/mcqGenerator';
import { ResearchPaperRecordDoc } from '../types';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

export const scheduledDailyAIContentGeneration = onSchedule(
  {
    schedule: '0 4 * * *',
    timeZone: 'UTC',
    secrets: [geminiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 300,
  },
  async () => {
    const config = await getAIConfiguration();
    if (!config.aiEnabled || !config.policies.enableDailyAutoGeneration) return;

    const cap = Math.max(1, Math.min(10, config.policies.maxItemsPerScheduledRun || 3));
    const snap = await adminDb
      .collection('researchPapers')
      .orderBy('indexedAt', 'desc')
      .limit(cap * 2)
      .get();

    const candidates = snap.docs
      .map((d) => d.data() as ResearchPaperRecordDoc)
      .filter((p) => !p.aiSummary)
      .slice(0, cap);

    if (candidates.length === 0) return;

    const job = await createGenerationJob({
      featureKey: 'scheduled_daily_content',
      requestedBy: 'system_scheduler',
      inputSummary: `Daily AI content draft generation for ${candidates.length} newly indexed papers`,
      paperIds: candidates.map((c) => c.paperId || c.id),
      totalItems: candidates.length,
    });

    const resultIds: string[] = [];
    let processed = 0;
    let failed = 0;
    let errorMessage: string | null = null;

    for (const paper of candidates) {
      const pid = paper.paperId || paper.id;
      try {
        const ana = await summarizeResearchPaper({ paperId: pid, actorUid: 'system_scheduler' });
        const note = await generatePharmacyNotes({
          topic: paper.title,
          category: paper.researchArea || 'Pharmacology',
          paperIds: [pid],
          actorUid: 'system_scheduler',
        });
        resultIds.push(ana.analysisId, note.contentId);
        processed += 1;
      } catch (err) {
        failed += 1;
        errorMessage = err instanceof Error ? err.message : String(err);
      }
    }

    await completeGenerationJob(job.jobId, {
      status: processed === 0 && failed > 0 ? 'failed' : 'completed',
      processedItems: processed,
      failedItems: failed,
      resultIds,
      errorMessage,
    });
  }
);

export const scheduledWeeklyResearchDigest = onSchedule(
  {
    schedule: '0 5 * * 1',
    timeZone: 'UTC',
    secrets: [geminiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 300,
  },
  async () => {
    const config = await getAIConfiguration();
    if (!config.aiEnabled || !config.policies.enableWeeklyResearchDigest) return;

    const snap = await adminDb
      .collection('researchPapers')
      .orderBy('indexedAt', 'desc')
      .limit(6)
      .get();
    if (snap.docs.length < (config.contentDefaults.minPapersForLiteratureReview || 2)) return;

    const paperIds = snap.docs.map((d) => d.id);
    await generateLiteratureReview({
      topic: 'Weekly Pharmaceutical Sciences Research Digest',
      paperIds,
      actorUid: 'system_scheduler',
    });
  }
);

export const scheduledWeeklyResearchGapDetection = onSchedule(
  {
    schedule: '0 6 * * 3',
    timeZone: 'UTC',
    secrets: [geminiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 300,
  },
  async () => {
    const config = await getAIConfiguration();
    if (!config.aiEnabled || !config.policies.enableWeeklyGapDetection) return;

    const snap = await adminDb
      .collection('researchPapers')
      .orderBy('indexedAt', 'desc')
      .limit(6)
      .get();
    if (snap.empty) return;

    await analyzeResearchGaps({
      topicOrCategory: 'Cross-Disciplinary Pharmaceutical Evidence Gaps',
      paperIds: snap.docs.map((d) => d.id),
      actorUid: 'system_scheduler',
      isPublic: false,
    });
  }
);

export const onPaperPublishedAutoExpandTrigger = onDocumentWritten(
  {
    document: 'researchPapers/{paperId}',
    database: DEFAULT_FIRESTORE_DATABASE_ID,
    secrets: [geminiApiKeySecret],
  },
  async (event) => {
    const after = event.data?.after?.data() as ResearchPaperRecordDoc | undefined;
    const before = event.data?.before?.data() as ResearchPaperRecordDoc | undefined;
    if (!after || after.publicationStatus !== 'published') return;
    if (before?.publicationStatus === 'published' && after.aiSummary) return;

    const config = await getAIConfiguration();
    if (!config.aiEnabled || !config.policies.enableAutoExpansionOnImport) return;

    const paperId = event.params.paperId;
    try {
      await summarizeResearchPaper({ paperId, actorUid: 'system_scheduler' });
      await generatePharmacyMcqs({
        topic: after.title,
        category: after.researchArea || 'Pharmacology',
        paperIds: [paperId],
        questionCount: 3,
        actorUid: 'system_scheduler',
      });
    } catch {
      // Non-fatal trigger expansion
    }
  }
);

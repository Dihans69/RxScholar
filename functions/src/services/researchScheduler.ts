import { adminDb } from '../firebaseAdmin';
import { pubmedClient } from '../integrations/pubmed/pubmedClient';
import { importAllByQuery } from '../integrations/pubmed/pubmedImport';
import type { PubMedImportSummary, ResearchTopicRecordDoc } from '../types';

export interface ScheduledDiscoveryBatchReport {
  frequency: 'daily' | 'weekly' | 'monthly';
  topicsEvaluated: number;
  topicsProcessed: number;
  topicsSkipped: number;
  topicsFailed: number;
  totalImported: number;
  totalDuplicatesSkipped: number;
  results: Array<{
    topicId: string;
    topicName: string;
    status: 'completed' | 'skipped' | 'failed';
    summary?: PubMedImportSummary;
    error?: string;
  }>;
}

function buildIncrementalStartDate(topic: ResearchTopicRecordDoc, overlapHours: number): string {
  const now = Date.now();
  const fallbackDays =
    topic.dateWindowDays ||
    (topic.updateFrequency === 'daily' ? 2 : topic.updateFrequency === 'weekly' ? 8 : 32);

  const lastImportMs = topic.lastSuccessfulImportAt ? Date.parse(topic.lastSuccessfulImportAt) : 0;
  const startMs =
    lastImportMs > 0
      ? Math.max(now - fallbackDays * 86_400_000, lastImportMs - overlapHours * 3_600_000)
      : now - fallbackDays * 86_400_000;

  return new Date(startMs).toISOString().slice(0, 10);
}

export async function runTopicPubMedDiscovery(
  topic: ResearchTopicRecordDoc,
  actorId: string
): Promise<PubMedImportSummary> {
  const cfg = await pubmedClient.getRuntimeConfig();
  const overlapHours = topic.overlapHours || cfg.overlapHours || 24;
  const startDate = buildIncrementalStartDate(topic, overlapHours);
  const endDate = new Date().toISOString().slice(0, 10);
  const queryTerm = (topic.pubmedQuery || topic.searchQuery || topic.keywords.join(' OR ') || topic.topicName).trim();

  return importAllByQuery({
    searchInput: {
      query: queryTerm,
      category: topic.researchCategory || topic.category,
      dateRange: 'custom',
      customStartDate: startDate,
      customEndDate: endDate,
      sortBy: topic.sortBy || 'most_recent',
      retmax: topic.maxResultsPerRun || cfg.defaultRetmax || 20,
    },
    topicId: topic.id,
    researchArea: topic.researchCategory || topic.category || 'Pharmacology',
    actorId,
    maxImportCap: topic.maxResultsPerRun || cfg.defaultRetmax || 20,
    defaultPublicationStatus: 'pending_review',
  });
}

export async function runScheduledPubMedDiscovery(
  frequency: 'daily' | 'weekly' | 'monthly',
  actorId = `cloud_scheduler_${frequency}`
): Promise<ScheduledDiscoveryBatchReport> {
  const report: ScheduledDiscoveryBatchReport = {
    frequency,
    topicsEvaluated: 0,
    topicsProcessed: 0,
    topicsSkipped: 0,
    topicsFailed: 0,
    totalImported: 0,
    totalDuplicatesSkipped: 0,
    results: [],
  };

  const snap = await adminDb
    .collection('researchTopics')
    .where('isActive', '==', true)
    .where('updateFrequency', '==', frequency)
    .limit(25)
    .get();

  report.topicsEvaluated = snap.size;

  for (const docSnap of snap.docs) {
    const topic = { ...(docSnap.data() as ResearchTopicRecordDoc), id: docSnap.id };
    if (topic.autoDiscoveryEnabled === false || topic.enabled === false) {
      report.topicsSkipped++;
      report.results.push({
        topicId: topic.id,
        topicName: topic.topicName,
        status: 'skipped',
      });
      continue;
    }

    try {
      const summary = await runTopicPubMedDiscovery(topic, actorId);
      report.topicsProcessed++;
      report.totalImported += summary.imported;
      report.totalDuplicatesSkipped += summary.skippedDuplicates;
      report.results.push({
        topicId: topic.id,
        topicName: topic.topicName,
        status: 'completed',
        summary,
      });
    } catch (err: any) {
      // Error isolation: record topic failure without aborting remaining active topics
      report.topicsFailed++;
      report.results.push({
        topicId: topic.id,
        topicName: topic.topicName,
        status: 'failed',
        error: err?.message || 'Scheduled topic run failed.',
      });
    }
  }

  return report;
}

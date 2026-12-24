import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { writeAuditLog } from '../auditLogger';
import { runScheduledPubMedDiscovery } from '../services/researchScheduler';

const ncbiApiKeySecret = defineSecret('NCBI_API_KEY');

async function executeScheduledRun(frequency: 'daily' | 'weekly' | 'monthly') {
  const report = await runScheduledPubMedDiscovery(frequency);
  await writeAuditLog({
    actorUid: `cloud_scheduler_${frequency}`,
    actorEmail: 'scheduler@rxscholar.local',
    action: `PUBMED_SCHEDULED_DISCOVERY_${frequency.toUpperCase()}`,
    targetCollection: 'researchJobs',
    targetId: `schedule_${frequency}`,
    details: {
      topicsEvaluated: report.topicsEvaluated,
      topicsProcessed: report.topicsProcessed,
      topicsSkipped: report.topicsSkipped,
      topicsFailed: report.topicsFailed,
      totalImported: report.totalImported,
      totalDuplicatesSkipped: report.totalDuplicatesSkipped,
    },
    result: report.topicsFailed > 0 && report.topicsProcessed === 0 ? 'FAILURE' : 'SUCCESS',
  });
  return report;
}

export const scheduledDailyPubMedDiscovery = onSchedule(
  {
    schedule: '0 2 * * *',
    timeZone: 'UTC',
    secrets: [ncbiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 300,
  },
  async () => {
    await executeScheduledRun('daily');
  }
);

export const scheduledWeeklyPubMedDiscovery = onSchedule(
  {
    schedule: '0 3 * * 1',
    timeZone: 'UTC',
    secrets: [ncbiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 420,
  },
  async () => {
    await executeScheduledRun('weekly');
  }
);

export const scheduledMonthlyPubMedDiscovery = onSchedule(
  {
    schedule: '0 4 1 * *',
    timeZone: 'UTC',
    secrets: [ncbiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 540,
  },
  async () => {
    await executeScheduledRun('monthly');
  }
);

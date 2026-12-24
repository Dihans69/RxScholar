import { KnowledgeRepository } from './knowledgeRepository';
import { ResearchPipelineService } from './researchPipelineService';
import type { ScheduleTaskConfig } from '../types/researchIntelligence';

class ResearchSchedulerClass {
  private timer: NodeJS.Timeout | null = null;
  private isExecuting = false;

  public start(): void {
    if (this.timer) return;
    // Check due UTC schedules every 60 seconds
    this.timer = setInterval(() => {
      this.checkAndExecuteDueSchedules().catch((err) => {
        console.warn('ResearchScheduler background tick error:', err);
      });
    }, 60_000);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async checkAndExecuteDueSchedules(): Promise<void> {
    if (this.isExecuting) return;
    const state = KnowledgeRepository.getState();
    const now = Date.now();

    for (const sched of state.schedules) {
      if (!sched.enabled) continue;
      if (new Date(sched.nextRunAt).getTime() <= now) {
        await this.executeSchedule(sched.scheduleId, 'auto_utc_scheduler');
      }
    }
  }

  public async executeSchedule(
    scheduleId: ScheduleTaskConfig['scheduleId'],
    triggeredBy = 'admin_manual_trigger'
  ): Promise<{ schedule: ScheduleTaskConfig; result: any }> {
    const state = KnowledgeRepository.getState();
    const sched = state.schedules.find((s) => s.scheduleId === scheduleId);
    if (!sched) throw new Error(`Schedule ${scheduleId} not found.`);

    this.isExecuting = true;
    try {
      let result: any;
      if (scheduleId === 'daily_discovery') {
        const activeQueries = state.pubmedQueries.filter((q) => q.enabled).slice(0, 2);
        const jobs = [];
        for (const q of activeQueries) {
          const job = await ResearchPipelineService.discoverResearch({
            query: q.queryString,
            discipline: q.discipline,
            maxResults: Math.min(q.maxResults, state.budgetConfig.maxBatchSize),
            minYear: q.minYear,
            triggeredBy,
          });
          q.lastRunAt = new Date().toISOString();
          q.lastResultCount = job.recordsFound;
          KnowledgeRepository.upsertQuery(q);
          jobs.push(job);
        }
        result = { jobsExecuted: jobs.length, jobs };
      } else if (scheduleId === 'weekly_expansion') {
        const sortedTopics = [...state.researchTopics]
          .filter((t) => t.enabled)
          .sort((a, b) => a.contentCompleteness - b.contentCompleteness)
          .slice(0, 1);
        const expanded = [];
        for (const t of sortedTopics) {
          const res = await ResearchPipelineService.expandTopic({
            topicId: t.topicId,
            depth: state.policies.defaultDepth,
            adminId: triggeredBy,
          });
          expanded.push({ topicId: t.topicId, contentId: res.content.contentId });
        }
        result = { expandedCount: expanded.length, expanded };
      } else {
        const alerts = ResearchPipelineService.runFreshnessAudit(triggeredBy);
        result = { freshnessAlertsCount: alerts.length, alerts };
      }

      sched.lastRunAt = new Date().toISOString();
      sched.lastStatus = 'success';
      sched.nextRunAt = KnowledgeRepository.computeNextRunForSchedule(sched);
      KnowledgeRepository.persist();

      KnowledgeRepository.addAuditLog({
        adminId: triggeredBy,
        action: 'SCHEDULE_EXECUTED',
        targetCollection: 'schedules',
        targetId: scheduleId,
        details: { cadence: sched.cadence, nextRunAt: sched.nextRunAt },
      });

      return { schedule: sched, result };
    } catch (err: any) {
      sched.lastRunAt = new Date().toISOString();
      sched.lastStatus = `error: ${err?.message || 'failed'}`;
      sched.nextRunAt = KnowledgeRepository.computeNextRunForSchedule(sched);
      KnowledgeRepository.persist();
      throw err;
    } finally {
      this.isExecuting = false;
    }
  }
}

export const ResearchScheduler = new ResearchSchedulerClass();

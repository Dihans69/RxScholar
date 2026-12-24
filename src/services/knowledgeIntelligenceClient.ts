import {
  ContentAuditOverview,
  KnowledgeExpansionTopic,
  ResearchIngestionJob,
  ContentVersionRecord,
  AutomatedResearchReport,
  VerifiedReferenceItem,
  ContentDepthLevel,
  ContentDepthEvaluation,
  TopicSubsectionAuditResult,
  ExpandedSubsectionResult,
} from '../types';
import type {
  ResearchPaperRecord,
  ResearchTopicRecord,
  EducationalContentRecord,
  ResearchUpdateRecord,
  SourceRegistryRecord,
  ResearchJobRecord,
  ContentVersionSnapshot,
  AdminAuditLogRecord,
  PubMedQueryConfig,
  AiBudgetConfig,
  AiUsageTracker,
  ScheduleTaskConfig,
  FreshnessAlertRecord,
  PipelinePolicyConfig,
  UserTopicNotificationRecord,
} from '../types/researchIntelligence';
import { adminAuthService } from './adminAuthService';

function getAdminHeaders(): HeadersInit {
  const token = adminAuthService.getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface KnowledgeOverviewPayload {
  metrics: {
    totalPapers: number;
    publishedPapers: number;
    pendingReviewPapers: number;
    verifiedPapers: number;
    totalTopics: number;
    averageCompleteness: number;
    totalEducationalModules: number;
    pendingUpdates: number;
    totalVersions: number;
    totalJobs: number;
    runningJobs: number;
    failedJobs: number;
    duplicatesDetectedTotal: number;
    openFreshnessAlerts: number;
    geminiConfigured: boolean;
    ncbiKeyConfigured: boolean;
    firestoreAdminConnected: boolean;
    papersByDiscipline: Array<{ discipline: string; count: number }>;
    verificationBreakdown: Array<{ status: string; count: number }>;
    topicCompletenessChart: Array<{ name: string; completeness: number; linkedPapers: number }>;
  };
  usageTracker: AiUsageTracker;
  budgetConfig: AiBudgetConfig;
  policies: PipelinePolicyConfig;
}

export class KnowledgeIntelligenceClient {
  // ====================================================
  // LEGACY / CURRICULUM AUDIT ENDPOINTS (PRESERVED)
  // ====================================================
  static async getContentAudit(): Promise<ContentAuditOverview | null> {
    try {
      const res = await fetch('/api/knowledge/audit');
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to fetch content audit:', err);
    }
    return null;
  }

  static async evaluateContentDepth(
    content: string,
    metadata?: { topicTitle?: string; subject?: string }
  ): Promise<ContentDepthEvaluation | null> {
    try {
      const res = await fetch('/api/knowledge/evaluate-depth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, metadata }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to evaluate content depth:', err);
    }
    return null;
  }

  static async identifyMissingSubsections(
    topicTitle: string,
    subject: string,
    existingContent?: string
  ): Promise<TopicSubsectionAuditResult | null> {
    try {
      const res = await fetch('/api/knowledge/missing-subsections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicTitle, subject, existingContent }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to identify missing subsections:', err);
    }
    return null;
  }

  static async expandMissingSubsection(
    topicTitle: string,
    subject: string,
    sectionKey: string,
    targetDepth: ContentDepthLevel = 'detailed'
  ): Promise<ExpandedSubsectionResult | null> {
    try {
      const res = await fetch('/api/knowledge/expand-subsection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicTitle, subject, sectionKey, targetDepth }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to expand missing subsection:', err);
    }
    return null;
  }

  static async expandTopic(
    title: string,
    subject: string,
    depth: ContentDepthLevel = 'detailed'
  ): Promise<Partial<KnowledgeExpansionTopic> | null> {
    try {
      const res = await fetch('/api/knowledge/expand-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, subject, depth }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to expand topic:', err);
    }
    return null;
  }

  static async runDiscoveryJob(
    query: string,
    source: 'pubmed' | 'crossref' | 'openalex' | 'pubchem' | 'fda' | 'who' = 'pubmed'
  ): Promise<ResearchIngestionJob | null> {
    try {
      const res = await fetch('/api/knowledge/discovery-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, source }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to run discovery job:', err);
    }
    return null;
  }

  static async validateDoi(doi: string): Promise<VerifiedReferenceItem | null> {
    try {
      const res = await fetch('/api/knowledge/validate-doi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doi }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (err) {
      console.warn('Failed to validate DOI:', err);
    }
    return null;
  }

  static async getJobs(): Promise<ResearchIngestionJob[]> {
    try {
      const res = await fetch('/api/knowledge/jobs');
      if (res.ok) {
        const json = await res.json();
        return json.data || [];
      }
    } catch {}
    return [];
  }

  static async getVersions(): Promise<ContentVersionRecord[]> {
    try {
      const res = await fetch('/api/knowledge/versions');
      if (res.ok) {
        const json = await res.json();
        return json.data || [];
      }
    } catch {}
    return [];
  }

  static async getReport(type: 'daily' | 'weekly' | 'monthly' = 'daily'): Promise<AutomatedResearchReport | null> {
    try {
      const res = await fetch(`/api/knowledge/report?type=${type}`);
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch {}
    return null;
  }

  // ====================================================
  // PUBLIC USER FEED & RESEARCH ENDPOINTS
  // ====================================================
  static async getPublicPapers(params?: {
    discipline?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: ResearchPaperRecord[]; total: number }> {
    const qs = new URLSearchParams();
    if (params?.discipline) qs.set('discipline', params.discipline);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
    const res = await fetch(`/api/knowledge/public/papers?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to fetch published papers');
    return { items: json.data || [], total: json.total || 0 };
  }

  static async getPublicTopics(): Promise<ResearchTopicRecord[]> {
    const res = await fetch('/api/knowledge/public/topics');
    const json = await res.json();
    if (!res.ok || !json.success) return [];
    return json.data || [];
  }

  static async getPublicTopicNotifications(): Promise<UserTopicNotificationRecord[]> {
    try {
      const res = await fetch('/api/knowledge/public/notifications');
      const json = await res.json();
      return json.success ? json.data || [] : [];
    } catch {
      return [];
    }
  }

  static async markPublicTopicNotificationRead(notificationId: string): Promise<void> {
    await fetch(`/api/knowledge/public/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'POST',
    }).catch(() => {});
  }

  static async recordPublicPaperInteraction(paperId: string, action: 'view' | 'bookmark'): Promise<void> {
    await fetch(`/api/knowledge/public/papers/${encodeURIComponent(paperId)}/interact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    }).catch(() => {});
  }

  // ====================================================
  // ADMIN KNOWLEDGE INTELLIGENCE V2 ENDPOINTS (RBAC)
  // ====================================================
  static async getOverview(): Promise<KnowledgeOverviewPayload> {
    const res = await fetch('/api/knowledge/v2/overview', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load overview');
    return json.data;
  }

  static async getV2Papers(filters?: {
    publicationStatus?: string;
    reviewStatus?: string;
    verificationStatus?: string;
    discipline?: string;
    search?: string;
  }): Promise<{ items: ResearchPaperRecord[]; total: number }> {
    const qs = new URLSearchParams();
    if (filters?.publicationStatus) qs.set('publicationStatus', filters.publicationStatus);
    if (filters?.reviewStatus) qs.set('reviewStatus', filters.reviewStatus);
    if (filters?.verificationStatus) qs.set('verificationStatus', filters.verificationStatus);
    if (filters?.discipline) qs.set('discipline', filters.discipline);
    if (filters?.search) qs.set('search', filters.search);
    const res = await fetch(`/api/knowledge/v2/papers?${qs.toString()}`, { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load papers');
    return { items: json.data || [], total: json.total || 0 };
  }

  static async reviewPaper(
    paperId: string,
    payload: {
      decision: 'approved' | 'rejected' | 'revision_requested';
      publishAction?: 'publish' | 'archive' | 'keep_draft';
      comments?: string;
      editedSummary?: string;
    }
  ): Promise<ResearchPaperRecord> {
    const res = await fetch(`/api/knowledge/v2/papers/${encodeURIComponent(paperId)}/review`, {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to review paper');
    return json.data;
  }

  static async revalidatePaper(paperId: string): Promise<{ paper: ResearchPaperRecord; validation: any }> {
    const res = await fetch(`/api/knowledge/v2/papers/${encodeURIComponent(paperId)}/validate`, {
      method: 'POST',
      headers: getAdminHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Citation validation failed');
    return json.data;
  }

  static async getV2Topics(): Promise<ResearchTopicRecord[]> {
    const res = await fetch('/api/knowledge/v2/topics', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load topics');
    return json.data || [];
  }

  static async saveV2Topic(topic: Partial<ResearchTopicRecord>): Promise<ResearchTopicRecord> {
    const res = await fetch('/api/knowledge/v2/topics', {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify(topic),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save topic');
    return json.data;
  }

  static async expandV2Topic(
    topicId: string,
    depth: 'basic' | 'detailed' | 'advanced' = 'detailed'
  ): Promise<{ content: EducationalContentRecord; version: ContentVersionSnapshot; update: ResearchUpdateRecord }> {
    const res = await fetch(`/api/knowledge/v2/topics/${encodeURIComponent(topicId)}/expand`, {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify({ depth }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Topic expansion failed');
    return json.data;
  }

  static async getV2EducationalContent(): Promise<EducationalContentRecord[]> {
    const res = await fetch('/api/knowledge/v2/educational-content', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load educational content');
    return json.data || [];
  }

  static async getV2Updates(): Promise<ResearchUpdateRecord[]> {
    const res = await fetch('/api/knowledge/v2/updates', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load research updates');
    return json.data || [];
  }

  static async reviewUpdate(
    updateId: string,
    decision: 'approved' | 'rejected' | 'revision_requested',
    comments?: string
  ): Promise<ResearchUpdateRecord> {
    const res = await fetch(`/api/knowledge/v2/updates/${encodeURIComponent(updateId)}/review`, {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify({ decision, comments }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to review update');
    return json.data;
  }

  static async getSources(): Promise<SourceRegistryRecord[]> {
    const res = await fetch('/api/knowledge/v2/sources', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load sources');
    return json.data || [];
  }

  static async updateSource(sourceId: string, patch: Partial<SourceRegistryRecord>): Promise<SourceRegistryRecord> {
    const res = await fetch(`/api/knowledge/v2/sources/${encodeURIComponent(sourceId)}`, {
      method: 'PUT',
      headers: getAdminHeaders(),
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update source');
    return json.data;
  }

  static async testSource(sourceId: string): Promise<{ ok: boolean; status: number; latencyMs: number; error?: string }> {
    const res = await fetch(`/api/knowledge/v2/sources/${encodeURIComponent(sourceId)}/test`, {
      method: 'POST',
      headers: getAdminHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Source test failed');
    return json.data;
  }

  static async getPubMedQueries(): Promise<PubMedQueryConfig[]> {
    const res = await fetch('/api/knowledge/v2/queries', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load queries');
    return json.data || [];
  }

  static async savePubMedQuery(queryObj: Partial<PubMedQueryConfig>): Promise<PubMedQueryConfig> {
    const isUpdate = Boolean(queryObj.queryId);
    const url = isUpdate
      ? `/api/knowledge/v2/queries/${encodeURIComponent(queryObj.queryId!)}`
      : '/api/knowledge/v2/queries';
    const res = await fetch(url, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify(queryObj),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save query');
    return json.data;
  }

  static async deletePubMedQuery(queryId: string): Promise<boolean> {
    const res = await fetch(`/api/knowledge/v2/queries/${encodeURIComponent(queryId)}`, {
      method: 'DELETE',
      headers: getAdminHeaders(),
    });
    const json = await res.json();
    return Boolean(json.success);
  }

  static async testPubMedQuery(params: { queryString: string; maxResults?: number; minYear?: number }) {
    const res = await fetch('/api/knowledge/v2/queries/test-pubmed', {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'PubMed test query failed');
    return json.data as { totalCount: number; pmids: string[]; queryTranslation?: string; articles: any[] };
  }

  static async getV2Jobs(): Promise<ResearchJobRecord[]> {
    const res = await fetch('/api/knowledge/v2/jobs', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load jobs');
    return json.data || [];
  }

  static async triggerDiscovery(params: {
    query: string;
    discipline?: string;
    maxResults?: number;
    minYear?: number;
    useAiEnrichment?: boolean;
  }): Promise<ResearchJobRecord> {
    const res = await fetch('/api/knowledge/v2/jobs/discover', {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Discovery failed');
    return json.data;
  }

  static async controlJob(jobId: string, action: 'pause' | 'stop' | 'resume' | 'retry'): Promise<ResearchJobRecord> {
    const res = await fetch(`/api/knowledge/v2/jobs/${encodeURIComponent(jobId)}/control`, {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Job control failed');
    return json.data;
  }

  static async getV2Versions(contentId?: string): Promise<ContentVersionSnapshot[]> {
    const qs = contentId ? `?contentId=${encodeURIComponent(contentId)}` : '';
    const res = await fetch(`/api/knowledge/v2/versions${qs}`, { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load versions');
    return json.data || [];
  }

  static async actionVersion(versionId: string, action: 'approve' | 'reject' | 'restore'): Promise<ContentVersionSnapshot> {
    const res = await fetch(`/api/knowledge/v2/versions/${encodeURIComponent(versionId)}/action`, {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Version action failed');
    return json.data;
  }

  static async getFreshnessAlerts(): Promise<FreshnessAlertRecord[]> {
    const res = await fetch('/api/knowledge/v2/freshness', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load freshness alerts');
    return json.data || [];
  }

  static async runFreshnessAudit(): Promise<FreshnessAlertRecord[]> {
    const res = await fetch('/api/knowledge/v2/freshness/run', {
      method: 'POST',
      headers: getAdminHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Freshness audit failed');
    return json.data || [];
  }

  static async getSchedules(): Promise<ScheduleTaskConfig[]> {
    const res = await fetch('/api/knowledge/v2/schedules', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load schedules');
    return json.data || [];
  }

  static async updateSchedule(scheduleId: string, patch: Partial<ScheduleTaskConfig>): Promise<ScheduleTaskConfig> {
    const res = await fetch(`/api/knowledge/v2/schedules/${encodeURIComponent(scheduleId)}`, {
      method: 'PUT',
      headers: getAdminHeaders(),
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update schedule');
    return json.data;
  }

  static async runScheduleNow(scheduleId: string): Promise<any> {
    const res = await fetch(`/api/knowledge/v2/schedules/${encodeURIComponent(scheduleId)}/run`, {
      method: 'POST',
      headers: getAdminHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Schedule execution failed');
    return json.data;
  }

  static async getPolicies(): Promise<PipelinePolicyConfig> {
    const res = await fetch('/api/knowledge/v2/policies', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load policies');
    return json.data;
  }

  static async updatePolicies(patch: Partial<PipelinePolicyConfig>): Promise<PipelinePolicyConfig> {
    const res = await fetch('/api/knowledge/v2/policies', {
      method: 'PUT',
      headers: getAdminHeaders(),
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update policies');
    return json.data;
  }

  static async getBudget(): Promise<{ budgetConfig: AiBudgetConfig; usageTracker: AiUsageTracker; geminiConfigured: boolean }> {
    const res = await fetch('/api/knowledge/v2/budget', { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load budget settings');
    return json.data;
  }

  static async updateBudget(patch: Partial<AiBudgetConfig>): Promise<{ budgetConfig: AiBudgetConfig; usageTracker: AiUsageTracker }> {
    const res = await fetch('/api/knowledge/v2/budget', {
      method: 'PUT',
      headers: getAdminHeaders(),
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update budget');
    return json.data;
  }

  static async resetBudgetPause(): Promise<AiUsageTracker> {
    const res = await fetch('/api/knowledge/v2/budget/reset-pause', {
      method: 'POST',
      headers: getAdminHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to reset budget pause');
    return json.data;
  }

  static async getAuditLogs(limit = 100): Promise<AdminAuditLogRecord[]> {
    const res = await fetch(`/api/knowledge/v2/audit-logs?limit=${limit}`, { headers: getAdminHeaders() });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load audit logs');
    return json.data || [];
  }

  static async runAiAction(action: string, payload: Record<string, any>): Promise<any> {
    const res = await fetch('/api/knowledge/v2/ai/action', {
      method: 'POST',
      headers: getAdminHeaders(),
      body: JSON.stringify({ action, payload }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'AI action failed');
    return json.data;
  }
}

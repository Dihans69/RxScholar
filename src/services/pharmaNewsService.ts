import { auth } from '../firebase/config';
import type {
  PharmaNewsAIExplainer,
  PharmaNewsAISummary,
  PharmaNewsArticle,
  PharmaNewsAuditLog,
  PharmaNewsComparisonResult,
  PharmaNewsCorrection,
  PharmaNewsDashboardPayload,
  PharmaNewsDigestJob,
  PharmaNewsDuplicate,
  PharmaNewsIngestionJob,
  PharmaNewsProcessingLog,
  PharmaNewsResearchImpactResult,
  PharmaNewsSettings,
  PharmaNewsSource,
  PharmaNewsSubscription,
  PharmaNewsVersion,
  PharmaSafetyAlertRecord,
  PublicationStatus,
  VerificationStatus,
} from '../types/pharmaNews';

export interface PharmaNewsPermissions {
  managePharmaNews: boolean;
  approvePharmaNews: boolean;
  managePharmaNewsSettings: boolean;
}

export interface PharmaNewsDashboardResponse extends PharmaNewsDashboardPayload {
  success: boolean;
  permissions: PharmaNewsPermissions;
}

export interface PharmaNewsArticleDetailResponse {
  success: boolean;
  article: PharmaNewsArticle;
  versions: PharmaNewsVersion[];
  corrections: PharmaNewsCorrection[];
}

export interface PharmaNewsAdminOverviewResponse {
  success: boolean;
  articles: PharmaNewsArticle[];
  safetyAlerts: PharmaSafetyAlertRecord[];
  sources: PharmaNewsSource[];
  ingestionJobs: PharmaNewsIngestionJob[];
  processingLogs: PharmaNewsProcessingLog[];
  duplicates: PharmaNewsDuplicate[];
  corrections: PharmaNewsCorrection[];
  digestJobs: PharmaNewsDigestJob[];
  settings: PharmaNewsSettings;
  auditLogs: PharmaNewsAuditLog[];
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Allow public read endpoints to proceed without token
    }
  }
  return headers;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(url, {
    ...init,
    headers: { ...headers, ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const PharmaNewsService = {
  getDashboard(): Promise<PharmaNewsDashboardResponse> {
    return reqJson('/api/pharma-news/dashboard');
  },

  search(params: {
    q?: string;
    category?: string;
    region?: string;
    officialOnly?: boolean;
    sort?: 'latest' | 'important';
  }): Promise<{ success: boolean; count: number; items: PharmaNewsArticle[] }> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.region && params.region !== 'All') qs.set('region', params.region);
    if (params.officialOnly) qs.set('officialOnly', 'true');
    if (params.sort) qs.set('sort', params.sort);
    return reqJson(`/api/pharma-news/search?${qs.toString()}`);
  },

  getArticleDetail(id: string): Promise<PharmaNewsArticleDetailResponse> {
    return reqJson(`/api/pharma-news/articles/${encodeURIComponent(id)}`);
  },

  sync(sourceIds?: string[]): Promise<{ success: boolean; job: PharmaNewsIngestionJob }> {
    return reqJson('/api/pharma-news/sync', {
      method: 'POST',
      body: JSON.stringify(sourceIds ? { sourceIds } : {}),
    });
  },

  toggleBookmark(articleId: string): Promise<{ success: boolean; bookmarkedIds: string[] }> {
    return reqJson('/api/pharma-news/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify({ articleId }),
    });
  },

  updateSubscription(
    patch: Partial<PharmaNewsSubscription>
  ): Promise<{ success: boolean; subscription: PharmaNewsSubscription }> {
    return reqJson('/api/pharma-news/subscriptions', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  markNotificationRead(notificationId: string | 'ALL'): Promise<{ success: boolean }> {
    return reqJson('/api/pharma-news/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ notificationId }),
    });
  },

  reportIssue(
    articleId: string,
    description: string
  ): Promise<{ success: boolean; correction: PharmaNewsCorrection }> {
    return reqJson('/api/pharma-news/reports', {
      method: 'POST',
      body: JSON.stringify({ articleId, description }),
    });
  },

  // ---- AI News Intelligence ----
  aiSummarize(articleId: string): Promise<{ success: boolean; summary: PharmaNewsAISummary }> {
    return reqJson('/api/pharma-news/ai/summarize', {
      method: 'POST',
      body: JSON.stringify({ articleId }),
    });
  },

  aiExplain(
    articleId: string,
    level: 'Beginner' | 'Pharmacy Student' | 'Researcher / Professional'
  ): Promise<{ success: boolean; result: PharmaNewsAIExplainer }> {
    return reqJson('/api/pharma-news/ai/explain', {
      method: 'POST',
      body: JSON.stringify({ articleId, level }),
    });
  },

  aiCompare(
    articleIds: string[]
  ): Promise<{ success: boolean; result: PharmaNewsComparisonResult }> {
    return reqJson('/api/pharma-news/ai/compare', {
      method: 'POST',
      body: JSON.stringify({ articleIds }),
    });
  },

  aiAnalyzeImpact(
    articleId: string
  ): Promise<{ success: boolean; result: PharmaNewsResearchImpactResult }> {
    return reqJson('/api/pharma-news/ai/impact', {
      method: 'POST',
      body: JSON.stringify({ articleId }),
    });
  },

  // ---- Admin Editorial & Configuration ----
  getAdminOverview(): Promise<PharmaNewsAdminOverviewResponse> {
    return reqJson('/api/pharma-news/admin/overview');
  },

  createManualArticle(
    payload: Partial<PharmaNewsArticle> & {
      headline: string;
      summary: string;
      originalUrl: string;
      sourceName: string;
    }
  ): Promise<{ success: boolean; article: PharmaNewsArticle }> {
    return reqJson('/api/pharma-news/admin/articles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateArticleStatus(
    id: string,
    publicationStatus: PublicationStatus,
    verificationStatus?: VerificationStatus
  ): Promise<{ success: boolean; article: PharmaNewsArticle }> {
    return reqJson(`/api/pharma-news/admin/articles/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ publicationStatus, verificationStatus }),
    });
  },

  deleteArticle(id: string): Promise<{ success: boolean }> {
    return reqJson(`/api/pharma-news/admin/articles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createCorrection(payload: {
    articleId: string;
    correctionType: 'Correction' | 'Retraction' | 'Source Flag' | 'User Report';
    description: string;
  }): Promise<{ success: boolean; correction: PharmaNewsCorrection }> {
    return reqJson('/api/pharma-news/admin/corrections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSource(
    id: string,
    patch: Partial<Pick<PharmaNewsSource, 'enabled' | 'priority' | 'endpointUrl' | 'statusNote'>>
  ): Promise<{ success: boolean; source: PharmaNewsSource }> {
    return reqJson(`/api/pharma-news/admin/sources/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  updateSettings(
    patch: Partial<PharmaNewsSettings>
  ): Promise<{ success: boolean; settings: PharmaNewsSettings }> {
    return reqJson('/api/pharma-news/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  generateDigest(kind: 'daily' | 'weekly'): Promise<{ success: boolean; digest: PharmaNewsDigestJob }> {
    return reqJson('/api/pharma-news/admin/digests', {
      method: 'POST',
      body: JSON.stringify({ kind }),
    });
  },

  resolveDuplicate(id: string): Promise<{ success: boolean }> {
    return reqJson(`/api/pharma-news/admin/duplicates/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
    });
  },

  retryJob(id: string): Promise<{ success: boolean; job: PharmaNewsIngestionJob }> {
    return reqJson(`/api/pharma-news/admin/jobs/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
    });
  },

  // ---- Browser Notification Opt-In (Honest Client-Only Capability) ----
  async requestBrowserNotificationPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    try {
      const permission = await Notification.requestPermission();
      return permission === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  },
};

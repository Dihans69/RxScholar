import { auth } from '../firebase/config';
import type {
  SSTAcceptanceCriterion,
  SSTAIResponse,
  SSTAITaskType,
  SSTAnalysisRecord,
  SSTAuditLogEntry,
  SSTBootstrapPayload,
  SSTInstrumentConfig,
  SSTMethodRecord,
  SSTReviewStatus,
  SSTSettings,
} from '../types/hplcSst';

export interface SSTPermissions {
  canManageMethods: boolean;
  canApproveCriteria: boolean;
  canReviewAnalyses: boolean;
  canManageSettings: boolean;
  canViewAuditLogs: boolean;
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Allow public endpoints gracefully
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

export const HplcSstService = {
  bootstrap() {
    return reqJson<{ success: true; permissions: SSTPermissions } & SSTBootstrapPayload>(
      '/api/sst/bootstrap'
    );
  },

  listMethods() {
    return reqJson<{ success: true; methods: SSTMethodRecord[] }>('/api/sst/methods');
  },

  createMethod(payload: Partial<SSTMethodRecord>) {
    return reqJson<{ success: true; method: SSTMethodRecord }>('/api/sst/methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMethod(id: string, patch: Partial<SSTMethodRecord>) {
    return reqJson<{ success: true; method: SSTMethodRecord }>(
      `/api/sst/methods/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  approveMethod(id: string) {
    return reqJson<{ success: true; method: SSTMethodRecord }>(
      `/api/sst/methods/${encodeURIComponent(id)}/approve`,
      { method: 'POST' }
    );
  },

  addCriterion(
    methodDocId: string,
    criterion: Omit<SSTAcceptanceCriterion, 'id' | 'methodId' | 'methodVersion' | 'approvalStatus' | 'version' | 'approvedBy' | 'approvedAt'>
  ) {
    return reqJson<{ success: true; criterion: SSTAcceptanceCriterion }>(
      `/api/sst/methods/${encodeURIComponent(methodDocId)}/criteria`,
      {
        method: 'POST',
        body: JSON.stringify(criterion),
      }
    );
  },

  approveCriterion(criterionId: string) {
    return reqJson<{ success: true; criterion: SSTAcceptanceCriterion }>(
      `/api/sst/criteria/${encodeURIComponent(criterionId)}/approve`,
      { method: 'POST' }
    );
  },

  saveInstrument(inst: SSTInstrumentConfig) {
    return reqJson<{ success: true; instrument: SSTInstrumentConfig }>('/api/sst/instruments', {
      method: 'POST',
      body: JSON.stringify(inst),
    });
  },

  createAnalysis(payload: Partial<SSTAnalysisRecord>) {
    return reqJson<{ success: true; analysis: SSTAnalysisRecord }>('/api/sst/analyses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAnalysis(id: string, patch: Partial<SSTAnalysisRecord>) {
    return reqJson<{ success: true; analysis: SSTAnalysisRecord }>(
      `/api/sst/analyses/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
  },

  evaluateAnalysis(id: string) {
    return reqJson<{ success: true; analysis: SSTAnalysisRecord }>(
      `/api/sst/analyses/${encodeURIComponent(id)}/evaluate`,
      { method: 'POST' }
    );
  },

  submitForReview(id: string) {
    return reqJson<{ success: true; analysis: SSTAnalysisRecord }>(
      `/api/sst/analyses/${encodeURIComponent(id)}/submit-review`,
      { method: 'POST' }
    );
  },

  recordReview(id: string, decision: SSTReviewStatus, comments: string) {
    return reqJson<{ success: true; analysis: SSTAnalysisRecord }>(
      `/api/sst/analyses/${encodeURIComponent(id)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, comments }),
      }
    );
  },

  deleteAnalysis(id: string) {
    return reqJson<{ success: true; deleted: boolean }>(
      `/api/sst/analyses/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  askAI(params: { taskType: SSTAITaskType; prompt: string; context?: string }) {
    return reqJson<{ success: true; quota: { used: number; limit: number } } & SSTAIResponse>(
      '/api/sst/ai/assist',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
  },

  listAuditLogs() {
    return reqJson<{ success: true; logs: SSTAuditLogEntry[] }>('/api/sst/audit-logs');
  },

  updateSettings(patch: Partial<SSTSettings>) {
    return reqJson<{ success: true; settings: SSTSettings }>('/api/sst/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};

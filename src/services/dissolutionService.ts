import { auth } from '../firebase/config';
import type {
  DissolutionAcceptanceCriterion,
  DissolutionAITaskType,
  DissolutionAIResponse,
  DissolutionAuditLogEntry,
  DissolutionBootstrapPayload,
  DissolutionEvaluationRecord,
  DissolutionExperimentRecord,
  DissolutionKineticRecord,
  DissolutionMethodRecord,
  DissolutionReviewStatus,
  DissolutionSettings,
  IVRTIVPTStudyRecord,
  SimilarityF2Result,
} from '../types/dissolution';

export interface DissolutionPermissions {
  manageDissolutionMethods: boolean;
  approveDissolutionCriteria: boolean;
  reviewDissolutionAnalyses: boolean;
  manageDissolutionSettings: boolean;
  viewAuditLogs: boolean;
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Allow public bootstrap gracefully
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

export const DissolutionService = {
  bootstrap() {
    return reqJson<
      { success: true; permissions: DissolutionPermissions } & DissolutionBootstrapPayload
    >('/api/dissolution/bootstrap');
  },

  // --- Methods ---
  saveMethod(payload: Partial<DissolutionMethodRecord>) {
    return reqJson<{ success: true; method: DissolutionMethodRecord }>('/api/dissolution/methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  approveMethod(id: string, status: 'Approved' | 'Archived' | 'Draft' = 'Approved') {
    return reqJson<{ success: true; method: DissolutionMethodRecord }>(
      `/api/dissolution/methods/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({ status }) }
    );
  },

  // --- Experiments ---
  listExperiments() {
    return reqJson<{ success: true; experiments: DissolutionExperimentRecord[] }>(
      '/api/dissolution/experiments'
    );
  },
  createExperiment(payload: {
    experiment: Partial<DissolutionExperimentRecord>;
    rawTextContent?: string;
    originalFilename?: string;
  }) {
    return reqJson<{ success: true; experiment: DissolutionExperimentRecord }>(
      '/api/dissolution/experiments',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  updateExperiment(
    id: string,
    payload: {
      patch: Partial<DissolutionExperimentRecord>;
      rawTextContent?: string;
      originalFilename?: string;
    }
  ) {
    return reqJson<{ success: true; experiment: DissolutionExperimentRecord }>(
      `/api/dissolution/experiments/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    );
  },
  deleteExperiment(id: string) {
    return reqJson<{ success: true }>(`/api/dissolution/experiments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // --- Criteria & Evaluation ---
  createCriterion(payload: Partial<DissolutionAcceptanceCriterion>) {
    return reqJson<{ success: true; criterion: DissolutionAcceptanceCriterion }>(
      '/api/dissolution/criteria',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  approveCriterion(id: string) {
    return reqJson<{ success: true; criterion: DissolutionAcceptanceCriterion }>(
      `/api/dissolution/criteria/${encodeURIComponent(id)}/approve`,
      { method: 'POST' }
    );
  },
  evaluateExperiment(experimentId: string, criterionId: string) {
    return reqJson<{ success: true; evaluation: DissolutionEvaluationRecord }>(
      '/api/dissolution/evaluations',
      { method: 'POST', body: JSON.stringify({ experimentId, criterionId }) }
    );
  },
  reviewEvaluation(id: string, decision: DissolutionReviewStatus, notes: string) {
    return reqJson<{ success: true; evaluation: DissolutionEvaluationRecord }>(
      `/api/dissolution/evaluations/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, notes }) }
    );
  },

  // --- f2 Comparison ---
  computeF2(refExpId: string, testExpId: string) {
    return reqJson<{ success: true; result: SimilarityF2Result }>(
      '/api/dissolution/f2-compare',
      { method: 'POST', body: JSON.stringify({ refExpId, testExpId }) }
    );
  },

  // --- Kinetics ---
  saveKinetics(payload: {
    experimentId: string;
    geometry: DissolutionKineticRecord['geometry'];
    kpMaxFraction?: number;
  }) {
    return reqJson<{ success: true; record: DissolutionKineticRecord }>(
      '/api/dissolution/kinetics',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  // --- IVRT / IVPT ---
  saveIvrtIvptStudy(payload: Partial<IVRTIVPTStudyRecord> & { studyType: 'IVRT' | 'IVPT' }) {
    return reqJson<{ success: true; study: IVRTIVPTStudyRecord }>(
      '/api/dissolution/ivrt-ivpt',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  // --- AI Assistant ---
  aiAssist(payload: { taskType: DissolutionAITaskType; prompt: string; context?: string }) {
    return reqJson<{
      success: true;
      response: DissolutionAIResponse;
      quota: { used: number; limit: number };
    }>('/api/dissolution/ai/assist', { method: 'POST', body: JSON.stringify(payload) });
  },

  // --- Audit & Settings ---
  listAuditLogs() {
    return reqJson<{ success: true; auditLogs: DissolutionAuditLogEntry[] }>(
      '/api/dissolution/audit-logs'
    );
  },
  updateSettings(patch: Partial<DissolutionSettings>) {
    return reqJson<{ success: true; settings: DissolutionSettings }>(
      '/api/dissolution/admin/settings',
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },
};

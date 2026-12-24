import { auth } from '../firebase/config';
import type {
  PharmaSuiteAIResponse,
  PharmaSuiteAuditLog,
  PharmaSuiteBootstrapPayload,
  PharmaSuiteSettings,
  SuiteApprovalStatus,
} from '../types/pharmaSuite';

export interface PharmaSuitePermissions {
  managePharmaSuiteContent: boolean;
  reviewPharmaSuiteRecords: boolean;
  approvePharmaSuiteRecords: boolean;
  managePharmaSuiteSettings: boolean;
  viewAuditLogs: boolean;
}

export type SuiteCollectionName =
  | 'formulationProjects'
  | 'preformulationStudies'
  | 'stabilityStudies'
  | 'validationStudies'
  | 'qcTests'
  | 'qaRecords'
  | 'manufacturingStudies'
  | 'nanoFormulations'
  | 'pkStudies'
  | 'researchProjects';

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Allow public bootstrap
    }
  }
  return headers;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(url, { ...init, headers: { ...headers, ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const PharmaSuiteService = {
  bootstrap() {
    return reqJson<{ success: true; permissions: PharmaSuitePermissions } & PharmaSuiteBootstrapPayload>(
      '/api/pharma-suite/bootstrap'
    );
  },
  create<T = any>(collection: SuiteCollectionName, payload: Record<string, any>) {
    return reqJson<{ success: true; record: T }>(`/api/pharma-suite/${collection}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  update<T = any>(collection: SuiteCollectionName, id: string, patch: Record<string, any>) {
    return reqJson<{ success: true; record: T }>(`/api/pharma-suite/${collection}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  approve<T = any>(collection: SuiteCollectionName, id: string, status: SuiteApprovalStatus = 'Approved') {
    return reqJson<{ success: true; record: T }>(`/api/pharma-suite/${collection}/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
  },
  remove(collection: SuiteCollectionName, id: string) {
    return reqJson<{ success: true }>(`/api/pharma-suite/${collection}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  aiAssist(payload: { moduleId: string; prompt: string; context?: string }) {
    return reqJson<{ success: true; response: PharmaSuiteAIResponse; quota: { used: number; limit: number } }>(
      '/api/pharma-suite/ai/assist',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  listAuditLogs() {
    return reqJson<{ success: true; auditLogs: PharmaSuiteAuditLog[] }>('/api/pharma-suite/audit-logs');
  },
  updateSettings(patch: Partial<PharmaSuiteSettings>) {
    return reqJson<{ success: true; settings: PharmaSuiteSettings }>('/api/pharma-suite/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};

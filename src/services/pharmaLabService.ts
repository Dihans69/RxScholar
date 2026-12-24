import { auth } from '../firebase/config';
import type {
  PharmaCalcHistoryEntry,
  PharmaCalcResult,
  PharmaLabAIResponse,
  PharmaLabAITaskType,
  PharmaLabBootstrapPayload,
  PharmaLabCategory,
  PharmaLabInstrumentRecord,
  PharmaLabSectionId,
  PharmaLabSettings,
  PharmaLabStatus,
  PharmaLabTopic,
  PharmaNotebookEntry,
  PharmaUserProgress,
} from '../types/pharmaLab';

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Allow public endpoints to proceed without bearer token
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

export const PharmaLabService = {
  bootstrap(admin = false) {
    return reqJson<{ success: true } & PharmaLabBootstrapPayload>(
      `/api/pharma-lab/bootstrap${admin ? '?admin=1' : ''}`
    );
  },

  search(q: string) {
    return reqJson<{
      success: true;
      topics: PharmaLabTopic[];
      instruments: PharmaLabInstrumentRecord[];
      calculators: Array<{ id: string; title: string; category: string; shortDescription: string }>;
    }>(`/api/pharma-lab/search?q=${encodeURIComponent(q)}`);
  },

  calculate(calculatorId: string, inputs: Record<string, string | number>, saveToHistory = false, label?: string) {
    return reqJson<{ success: true; result: PharmaCalcResult; savedRecord: PharmaCalcHistoryEntry | null }>(
      '/api/pharma-lab/calculate',
      {
        method: 'POST',
        body: JSON.stringify({ calculatorId, inputs, saveToHistory, label }),
      }
    );
  },

  listHistory() {
    return reqJson<{ success: true; items: PharmaCalcHistoryEntry[] }>('/api/pharma-lab/history');
  },

  deleteHistory(id: string) {
    return reqJson<{ success: true; deleted: boolean }>(`/api/pharma-lab/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listNotebook() {
    return reqJson<{ success: true; entries: PharmaNotebookEntry[] }>('/api/pharma-lab/notebook');
  },

  createNotebookEntry(payload: Partial<PharmaNotebookEntry>) {
    return reqJson<{ success: true; entry: PharmaNotebookEntry }>('/api/pharma-lab/notebook', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateNotebookEntry(id: string, payload: Partial<PharmaNotebookEntry> & { changeSummary?: string }) {
    return reqJson<{ success: true; entry: PharmaNotebookEntry }>(
      `/api/pharma-lab/notebook/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },

  deleteNotebookEntry(id: string) {
    return reqJson<{ success: true; deleted: boolean }>(`/api/pharma-lab/notebook/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  updateProgress(action: {
    toggleCompleteTopicId?: string;
    toggleBookmarkTopicId?: string;
    toggleBookmarkInstrumentId?: string;
    recentTool?: { id: string; title: string; section: PharmaLabSectionId };
  }) {
    return reqJson<{ success: true; progress: PharmaUserProgress }>('/api/pharma-lab/progress', {
      method: 'POST',
      body: JSON.stringify(action),
    });
  },

  askAI(params: { taskType: PharmaLabAITaskType; prompt: string; context?: string; level?: string }) {
    return reqJson<{ success: true; response: PharmaLabAIResponse; quota: { used: number; limit: number } }>(
      '/api/pharma-lab/ai/assist',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
  },

  // --- Admin ---
  adminOverview() {
    return reqJson<{ success: true } & PharmaLabBootstrapPayload>('/api/pharma-lab/admin/overview');
  },

  adminUpdateCategory(id: string, patch: Partial<PharmaLabCategory>) {
    return reqJson<{ success: true; category: PharmaLabCategory }>(
      `/api/pharma-lab/admin/categories/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  adminUpdateTopicStatus(id: string, status: PharmaLabStatus, membershipTier?: 'free' | 'pro') {
    return reqJson<{ success: true; topic: PharmaLabTopic }>(
      `/api/pharma-lab/admin/topics/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, membershipTier }),
      }
    );
  },

  adminUpdateInstrumentStatus(id: string, status: PharmaLabStatus, membershipTier?: 'free' | 'pro') {
    return reqJson<{ success: true; instrument: PharmaLabInstrumentRecord }>(
      `/api/pharma-lab/admin/instruments/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, membershipTier }),
      }
    );
  },

  adminUpdateSettings(patch: Partial<PharmaLabSettings>) {
    return reqJson<{ success: true; settings: PharmaLabSettings }>('/api/pharma-lab/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};

export function triggerFileDownload(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

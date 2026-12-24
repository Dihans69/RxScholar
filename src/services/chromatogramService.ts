import { auth } from '../firebase/config';
import type {
  ChromatogramAIResponse,
  ChromatogramAITaskType,
  ChromatogramAnalysisRecord,
  ChromatogramAuditLogEntry,
  ChromatogramBootstrapPayload,
  ChromatogramMetadata,
  ChromatogramOriginalFileRef,
  ChromatogramReferenceStandard,
  ChromatogramReviewStatus,
  ChromatogramSettings,
  ChromatogramSSTTransferRecord,
  ChromatogramValidationReport,
  PeakDetectionConfig,
  SignalPoint,
  SignalProcessingConfig,
} from '../types/chromatogram';

export interface ChromatogramPermissions {
  canManageContent: boolean;
  canReview: boolean;
  canTransferSST: boolean;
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

export const ChromatogramService = {
  bootstrap() {
    return reqJson<
      { success: true; permissions: ChromatogramPermissions } & ChromatogramBootstrapPayload
    >('/api/chromatogram/bootstrap');
  },

  getAnalysis(id: string) {
    return reqJson<{ success: true; analysis: ChromatogramAnalysisRecord }>(
      `/api/chromatogram/analyses/${encodeURIComponent(id)}`
    );
  },

  createAnalysis(payload: {
    title: string;
    metadata: ChromatogramMetadata;
    rawPoints: SignalPoint[];
    validationReport: ChromatogramValidationReport;
    originalFileInfo: {
      originalFilename: string;
      mimeType: string;
      format: ChromatogramOriginalFileRef['format'];
      timeColumn: string;
      responseColumn: string;
      rawTextContent?: string;
    };
    processingConfig?: Partial<SignalProcessingConfig>;
    detectionConfig?: Partial<PeakDetectionConfig>;
    isSimulation?: boolean;
  }) {
    return reqJson<{ success: true; analysis: ChromatogramAnalysisRecord }>(
      '/api/chromatogram/analyses',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  reprocess(
    id: string,
    payload: {
      processingConfig: SignalProcessingConfig;
      detectionConfig: PeakDetectionConfig;
      note?: string;
      metadataPatch?: Partial<ChromatogramMetadata>;
    }
  ) {
    return reqJson<{ success: true; analysis: ChromatogramAnalysisRecord }>(
      `/api/chromatogram/analyses/${encodeURIComponent(id)}/process`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  mutatePeaks(id: string, mutation: Record<string, unknown>) {
    return reqJson<{ success: true; analysis: ChromatogramAnalysisRecord }>(
      `/api/chromatogram/analyses/${encodeURIComponent(id)}/peaks`,
      { method: 'PUT', body: JSON.stringify({ mutation }) }
    );
  },

  identifyPeaks(
    id: string,
    standards: ChromatogramReferenceStandard[],
    referencePeakRtMin?: number | null
  ) {
    return reqJson<{ success: true; analysis: ChromatogramAnalysisRecord }>(
      `/api/chromatogram/analyses/${encodeURIComponent(id)}/identify`,
      {
        method: 'POST',
        body: JSON.stringify({ standards, referencePeakRtMin }),
      }
    );
  },

  reviewAnalysis(id: string, decision: ChromatogramReviewStatus, notes?: string) {
    return reqJson<{ success: true; analysis: ChromatogramAnalysisRecord }>(
      `/api/chromatogram/analyses/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, notes }) }
    );
  },

  transferToSST(payload: {
    selections: Array<{ chromatogramId: string; peakId: string }>;
    targetMode: 'create' | 'append';
    targetSstAnalysisId?: string;
    newSstTitle?: string;
    productName?: string;
    analyteName?: string;
    methodId?: string;
    notes?: string;
  }) {
    return reqJson<{
      success: true;
      transfer: ChromatogramSSTTransferRecord;
      sstAnalysis: any;
    }>('/api/chromatogram/sst-transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  aiAssist(payload: {
    taskType: ChromatogramAITaskType;
    prompt: string;
    context?: string;
  }) {
    return reqJson<{
      success: true;
      response: ChromatogramAIResponse;
      quota: { used: number; limit: number };
    }>('/api/chromatogram/ai/assist', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAuditLogs() {
    return reqJson<{ success: true; auditLogs: ChromatogramAuditLogEntry[] }>(
      '/api/chromatogram/audit-logs'
    );
  },

  updateSettings(patch: Partial<ChromatogramSettings>) {
    return reqJson<{ success: true; settings: ChromatogramSettings }>(
      '/api/chromatogram/admin/settings',
      { method: 'PATCH', body: JSON.stringify(patch) }
    );
  },

  deleteAnalysis(id: string, hard = false) {
    return reqJson<{ success: true }>(
      `/api/chromatogram/analyses/${encodeURIComponent(id)}${hard ? '?hard=true' : ''}`,
      { method: 'DELETE' }
    );
  },
};

import { auth } from '../firebase/config';
import type {
  CalibrationPoint,
  CalibrationResult,
  GCChromatogramRecord,
  GCCalibrationRecord,
  GCInjectionRow,
  GCInjectionSequenceRecord,
  GCMethodRecord,
  GCSSTAnalysisRecord,
  GCSSTCriterion,
  HPTLCCalibrationRecord,
  HPTLCDensitogramRecord,
  HPTLCMethodRecord,
  HPTLCPlateRecord,
  HPTLCSSTAnalysisRecord,
  HPTLCSSTCriterion,
  Phase4AIResponse,
  Phase4AITaskType,
  Phase4AuditLogEntry,
  Phase4BootstrapPayload,
  Phase4Settings,
  ReviewStatus,
} from '../types/gcHptlc';
import type {
  ChromatogramMetadata,
  ChromatogramValidationReport,
  PeakDetectionConfig,
  SignalPoint,
  SignalProcessingConfig,
} from '../types/chromatogram';

export interface Phase4Permissions {
  manageGCMethods: boolean;
  approveGCCriteria: boolean;
  reviewGCAnalyses: boolean;
  manageHPTLCMethods: boolean;
  approveHPTLCCriteria: boolean;
  reviewHPTLCAnalyses: boolean;
  managePhase4Settings: boolean;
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

export const GcHptlcService = {
  bootstrap() {
    return reqJson<
      { success: true; permissions: Phase4Permissions } & Phase4BootstrapPayload
    >('/api/phase4/bootstrap');
  },

  // --- GC ---
  createGcMethod(payload: Partial<GCMethodRecord>) {
    return reqJson<{ success: true; method: GCMethodRecord }>('/api/phase4/gc/methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateGcMethod(payload: Partial<GCMethodRecord>) {
    return reqJson<{ success: true; method: GCMethodRecord }>('/api/phase4/gc/methods', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  approveGcMethod(id: string, status: 'Approved' | 'Archived' | 'Draft' = 'Approved') {
    return reqJson<{ success: true; method: GCMethodRecord }>(
      `/api/phase4/gc/methods/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({ status }) }
    );
  },

  saveGcSequence(payload: {
    id?: string;
    name: string;
    methodDocId: string;
    methodCode: string;
    injections: GCInjectionRow[];
  }) {
    return reqJson<{ success: true; sequence: GCInjectionSequenceRecord }>(
      '/api/phase4/gc/sequences',
      { method: payload.id ? 'PUT' : 'POST', body: JSON.stringify(payload) }
    );
  },
  deleteGcSequence(id: string) {
    return reqJson<{ success: true }>(`/api/phase4/gc/sequences/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getGcChromatogram(id: string) {
    return reqJson<{ success: true; chromatogram: GCChromatogramRecord }>(
      `/api/phase4/gc/chromatograms/${encodeURIComponent(id)}`
    );
  },
  createGcChromatogram(payload: {
    title: string;
    methodDocId?: string;
    methodCode?: string;
    gcMetadata?: Partial<GCChromatogramRecord['gcMetadata']>;
    baseMetadata?: Partial<ChromatogramMetadata>;
    rawPoints: SignalPoint[];
    validationReport?: ChromatogramValidationReport;
    originalFilename: string;
    format: GCChromatogramRecord['format'];
    rawTextContent?: string;
    processingConfig?: Partial<SignalProcessingConfig>;
    detectionConfig?: Partial<PeakDetectionConfig>;
    isSimulation?: boolean;
  }) {
    return reqJson<{ success: true; chromatogram: GCChromatogramRecord }>(
      '/api/phase4/gc/chromatograms',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  reprocessGcChromatogram(
    id: string,
    payload: { processingConfig: SignalProcessingConfig; detectionConfig: PeakDetectionConfig }
  ) {
    return reqJson<{ success: true; chromatogram: GCChromatogramRecord }>(
      `/api/phase4/gc/chromatograms/${encodeURIComponent(id)}/process`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  deleteGcChromatogram(id: string) {
    return reqJson<{ success: true }>(`/api/phase4/gc/chromatograms/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  createGcCriterion(payload: Partial<GCSSTCriterion>) {
    return reqJson<{ success: true; criterion: GCSSTCriterion }>('/api/phase4/gc/criteria', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  approveGcCriterion(id: string) {
    return reqJson<{ success: true; criterion: GCSSTCriterion }>(
      `/api/phase4/gc/criteria/${encodeURIComponent(id)}/approve`,
      { method: 'POST' }
    );
  },
  runGcSst(payload: {
    title: string;
    methodDocId: string;
    chromatogramIds: string[];
    analytePeakLabel?: string;
    analysisType?: 'actual' | 'uploaded' | 'simulation';
  }) {
    return reqJson<{ success: true; analysis: GCSSTAnalysisRecord }>('/api/phase4/gc/sst', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  reviewGcSst(id: string, decision: ReviewStatus, notes: string) {
    return reqJson<{ success: true; analysis: GCSSTAnalysisRecord }>(
      `/api/phase4/gc/sst/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, notes }) }
    );
  },

  saveGcCalibration(payload: {
    title: string;
    methodDocId?: string;
    analyteName: string;
    unit: string;
    mode: 'external' | 'internal';
    regressionType: CalibrationResult['regressionType'];
    points: CalibrationPoint[];
    samples: Array<{
      sampleLabel: string;
      sampleResponse: number;
      internalStdResponse?: number | null;
      internalStdConc?: number | null;
      dilutionFactor: number;
      expectedSpikedConc?: number | null;
    }>;
    isSimulation?: boolean;
  }) {
    return reqJson<{ success: true; calibration: GCCalibrationRecord }>(
      '/api/phase4/gc/calibrations',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  // --- HPTLC ---
  createHptlcMethod(payload: Partial<HPTLCMethodRecord>) {
    return reqJson<{ success: true; method: HPTLCMethodRecord }>('/api/phase4/hptlc/methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateHptlcMethod(payload: Partial<HPTLCMethodRecord>) {
    return reqJson<{ success: true; method: HPTLCMethodRecord }>('/api/phase4/hptlc/methods', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  approveHptlcMethod(id: string, status: 'Approved' | 'Archived' | 'Draft' = 'Approved') {
    return reqJson<{ success: true; method: HPTLCMethodRecord }>(
      `/api/phase4/hptlc/methods/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({ status }) }
    );
  },

  getHptlcPlate(id: string) {
    return reqJson<{ success: true; plate: HPTLCPlateRecord }>(
      `/api/phase4/hptlc/plates/${encodeURIComponent(id)}`
    );
  },
  createHptlcPlate(payload: {
    title: string;
    methodDocId?: string;
    methodCode?: string;
    visualizationMode: HPTLCPlateRecord['visualizationMode'];
    originalFilename: string;
    mimeType: string;
    imageDataUrl: string;
    physicalDevelopmentDistanceCm?: number | null;
    isSimulation?: boolean;
  }) {
    return reqJson<{ success: true; plate: HPTLCPlateRecord }>('/api/phase4/hptlc/plates', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateHptlcPlate(id: string, patch: Partial<HPTLCPlateRecord>) {
    return reqJson<{ success: true; plate: HPTLCPlateRecord }>(
      `/api/phase4/hptlc/plates/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(patch) }
    );
  },
  deleteHptlcPlate(id: string) {
    return reqJson<{ success: true }>(`/api/phase4/hptlc/plates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getHptlcDensitogram(id: string) {
    return reqJson<{ success: true; densitogram: HPTLCDensitogramRecord }>(
      `/api/phase4/hptlc/densitograms/${encodeURIComponent(id)}`
    );
  },
  createHptlcDensitogram(payload: {
    title: string;
    plateId?: string;
    trackLabel?: string;
    sampleId?: string;
    standardId?: string;
    role?: HPTLCDensitogramRecord['role'];
    wavelengthNm?: number | null;
    responseMode?: HPTLCDensitogramRecord['responseMode'];
    xAxisType?: 'rf' | 'distance-mm';
    rawPoints: SignalPoint[];
    validationReport?: ChromatogramValidationReport;
    originalFilename: string;
    format: HPTLCDensitogramRecord['format'];
    rawTextContent?: string;
    isSimulation?: boolean;
  }) {
    return reqJson<{ success: true; densitogram: HPTLCDensitogramRecord }>(
      '/api/phase4/hptlc/densitograms',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  deleteHptlcDensitogram(id: string) {
    return reqJson<{ success: true }>(
      `/api/phase4/hptlc/densitograms/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  createHptlcCriterion(payload: Partial<HPTLCSSTCriterion>) {
    return reqJson<{ success: true; criterion: HPTLCSSTCriterion }>('/api/phase4/hptlc/criteria', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  approveHptlcCriterion(id: string) {
    return reqJson<{ success: true; criterion: HPTLCSSTCriterion }>(
      `/api/phase4/hptlc/criteria/${encodeURIComponent(id)}/approve`,
      { method: 'POST' }
    );
  },
  runHptlcSst(payload: {
    title: string;
    methodDocId: string;
    plateIds: string[];
    densitogramIds: string[];
    calibrationR2?: number | null;
    analysisType?: 'actual' | 'uploaded' | 'simulation';
  }) {
    return reqJson<{ success: true; analysis: HPTLCSSTAnalysisRecord }>('/api/phase4/hptlc/sst', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  reviewHptlcSst(id: string, decision: ReviewStatus, notes: string) {
    return reqJson<{ success: true; analysis: HPTLCSSTAnalysisRecord }>(
      `/api/phase4/hptlc/sst/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, notes }) }
    );
  },

  saveHptlcCalibration(payload: {
    title: string;
    methodDocId?: string;
    analyteName: string;
    unit: string;
    responseBasis: 'peak_area' | 'peak_height';
    points: CalibrationPoint[];
    samples: Array<{
      sampleLabel: string;
      sampleResponse: number;
      dilutionFactor: number;
      expectedSpikedConc?: number | null;
    }>;
    isSimulation?: boolean;
  }) {
    return reqJson<{ success: true; calibration: HPTLCCalibrationRecord }>(
      '/api/phase4/hptlc/calibrations',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  // --- Shared ---
  aiAssist(payload: { taskType: Phase4AITaskType; prompt: string; context?: string }) {
    return reqJson<{
      success: true;
      response: Phase4AIResponse;
      quota: { used: number; limit: number };
    }>('/api/phase4/ai/assist', { method: 'POST', body: JSON.stringify(payload) });
  },

  listAuditLogs() {
    return reqJson<{ success: true; auditLogs: Phase4AuditLogEntry[] }>('/api/phase4/audit-logs');
  },

  updateSettings(patch: Partial<Phase4Settings>) {
    return reqJson<{ success: true; settings: Phase4Settings }>('/api/phase4/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};

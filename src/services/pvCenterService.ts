import { jsPDF } from 'jspdf';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { auth } from '../firebase/config';
import type {
  PVAIJobRecord,
  PVAdminAuditLog,
  PVAnalyticsSummary,
  PVCaseAssessmentRecord,
  PVCaseAuditLog,
  PVCaseRecord,
  PVCaseStatus,
  PVCaseVersionSnapshot,
  PVCodeAssignment,
  PVDuplicateCandidate,
  PVE2BR3ValidationResult,
  PVFollowUpRecord,
  PVLanguage,
  PVNotificationRecord,
  PVRegulatoryDocumentRecord,
  PVReportReceipt,
  PVReportRecord,
  PVSafetyAlertRecord,
  PVSafetySignalRecord,
  PVSettingsConfig,
  PVSignalStatisticsResult,
  PVTerminologyEntry,
} from '../types/pharmacovigilanceCenter';
import type { LiveLiteratureRecord } from '../types/researchDrugLab';

const ADMIN_SESSION_STORAGE_KEY = 'rxscholar_admin_session';

export interface PVActorInfo {
  uid: string;
  email?: string;
  isReviewer: boolean;
  canMedicalReview: boolean;
  canManageAlerts: boolean;
  role: string;
}

export interface PVNaranjoQuestion {
  num: number;
  question: string;
  yes: number;
  no: number;
  unknown: number;
}

export interface PVBootstrapPayload {
  success: boolean;
  actor: PVActorInfo;
  settings: PVSettingsConfig;
  unsubmittedNotice: string;
  emergencyGuidance: string;
  naranjoQuestions: PVNaranjoQuestion[];
  geminiConfigured: boolean;
  analytics: PVAnalyticsSummary;
  alerts: PVSafetyAlertRecord[];
  subscriptions: string[];
  notifications: PVNotificationRecord[];
  terminologyCount: number;
  aiDisclaimer: string;
}

export interface PVCaseDetailPayload {
  pvCase: PVCaseRecord;
  report: PVReportRecord;
  receipt: PVReportReceipt | null;
  versions: PVCaseVersionSnapshot[];
  duplicates: PVDuplicateCandidate[];
  followUps: PVFollowUpRecord[];
  coding: PVCodeAssignment[];
  assessments: PVCaseAssessmentRecord[];
  auditLogs: PVCaseAuditLog[];
}

export interface PVDrugSafetyProfileResponse {
  drug: string;
  internalSafetySummary: {
    realReportCount: number;
    seriousRealCount: number;
    simulationReportCount: number;
    topReportedReactionsRealOnly: Array<{ term: string; count: number }>;
    note: string;
  };
  externalProfile: any;
  externalError?: string;
  relatedSignals: PVSafetySignalRecord[];
  relatedAlerts: PVSafetyAlertRecord[];
}

export interface PVAIAssistResponse {
  jobId: string;
  taskType: PVAIJobRecord['taskType'];
  reply: string;
  modelUsed: string;
  aiAssisted: true;
  requiresHumanVerification: true;
  deidentifiedPayloadUsed: boolean;
  disclaimer: string;
  timestamp: string;
}

async function buildAuthHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  try {
    const user = auth?.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
        return headers;
      }
    }
  } catch {
    // Fallback to admin session token
  }
  try {
    const raw =
      sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) ||
      localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const token = parsed?.sessionToken || parsed?.token;
      if (token) headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage access errors
  }
  return headers;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = await buildAuthHeaders(Boolean(options.body));
  const res = await fetch(url, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PvCenterService = {
  bootstrap: (includeSimulations = false) =>
    apiFetch<PVBootstrapPayload>(`/api/pv/bootstrap?includeSimulations=${includeSimulations}`),

  saveDraft: (payload: Partial<PVReportRecord>) =>
    apiFetch<{ report: PVReportRecord; unsubmittedNotice: string }>('/api/pv/reports/draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitReport: (payload: Partial<PVReportRecord>) =>
    apiFetch<{
      report: PVReportRecord;
      pvCase: PVCaseRecord;
      receipt: PVReportReceipt;
      duplicates: PVDuplicateCandidate[];
      unsubmittedNotice: string;
    }>('/api/pv/reports/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listReports: () => apiFetch<{ reports: PVReportRecord[] }>('/api/pv/reports'),

  listReceipts: () => apiFetch<{ receipts: PVReportReceipt[] }>('/api/pv/receipts'),

  listCases: (includeSimulations = true) =>
    apiFetch<{ cases: PVCaseRecord[] }>(`/api/pv/cases?includeSimulations=${includeSimulations}`),

  getCaseDetail: (id: string) => apiFetch<PVCaseDetailPayload>(`/api/pv/cases/${encodeURIComponent(id)}`),

  updateCaseStatus: (
    id: string,
    patch: {
      status?: PVCaseStatus;
      medicalReviewStatus?: PVCaseRecord['medicalReviewStatus'];
      narrative?: string;
      narrativeAiAssisted?: boolean;
      seriousnessCriteria?: PVCaseRecord['seriousnessCriteria'];
      severity?: PVCaseRecord['severity'];
      reason: string;
    }
  ) =>
    apiFetch<{ pvCase: PVCaseRecord }>(`/api/pv/cases/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  addFollowUp: (
    id: string,
    payload: {
      requestedInformation: string;
      reason: string;
      dueDate?: string;
      responseText?: string;
      responseStatus?: PVFollowUpRecord['responseStatus'];
    }
  ) =>
    apiFetch<{ followUp: PVFollowUpRecord }>(`/api/pv/cases/${encodeURIComponent(id)}/follow-up`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addCoding: (
    id: string,
    payload: {
      targetType: 'reaction' | 'drug';
      targetId?: string;
      verbatimText: string;
      terminologySystem: PVCodeAssignment['terminologySystem'];
      terminologyVersion?: string;
      codedCode: string;
      codedTerm: string;
      hierarchyPath?: string[];
      isLicenseVerified?: boolean;
    }
  ) =>
    apiFetch<{ assignment: PVCodeAssignment }>(`/api/pv/cases/${encodeURIComponent(id)}/coding`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveAssessment: (
    id: string,
    payload: {
      method: 'WHO-UMC' | 'Naranjo (Educational/Optional)';
      whoUmc?: PVCaseAssessmentRecord['whoUmc'];
      naranjoAnswers?: Record<number, 'yes' | 'no' | 'unknown'>;
      finalCategory?: string;
      justification: string;
      evidenceReviewed?: string;
      aiAssisted?: boolean;
    }
  ) =>
    apiFetch<{ assessment: PVCaseAssessmentRecord }>(`/api/pv/cases/${encodeURIComponent(id)}/assessments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewAssessment: (
    caseId: string,
    assessmentId: string,
    decision: 'approved' | 'rejected',
    reviewerComments: string
  ) =>
    apiFetch<{ assessment: PVCaseAssessmentRecord }>(
      `/api/pv/cases/${encodeURIComponent(caseId)}/assessments/${encodeURIComponent(assessmentId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, reviewerComments }),
      }
    ),

  resolveDuplicate: (
    dupId: string,
    resolution: PVDuplicateCandidate['status'],
    note: string
  ) =>
    apiFetch<{ duplicate: PVDuplicateCandidate }>(`/api/pv/duplicates/${encodeURIComponent(dupId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution, note }),
    }),

  getE2BR3: (caseId: string) =>
    apiFetch<{ e2b: PVE2BR3ValidationResult }>(`/api/pv/cases/${encodeURIComponent(caseId)}/e2b-r3`),

  lookupDrugSafetyProfile: (drug: string) =>
    apiFetch<PVDrugSafetyProfileResponse>(`/api/pv/drug-safety-profile?drug=${encodeURIComponent(drug)}`),

  searchLiterature: (payload: {
    drug?: string;
    event?: string;
    query?: string;
    yearFrom?: number;
    sources?: string[];
  }) =>
    apiFetch<{
      composedQuery: string;
      records: LiveLiteratureRecord[];
      sourceStatus: Record<string, { ok: boolean; count: number; error?: string }>;
    }>('/api/pv/literature/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  calculateSignal: (payload: {
    drugName: string;
    eventTerm: string;
    datasetSource?: string;
    timeWindow?: string;
    a: number;
    b: number;
    c: number;
    d: number;
  }) =>
    apiFetch<{ stats: PVSignalStatisticsResult }>('/api/pv/signals/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listSignals: () => apiFetch<{ signals: PVSafetySignalRecord[] }>('/api/pv/signals'),

  saveSignal: (payload: {
    id?: string;
    drugName: string;
    eventTerm: string;
    datasetSource?: string;
    timeWindow?: string;
    a: number;
    b: number;
    c: number;
    d: number;
    status?: PVSafetySignalRecord['status'];
    workflowStep?: number;
    reviewNotes?: string;
    confoundingAssessment?: string;
    clinicalPlausibility?: string;
    literatureSummary?: string;
    decisionRationale?: string;
  }) =>
    apiFetch<{ signal: PVSafetySignalRecord }>('/api/pv/signals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listAlerts: () => apiFetch<{ alerts: PVSafetyAlertRecord[] }>('/api/pv/alerts'),

  saveAlert: (payload: Partial<PVSafetyAlertRecord>) =>
    apiFetch<{ alert: PVSafetyAlertRecord }>('/api/pv/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSubscriptions: (drugs: string[]) =>
    apiFetch<{ subscriptions: string[] }>('/api/pv/subscriptions', {
      method: 'PUT',
      body: JSON.stringify({ drugs }),
    }),

  listTerminology: (q = '') =>
    apiFetch<{
      entries: PVTerminologyEntry[];
      licenseStatus: string;
      licenseNotice: string;
    }>(`/api/pv/terminology?q=${encodeURIComponent(q)}`),

  listRegulatoryDocs: () =>
    apiFetch<{ docs: PVRegulatoryDocumentRecord[] }>('/api/pv/regulatory-docs'),

  saveRegulatoryDoc: (payload: Partial<PVRegulatoryDocumentRecord>) =>
    apiFetch<{ doc: PVRegulatoryDocumentRecord }>('/api/pv/regulatory-docs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  assistAI: (payload: {
    taskType: PVAIJobRecord['taskType'];
    prompt: string;
    caseId?: string;
    reportContext?: Record<string, unknown>;
    includeIdentifiers?: boolean;
    language?: PVLanguage;
  }) =>
    apiFetch<PVAIAssistResponse>('/api/pv/ai/assist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin endpoints
  adminOverview: () =>
    apiFetch<{
      settings: PVSettingsConfig;
      analyticsRealOnly: PVAnalyticsSummary;
      analyticsWithSimulations: PVAnalyticsSummary;
      cases: PVCaseRecord[];
      signals: PVSafetySignalRecord[];
      alerts: PVSafetyAlertRecord[];
      terminology: PVTerminologyEntry[];
      aiJobs: PVAIJobRecord[];
      auditLogs: PVCaseAuditLog[];
      adminAuditLogs: PVAdminAuditLog[];
      geminiConfigured: boolean;
    }>('/api/admin/pv/overview'),

  adminUpdateSettings: (patch: Partial<PVSettingsConfig>) =>
    apiFetch<{ settings: PVSettingsConfig }>('/api/admin/pv/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  adminUpsertTerminology: (entry: Partial<PVTerminologyEntry>) =>
    apiFetch<{ entry: PVTerminologyEntry }>('/api/admin/pv/terminology', {
      method: 'POST',
      body: JSON.stringify(entry),
    }),

  // Real Client Exports (PDF / DOCX / XML / CSV / JSON)
  downloadReceiptPdf: (receipt: PVReportReceipt, report?: PVReportRecord) => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 52;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('RxScholar Pharmacovigilance Center — Report Receipt', 44, y);
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 40, 20);
    const noticeLines = doc.splitTextToSize(receipt.regulatoryNotice, 505);
    doc.text(noticeLines, 44, y);
    y += noticeLines.length * 12 + 12;

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    const rows: Array<[string, string]> = [
      ['Receipt ID', receipt.receiptId],
      ['Internal Case ID (NOT PvPI ID)', receipt.internalCaseId],
      ['Pathway', receipt.pathway],
      ['Submitted At', new Date(receipt.submittedAt).toLocaleString()],
      ['Seriousness (ICH E2A)', receipt.isSerious ? `Serious (${receipt.seriousnessCriteria.join(', ')})` : 'Non-Serious'],
      ['Clinical Severity', receipt.severity],
      ['Suspected Products', String(receipt.productCount)],
      ['Reactions Logged', String(receipt.reactionCount)],
    ];
    for (const [k, v] of rows) {
      doc.setFont('helvetica', 'bold');
      doc.text(`${k}:`, 44, y);
      doc.setFont('helvetica', 'normal');
      doc.text(doc.splitTextToSize(v, 330), 210, y);
      y += 18;
    }

    if (report) {
      y += 10;
      doc.setFont('helvetica', 'bold');
      doc.text('Printable PvPI-Oriented Draft Summary', 44, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Patient Identifier: ${report.patient.codedIdentifier || 'CODED'} | Sex: ${report.patient.sex || 'unknown'} | Age: ${report.patient.ageYears ?? report.patient.ageGroup ?? 'unknown'}`, 44, y);
      y += 14;
      for (const p of report.products) {
        doc.text(`• Product: ${p.genericName}${p.brandName ? ` (${p.brandName})` : ''} | Dose: ${p.dose || '—'} | Route: ${p.route || '—'} | Batch: ${p.batchNumber || '—'}`, 44, y);
        y += 13;
      }
      for (const rx of report.reactions) {
        doc.text(`• Reaction: ${rx.reactionTerm} | Onset: ${rx.onsetDate || '—'} | Outcome: ${rx.outcome} | Dechallenge: ${rx.dechallenge}`, 44, y);
        y += 13;
      }
      if (report.narrative) {
        y += 8;
        const nar = doc.splitTextToSize(`Narrative: ${report.narrative}`, 505);
        doc.text(nar, 44, y);
        y += nar.length * 12;
      }
    }

    if (receipt.emergencyGuidance) {
      y += 16;
      doc.setTextColor(153, 27, 27);
      const em = doc.splitTextToSize(receipt.emergencyGuidance, 505);
      doc.text(em, 44, y);
      y += em.length * 12;
    }

    y += 18;
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    doc.text('Official PvPI Portal: https://www.ipc.gov.in/PvPI/adr.html — Verify official submission requirements directly.', 44, y);
    doc.save(`${receipt.internalCaseId}-receipt.pdf`);
  },

  downloadRegulatoryDocx: async (docRec: PVRegulatoryDocumentRecord) => {
    const paragraphs = [
      new Paragraph({ text: docRec.title, heading: HeadingLevel.TITLE }),
      new Paragraph({
        children: [
          new TextRun({ text: `Type: ${docRec.docType}  |  Standard: ${docRec.standardReference}  |  Version: ${docRec.version}  |  Status: ${docRec.status}`, italics: true, size: 18 }),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'RxScholar Draft Notice: Verify all clinical, exposure, and regulatory data with a qualified pharmacovigilance officer before external submission.', bold: true, size: 18 }),
        ],
      }),
      new Paragraph({ text: '' }),
      ...docRec.content.split('\n').map((line) => new Paragraph({ text: line })),
    ];
    const d = new Document({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(d);
    triggerDownload(blob, `${docRec.title.replace(/[^a-z0-9-_]+/gi, '_')}.docx`);
  },

  downloadXml: (filename: string, xml: string) => {
    triggerDownload(new Blob([xml], { type: 'application/xml;charset=utf-8' }), filename);
  },

  downloadJson: (filename: string, data: unknown) => {
    triggerDownload(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }),
      filename
    );
  },

  downloadCasesCsv: (cases: PVCaseRecord[]) => {
    const header = [
      'InternalCaseId',
      'Pathway',
      'Status',
      'Priority',
      'Serious',
      'SeriousnessCriteria',
      'Severity',
      'Outcome',
      'SuspectedDrugs',
      'Reactions',
      'WHO_UMC',
      'EducationalSimulation',
      'ReceiptDate',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...cases.map((c) =>
        [
          c.internalCaseId,
          c.pathway,
          c.status,
          c.priority,
          c.isSerious ? 'Yes' : 'No',
          c.seriousnessCriteria.join('; '),
          c.severity,
          c.overallOutcome,
          c.suspectedDrugs.join('; '),
          c.reactionTerms.join('; '),
          c.latestWhoUmcCategory || '',
          c.isEducationalSimulation ? 'Simulation' : 'Real',
          c.receiptDate,
        ]
          .map(esc)
          .join(',')
      ),
    ];
    triggerDownload(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }), 'rxscholar-pv-cases-deidentified.csv');
  },
};

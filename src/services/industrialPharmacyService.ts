import { auth } from '../firebase/config';
import { jsPDF } from 'jspdf';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import type { CalculatorDefinitionMeta } from '../server/industrialPharmacyCalcEngine';
import type {
  FormulationRecord,
  IndustrialAdminAuditLog,
  IndustrialAIResponse,
  IndustrialAITaskType,
  IndustrialAssessmentAttempt,
  IndustrialBootstrapPayload,
  IndustrialCalcHistoryRecord,
  IndustrialCalcResult,
  IndustrialCertificateRecord,
  IndustrialHubSectionId,
  IndustrialHubSettings,
  IndustrialQARecord,
  IndustrialQARecordStatus,
  IndustrialTopicRecord,
  IndustrialUserProgress,
  IndustrialValidationDoc,
  QARecordType,
} from '../types/industrialPharmacyHub';

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // ignore token refresh errors for public endpoints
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

export interface LiveLitResult {
  id: string;
  source: string;
  title: string;
  authors: string[];
  journal?: string;
  publicationYear?: number;
  doi?: string;
  pmid?: string;
  abstract?: string;
  sourceUrl?: string;
  isOpenAccess?: boolean;
}

export const IndustrialPharmacyService = {
  async getBootstrap(): Promise<IndustrialBootstrapPayload & { calculators: CalculatorDefinitionMeta[] }> {
    return reqJson('/api/industrial/bootstrap');
  },

  async searchAll(q: string) {
    return reqJson<{
      success: true;
      results: Array<{ id: string; title: string; subtitle: string; section: IndustrialHubSectionId; type: string }>;
    }>(`/api/industrial/search?q=${encodeURIComponent(q)}`);
  },

  async calculate(calculatorId: string, inputs: Record<string, any>, saveToHistory = false, label?: string) {
    return reqJson<{ success: true; result: IndustrialCalcResult; savedRecord?: IndustrialCalcHistoryRecord | null }>(
      '/api/industrial/calculate',
      {
        method: 'POST',
        body: JSON.stringify({ calculatorId, inputs, saveToHistory, label }),
      }
    );
  },

  async getCalcHistory() {
    return reqJson<{ success: true; items: IndustrialCalcHistoryRecord[] }>('/api/industrial/calculator-history');
  },

  async listFormulations() {
    return reqJson<{ success: true; items: FormulationRecord[] }>('/api/industrial/formulations');
  },

  async saveFormulation(payload: Record<string, any>) {
    return reqJson<{ success: true; item: FormulationRecord }>('/api/industrial/formulations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteFormulation(id: string) {
    return reqJson<{ success: true }>(`/api/industrial/formulations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listQARecords() {
    return reqJson<{ success: true; items: IndustrialQARecord[] }>('/api/industrial/qa-records');
  },

  async createQARecord(payload: {
    recordType: QARecordType;
    title: string;
    department: string;
    severity?: IndustrialQARecord['severity'];
    description: string;
    rootCauseOrAssessment?: string;
    proposedActionPlan?: string;
    dueDate?: string;
  }) {
    return reqJson<{ success: true; item: IndustrialQARecord }>('/api/industrial/qa-records', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateQARecordStatus(id: string, status: IndustrialQARecordStatus, comment?: string) {
    return reqJson<{ success: true; item: IndustrialQARecord }>(
      `/api/industrial/qa-records/${encodeURIComponent(id)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify({ status, comment }),
      }
    );
  },

  async listValidationDocs() {
    return reqJson<{ success: true; items: IndustrialValidationDoc[] }>('/api/industrial/validation-docs');
  },

  async saveValidationDoc(payload: {
    id?: string;
    templateId: string;
    docType: IndustrialValidationDoc['docType'];
    title: string;
    equipmentOrProduct: string;
    sections: Array<{ heading: string; content: string }>;
  }) {
    return reqJson<{ success: true; item: IndustrialValidationDoc }>('/api/industrial/validation-docs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateProgress(action: {
    type: 'toggleTopicComplete' | 'toggleBookmark' | 'recordRecent' | 'toggleWorkflowComplete' | 'toggleGmpCheck' | 'revealCaseStudy' | 'submitQuiz' | 'issueCertificate';
    itemId?: string;
    title?: string;
    section?: IndustrialHubSectionId;
    topicFilter?: string;
    answers?: Record<string, string | string[]>;
    recipientName?: string;
  }) {
    return reqJson<{
      success: true;
      progress: IndustrialUserProgress;
      attempt?: IndustrialAssessmentAttempt;
      certificate?: IndustrialCertificateRecord;
    }>('/api/industrial/progress', {
      method: 'POST',
      body: JSON.stringify(action),
    });
  },

  async searchResearch(query: string, yearFrom?: number, sources?: string[]) {
    return reqJson<{
      success: true;
      query: string;
      records: LiveLitResult[];
      sourceStatus: Record<string, { ok: boolean; count: number; error?: string }>;
    }>('/api/industrial/research/search', {
      method: 'POST',
      body: JSON.stringify({ query, yearFrom, sources }),
    });
  },

  async askAI(params: { taskType: IndustrialAITaskType; prompt: string; context?: string; level?: string }) {
    return reqJson<{ success: true; response: IndustrialAIResponse; quotaRemaining: number }>(
      '/api/industrial/ai/assist',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
  },

  // --- Admin ---
  async getAdminOverview() {
    return reqJson<{
      success: true;
      settings: IndustrialHubSettings;
      analytics: Record<string, number>;
      topics: IndustrialTopicRecord[];
      qaRecords: IndustrialQARecord[];
      auditLogs: IndustrialAdminAuditLog[];
    }>('/api/admin/industrial/overview');
  },

  async saveAdminTopic(payload: Partial<IndustrialTopicRecord> & { title: string; category: IndustrialTopicRecord['category'] }) {
    return reqJson<{ success: true; topic: IndustrialTopicRecord }>('/api/admin/industrial/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateAdminSettings(partial: Partial<IndustrialHubSettings>) {
    return reqJson<{ success: true; settings: IndustrialHubSettings }>('/api/admin/industrial/settings', {
      method: 'PUT',
      body: JSON.stringify(partial),
    });
  },

  // --- Exporters ---
  exportCalcResultPdf(result: IndustrialCalcResult) {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`RxScholar Industrial Pharmacy — ${result.calculatorTitle}`, 14, 18);
    doc.setFontSize(10);
    doc.text(`Computed: ${new Date(result.computedAt).toLocaleString()}`, 14, 26);
    doc.text(`Educational calculation report — verify against approved site SOPs.`, 14, 32);

    let y = 44;
    doc.setFontSize(12);
    doc.text(`${result.primaryLabel}: ${result.primaryValue} ${result.primaryUnit}`, 14, y);
    y += 10;

    doc.setFontSize(10);
    for (const m of result.secondaryMetrics) {
      doc.text(`• ${m.label}: ${m.value}${m.unit ? ` ${m.unit}` : ''}`, 14, y);
      y += 6;
    }
    y += 6;
    doc.setFontSize(11);
    doc.text('Step-by-Step Derivation', 14, y);
    y += 7;
    doc.setFontSize(9);
    for (const s of result.steps) {
      doc.text(`${s.label}: ${s.formula}`, 14, y);
      y += 5;
      doc.text(`  Substitution: ${s.substitution}  =>  ${s.result}`, 14, y);
      y += 7;
    }
    if (result.assumptions.length) {
      y += 4;
      doc.text('Assumptions:', 14, y);
      y += 5;
      for (const a of result.assumptions) {
        const lines = doc.splitTextToSize(`- ${a}`, 180);
        doc.text(lines, 14, y);
        y += lines.length * 4.5 + 2;
      }
    }
    doc.save(`rxscholar-${result.calculatorId}.pdf`);
  },

  exportCalcHistoryCsv(history: IndustrialCalcHistoryRecord[]) {
    const rows = [
      ['Date', 'Calculator', 'Label', 'Primary Metric', 'Value', 'Unit'],
      ...history.map((h) => [
        h.createdAt,
        h.calculatorId,
        h.label,
        h.result.primaryLabel,
        String(h.result.primaryValue),
        h.result.primaryUnit,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rxscholar-industrial-calculations.csv';
    a.click();
    URL.revokeObjectURL(url);
  },

  async exportValidationDocx(docItem: { title: string; docType: string; equipmentOrProduct: string; sections: Array<{ heading: string; content: string }> }) {
    const docx = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: docItem.title, heading: HeadingLevel.TITLE }),
            new Paragraph({
              children: [
                new TextRun({ text: `Document Type: ${docItem.docType}  |  Target: ${docItem.equipmentOrProduct || 'Not specified'}`, bold: true }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: 'EDUCATIONAL DRAFT ONLY — Not an approved GMP record or validated result. Replace all placeholders with verified site data.',
                  italics: true,
                }),
              ],
              spacing: { after: 240 },
            }),
            ...docItem.sections.flatMap((s) => [
              new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 80 } }),
              new Paragraph({ text: s.content || '[Insert verified site content]' }),
            ]),
          ],
        },
      ],
    });
    const blob = await Packer.toBlob(docx);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rxscholar-${docItem.docType.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  },

  exportCertificatePdf(cert: IndustrialCertificateRecord) {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setDrawColor(15, 118, 110);
    doc.setLineWidth(1.5);
    doc.rect(10, 10, 277, 190);
    doc.setFontSize(13);
    doc.setTextColor(15, 118, 110);
    doc.text('RXSCHOLAR INDUSTRIAL PHARMACY HUB', 148.5, 42, { align: 'center' });
    doc.setFontSize(26);
    doc.setTextColor(15, 23, 42);
    doc.text('Learning Completion Certificate', 148.5, 64, { align: 'center' });
    doc.setFontSize(12);
    doc.text('This confirms that', 148.5, 86, { align: 'center' });
    doc.setFontSize(24);
    doc.text(cert.recipientName, 148.5, 102, { align: 'center' });
    doc.setFontSize(12);
    doc.text(
      `completed ${cert.topicsCompleted} Industrial Pharmacy Academy topics with an average quiz score of ${cert.averageQuizScore}%.`,
      148.5,
      122,
      { align: 'center' }
    );
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`Issued: ${new Date(cert.issuedAt).toLocaleDateString()}   ·   Certificate ID: ${cert.id}`, 148.5, 138, { align: 'center' });
    const disclaimerLines = doc.splitTextToSize(cert.disclaimer, 220);
    doc.setFontSize(9);
    doc.text(disclaimerLines, 148.5, 168, { align: 'center' });
    doc.save(`rxscholar-industrial-certificate-${cert.id}.pdf`);
  },
};

import { jsPDF } from 'jspdf';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { auth } from '../firebase/config';
import type {
  AnalyticalMethodRecord,
  ComputationalJobRecord,
  DigitalNotebookEntryV2,
  DoEExperimentDesign,
  DoEFactorSpec,
  DoEDesignMethod,
  DoEResponseSpec,
  DrugCompoundProfile,
  DrugDiscoveryPipelineProject,
  FormulationBatchRecord,
  LiveLiteratureRecord,
  ParsedDatasetSummary,
  PKPDParametersInput,
  PKPDSimulationResult,
  ProteinTargetRecord,
  ResearchDataSourceId,
  ResearchDrugLabAdminSettings,
  ResearchDrugLabAnalyticsSummary,
  ResearchDrugLabAuditLog,
  ResearchDrugLabDataSourceConfig,
  ResearchDrugLabPromptConfig,
  ResearchGapReportItem,
  ResearchLabProjectType,
  ResearchLabProjectV2,
  ResearchQuestionRecord,
  SavedLiteratureCollection,
  SharedLabAIMode,
  StatisticalTestResult,
} from '../types/researchDrugLab';

const ADMIN_SESSION_STORAGE_KEY = 'rxscholar_admin_session';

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
    // Ignore Firebase auth lookup error
  }
  try {
    const adminRaw =
      sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) ||
      localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (adminRaw) {
      const parsed = JSON.parse(adminRaw);
      if (parsed?.token) {
        headers.Authorization = `Bearer ${parsed.token}`;
      }
    }
  } catch {
    // Ignore storage read error
  }
  return headers;
}

async function parseJsonOrThrow<T = any>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface WorkspaceBootstrapResponse {
  success: boolean;
  settings: ResearchDrugLabAdminSettings;
  allResearchTypes: ResearchLabProjectType[];
  dataSources: ResearchDrugLabDataSourceConfig[];
  externalEngines: {
    dockingConfigured: boolean;
    admetConfigured: boolean;
    geminiConfigured: boolean;
  };
  workspace: {
    projects: ResearchLabProjectV2[];
    collections: SavedLiteratureCollection[];
    questions: ResearchQuestionRecord[];
    experimentalDesigns: DoEExperimentDesign[];
    formulations: FormulationBatchRecord[];
    analyticalMethods: AnalyticalMethodRecord[];
    datasets: Array<Omit<ParsedDatasetSummary, 'allRows'>>;
    notebookEntries: DigitalNotebookEntryV2[];
    discoveryProjects: DrugDiscoveryPipelineProject[];
    savedCompounds: DrugCompoundProfile[];
    pkpdSimulations: Array<{ id: string; title: string; result: PKPDSimulationResult; createdAt: string }>;
    jobs: ComputationalJobRecord[];
  };
}

export interface AdminOverviewResponse {
  success: boolean;
  settings: ResearchDrugLabAdminSettings;
  allResearchTypes: ResearchLabProjectType[];
  dataSources: ResearchDrugLabDataSourceConfig[];
  prompts: ResearchDrugLabPromptConfig[];
  analytics: ResearchDrugLabAnalyticsSummary;
  auditLogs: ResearchDrugLabAuditLog[];
  externalEngines: {
    dockingEndpoint: string;
    dockingEnabled: boolean;
    admetEndpoint: string;
    admetEnabled: boolean;
    geminiEnabled: boolean;
  };
}

export const researchDrugLabService = {
  async fetchWorkspace(): Promise<WorkspaceBootstrapResponse> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/research-drug-lab/workspace', { headers });
    return parseJsonOrThrow<WorkspaceBootstrapResponse>(res);
  },

  async saveProject(project: Partial<ResearchLabProjectV2>): Promise<ResearchLabProjectV2> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/projects', {
      method: 'POST',
      headers,
      body: JSON.stringify(project),
    });
    const data = await parseJsonOrThrow<{ project: ResearchLabProjectV2 }>(res);
    return data.project;
  },

  async deleteProject(id: string): Promise<void> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/research-drug-lab/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    await parseJsonOrThrow(res);
  },

  async searchLiterature(params: {
    query: string;
    sources?: ResearchDataSourceId[];
    limitPerSource?: number;
    yearFrom?: number;
  }): Promise<{ records: LiveLiteratureRecord[]; sourceErrors: Record<string, string> }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/literature/search', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    return parseJsonOrThrow(res);
  },

  async saveLiteratureCollection(payload: {
    id?: string;
    name: string;
    description?: string;
    projectId?: string;
    papers: LiveLiteratureRecord[];
    tags?: string[];
  }): Promise<SavedLiteratureCollection> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/literature/collections', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ collection: SavedLiteratureCollection }>(res);
    return data.collection;
  },

  async lookupDrugOrCompound(q: string): Promise<DrugCompoundProfile> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/research-drug-lab/drug/lookup?q=${encodeURIComponent(q)}`, { headers });
    const data = await parseJsonOrThrow<{ compound: DrugCompoundProfile }>(res);
    return data.compound;
  },

  async saveCompound(compound: DrugCompoundProfile): Promise<DrugCompoundProfile> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/drug/saved-compounds', {
      method: 'POST',
      headers,
      body: JSON.stringify({ compound }),
    });
    const data = await parseJsonOrThrow<{ saved: DrugCompoundProfile }>(res);
    return data.saved;
  },

  async lookupProteinTarget(q: string): Promise<ProteinTargetRecord> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/research-drug-lab/bioinformatics/lookup?q=${encodeURIComponent(q)}`, { headers });
    const data = await parseJsonOrThrow<{ protein: ProteinTargetRecord }>(res);
    return data.protein;
  },

  async analyzeDrugSafetyAndInteractions(drugs: string[]): Promise<{
    pairings: Array<{
      drugA: string;
      drugB: string;
      evidenceSummary: string;
      source: string;
    }>;
    labels: Array<{
      drug: string;
      boxedWarning?: string;
      interactionsText?: string;
      warningsText?: string;
      sourceUrl: string;
    }>;
    disclaimer: string;
  }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/drug/interactions', {
      method: 'POST',
      headers,
      body: JSON.stringify({ drugs }),
    });
    const data = await parseJsonOrThrow<{ analysis: any }>(res);
    return data.analysis;
  },

  async unifiedSearch(q: string): Promise<{
    localProjects: ResearchLabProjectV2[];
    literature: LiveLiteratureRecord[];
    compound: DrugCompoundProfile | null;
    protein: ProteinTargetRecord | null;
  }> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/research-drug-lab/search?q=${encodeURIComponent(q)}`, { headers });
    const data = await parseJsonOrThrow<{ results: any }>(res);
    return data.results;
  },

  async chatWithAssistant(payload: {
    mode: SharedLabAIMode;
    message: string;
    contextPayload?: Record<string, unknown>;
  }): Promise<{ reply: string; modelUsed: string; mode: SharedLabAIMode }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/ai/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async analyzeResearchGaps(payload: {
    topic: string;
    papers: LiveLiteratureRecord[];
  }): Promise<{ gaps: ResearchGapReportItem[]; synthesisSummary: string; modelUsed: string }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/ai/gap-analysis', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async buildResearchQuestion(payload: {
    topic: string;
    framework: 'PICO' | 'FINER' | 'SPIDER' | 'Hypothesis-Driven';
    contextNotes?: string;
    projectId?: string;
  }): Promise<{ question: ResearchQuestionRecord; modelUsed: string }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/ai/question-builder', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async explainProteinTarget(payload: {
    protein: ProteinTargetRecord;
    question?: string;
  }): Promise<{ explanation: string; modelUsed: string }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/ai/protein-explain', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async interpretStatisticalResult(payload: {
    result: StatisticalTestResult;
    context?: string;
  }): Promise<{ interpretation: string; modelUsed: string }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/ai/stat-interpret', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async generateDoEMatrix(payload: {
    projectId?: string;
    title: string;
    method: DoEDesignMethod;
    factors: DoEFactorSpec[];
    responses: DoEResponseSpec[];
  }): Promise<DoEExperimentDesign> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/doe/generate', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ design: DoEExperimentDesign }>(res);
    return data.design;
  },

  async updateDoEMatrix(id: string, payload: Partial<DoEExperimentDesign>): Promise<DoEExperimentDesign> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/research-drug-lab/doe/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ design: DoEExperimentDesign }>(res);
    return data.design;
  },

  async saveFormulation(payload: Partial<FormulationBatchRecord>): Promise<FormulationBatchRecord> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/formulations', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ formulation: FormulationBatchRecord }>(res);
    return data.formulation;
  },

  async saveAnalyticalMethod(payload: Partial<AnalyticalMethodRecord>): Promise<AnalyticalMethodRecord> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/analytical-methods', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ method: AnalyticalMethodRecord }>(res);
    return data.method;
  },

  async saveNotebookEntry(payload: Partial<DigitalNotebookEntryV2> & { changeNote?: string }): Promise<DigitalNotebookEntryV2> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/notebooks', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ entry: DigitalNotebookEntryV2 }>(res);
    return data.entry;
  },

  async ingestDataset(payload: {
    fileName: string;
    content: string;
    projectId?: string;
    isBase64?: boolean;
  }): Promise<ParsedDatasetSummary> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/datasets/ingest', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ dataset: ParsedDatasetSummary }>(res);
    return data.dataset;
  },

  async cleanDataset(
    datasetId: string,
    action: 'drop_missing' | 'trim_whitespace' | 'remove_duplicates' | 'fill_numeric_median'
  ): Promise<ParsedDatasetSummary> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/research-drug-lab/datasets/${encodeURIComponent(datasetId)}/clean`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action }),
    });
    const data = await parseJsonOrThrow<{ dataset: ParsedDatasetSummary }>(res);
    return data.dataset;
  },

  async runStatisticalAnalysis(
    datasetId: string,
    payload: {
      testType: StatisticalTestResult['testType'];
      columnA: string;
      columnB?: string;
      groupColumn?: string;
    }
  ): Promise<StatisticalTestResult> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/research-drug-lab/datasets/${encodeURIComponent(datasetId)}/analyze`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ result: StatisticalTestResult }>(res);
    return data.result;
  },

  async downloadDatasetXlsx(datasetId: string, fileName: string): Promise<void> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/research-drug-lab/datasets/${encodeURIComponent(datasetId)}/export-xlsx`, {
      method: 'POST',
      headers,
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error || 'Failed to download XLSX');
    }
    const blob = await res.blob();
    triggerBlobDownload(blob, `${fileName.replace(/\.[^.]+$/, '') || 'dataset'}.xlsx`);
  },

  async createDiscoveryPipeline(payload: {
    title: string;
    therapeuticArea: string;
    targetName: string;
    uniprotAccession?: string;
    pdbId?: string;
    leadCompoundName?: string;
    leadSmiles?: string;
  }): Promise<DrugDiscoveryPipelineProject> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/drug/pipelines', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ pipeline: DrugDiscoveryPipelineProject }>(res);
    return data.pipeline;
  },

  async updatePipelineStage(
    projectId: string,
    stageNumber: number,
    payload: {
      status?: 'pending' | 'in_progress' | 'completed';
      notes?: string;
      verifiedArtifactsCount?: number;
    }
  ): Promise<DrugDiscoveryPipelineProject> {
    const headers = await buildAuthHeaders();
    const res = await fetch(
      `/api/research-drug-lab/drug/pipelines/${encodeURIComponent(projectId)}/stages/${stageNumber}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await parseJsonOrThrow<{ pipeline: DrugDiscoveryPipelineProject }>(res);
    return data.pipeline;
  },

  async computeSmilesSimilarity(
    smilesA: string,
    smilesB: string
  ): Promise<{
    tanimotoScore: number;
    diceScore: number;
    sharedFeaturesCount: number;
    totalFeaturesUnion: number;
    scaffoldMatchNote: string;
  }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/drug/similarity', {
      method: 'POST',
      headers,
      body: JSON.stringify({ smilesA, smilesB }),
    });
    const data = await parseJsonOrThrow<{ result: any }>(res);
    return data.result;
  },

  async runPkPdSimulation(payload: {
    parameters: PKPDParametersInput;
    save?: boolean;
    title?: string;
  }): Promise<{ result: PKPDSimulationResult; savedRecord: any }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/drug/pkpd', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async submitDockingJob(payload: {
    projectId?: string;
    targetPdbId: string;
    ligandSmiles: string;
    ligandName: string;
    gridCenter?: [number, number, number];
    boxSize?: [number, number, number];
  }): Promise<ComputationalJobRecord> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/jobs/docking', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ job: ComputationalJobRecord }>(res);
    return data.job;
  },

  async submitAdmetJob(payload: {
    projectId?: string;
    compoundName: string;
    smiles: string;
  }): Promise<ComputationalJobRecord> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/research-drug-lab/jobs/admet', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow<{ job: ComputationalJobRecord }>(res);
    return data.job;
  },

  async cancelJob(jobId: string): Promise<ComputationalJobRecord> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/research-drug-lab/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
      headers,
    });
    const data = await parseJsonOrThrow<{ job: ComputationalJobRecord }>(res);
    return data.job;
  },

  // ====================================================
  // ADMIN ENDPOINTS
  // ====================================================
  async fetchAdminOverview(): Promise<AdminOverviewResponse> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/admin/research-drug-lab/overview', { headers });
    return parseJsonOrThrow<AdminOverviewResponse>(res);
  },

  async updateAdminSettings(
    updates: Partial<ResearchDrugLabAdminSettings>
  ): Promise<ResearchDrugLabAdminSettings> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/research-drug-lab/settings', {
      method: 'PUT',
      headers,
      body: JSON.stringify(updates),
    });
    const data = await parseJsonOrThrow<{ settings: ResearchDrugLabAdminSettings }>(res);
    return data.settings;
  },

  async updateAdminDataSource(
    sourceId: ResearchDataSourceId,
    updates: Partial<ResearchDrugLabDataSourceConfig>
  ): Promise<ResearchDrugLabDataSourceConfig> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/research-drug-lab/data-sources/${encodeURIComponent(sourceId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(updates),
    });
    const data = await parseJsonOrThrow<{ dataSource: ResearchDrugLabDataSourceConfig }>(res);
    return data.dataSource;
  },

  async updateAdminPrompt(
    promptId: string,
    updates: Partial<ResearchDrugLabPromptConfig>
  ): Promise<ResearchDrugLabPromptConfig> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/research-drug-lab/prompts/${encodeURIComponent(promptId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(updates),
    });
    const data = await parseJsonOrThrow<{ prompt: ResearchDrugLabPromptConfig }>(res);
    return data.prompt;
  },

  // ====================================================
  // CLIENT EXPORT CENTER HELPERS (REAL PDF / DOCX / CSV / JSON)
  // ====================================================
  exportJson(data: unknown, baseName: string) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, `${baseName.replace(/[^a-z0-9-_]+/gi, '_')}.json`);
  },

  exportCsv(headers: string[], rows: Array<Record<string, unknown>>, baseName: string) {
    const escapeCell = (val: unknown) => {
      const s = val === null || val === undefined ? '' : String(val);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      headers.map(escapeCell).join(','),
      ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBlobDownload(blob, `${baseName.replace(/[^a-z0-9-_]+/gi, '_')}.csv`);
  },

  exportResearchPdf(payload: {
    title: string;
    subtitle: string;
    sections: Array<{ heading: string; body: string }>;
  }) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 44;
    let y = 52;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    const titleLines = doc.splitTextToSize(payload.title, pageWidth - margin * 2);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 20 + 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(90, 100, 115);
    doc.text(`${payload.subtitle} • Generated ${new Date().toLocaleString()}`, margin, y);
    y += 22;

    doc.setDrawColor(210, 215, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;

    for (const sec of payload.sections) {
      if (y > 760) {
        doc.addPage();
        y = 52;
      }
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(sec.heading, margin, y);
      y += 16;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(40, 48, 60);
      const bodyLines = doc.splitTextToSize(sec.body || '—', pageWidth - margin * 2);
      for (const line of bodyLines) {
        if (y > 775) {
          doc.addPage();
          y = 52;
        }
        doc.text(line, margin, y);
        y += 14;
      }
      y += 10;
    }

    doc.save(`${payload.title.replace(/[^a-z0-9-_]+/gi, '_')}.pdf`);
  },

  async exportResearchDocx(payload: {
    title: string;
    subtitle: string;
    sections: Array<{ heading: string; body: string }>;
  }) {
    const children: Paragraph[] = [
      new Paragraph({
        text: payload.title,
        heading: HeadingLevel.TITLE,
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `${payload.subtitle} • Generated ${new Date().toLocaleString()}`,
            italics: true,
            size: 20,
            color: '64748B',
          }),
        ],
      }),
    ];

    for (const sec of payload.sections) {
      children.push(
        new Paragraph({
          text: sec.heading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 100 },
        }),
        new Paragraph({
          children: [new TextRun({ text: sec.body || '—', size: 22 })],
          spacing: { after: 120 },
        })
      );
    }

    const doc = new Document({ sections: [{ children }] });
    const blob = await Packer.toBlob(doc);
    triggerBlobDownload(blob, `${payload.title.replace(/[^a-z0-9-_]+/gi, '_')}.docx`);
  },

  handoffDraftToWritingStudio(payload: {
    title: string;
    objective: string;
    sections: Array<{ heading: string; body: string }>;
  }): string {
    const docId = `doc-rdl-${Date.now()}`;
    const existingRaw = localStorage.getItem('rxscholar_studio_documents');
    const docs = existingRaw ? JSON.parse(existingRaw) : [];
    const newDoc = {
      id: docId,
      title: payload.title,
      docType: 'research-paper',
      status: 'draft',
      citationStyle: 'vancouver',
      sections: payload.sections.map((s, idx) => ({
        id: `sec-${idx + 1}`,
        title: s.heading,
        content: s.body,
        order: idx + 1,
        wordCount: s.body.split(/\s+/).filter(Boolean).length,
      })),
      references: [],
      tags: ['Research & Drug Lab Export'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      wordCount: payload.sections.reduce((acc, s) => acc + s.body.split(/\s+/).filter(Boolean).length, 0),
    };
    localStorage.setItem('rxscholar_studio_documents', JSON.stringify([newDoc, ...docs]));
    localStorage.setItem('rxscholar_studio_active_doc_id', docId);
    return docId;
  },
};

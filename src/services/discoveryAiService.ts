import { auth } from '../firebase/config';
import type {
  DataIntegrityOverview,
  DiscoveryAgentMessage,
  DiscoveryAgentSession,
  DiscoveryCompoundRecord,
  DiscoveryComputeProviderId,
  DiscoveryJobRecord,
  DiscoveryProject,
  DiscoveryProteinRecord,
  DiscoveryReport,
  DiscoverySettings,
  DiscoveryToolStatus,
  DiscoveryWorkflow,
  DiscoveryWorkflowRun,
  DrugTargetInteractionRecord,
  DuplicatePolicySettings,
  DuplicateReviewItem,
  LeadOptimizationRecord,
  NaturalProductRecord,
  ProteinSequenceAnalysis,
  RecordMergeHistoryEntry,
} from '../types/discoveryAi';

async function getHeaders(): Promise<Record<string, string>> {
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

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = await getHeaders();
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

export interface DiscoveryBootstrapResponse {
  success: boolean;
  isAuthenticated: boolean;
  geminiConfigured: boolean;
  settings: Partial<DiscoverySettings>;
  toolsStatus: DiscoveryToolStatus[];
  workspace: {
    projects: DiscoveryProject[];
    proteins: DiscoveryProteinRecord[];
    compounds: DiscoveryCompoundRecord[];
    jobs: DiscoveryJobRecord[];
    workflows: DiscoveryWorkflow[];
    workflowRuns: DiscoveryWorkflowRun[];
    agentSessions: DiscoveryAgentSession[];
    leadOptimizations: LeadOptimizationRecord[];
    reports: DiscoveryReport[];
  };
}

export const DiscoveryAiClient = {
  bootstrap: () => apiJson<DiscoveryBootstrapResponse>('/api/discovery-ai/bootstrap'),

  getToolsStatus: () =>
    apiJson<{ success: boolean; geminiConfigured: boolean; tools: DiscoveryToolStatus[] }>(
      '/api/discovery-ai/tools/status'
    ),

  lookupProtein: (query: string, opts?: { projectId?: string; save?: boolean }) =>
    apiJson<{ success: boolean; protein: DiscoveryProteinRecord; warnings: string[]; duplicateNote?: string }>(
      '/api/discovery-ai/proteins/lookup',
      { method: 'POST', body: JSON.stringify({ query, ...opts }) }
    ),

  analyzeSequence: (sequence: string) =>
    apiJson<{ success: boolean; analysis: ProteinSequenceAnalysis }>(
      '/api/discovery-ai/proteins/analyze-sequence',
      { method: 'POST', body: JSON.stringify({ sequence }) }
    ),

  saveProtein: (protein: DiscoveryProteinRecord) =>
    apiJson<{ success: boolean; protein: DiscoveryProteinRecord }>('/api/discovery-ai/proteins/save', {
      method: 'POST',
      body: JSON.stringify({ protein }),
    }),

  fetchStructure: (source: 'rcsb' | 'alphafold', id: string, format: 'pdb' | 'cif' = 'pdb') =>
    apiJson<{
      success: boolean;
      content: string;
      format: 'pdb' | 'cif';
      sourceUrl: string;
      structureKind: 'experimental' | 'predicted';
      sha256: string;
    }>('/api/discovery-ai/structures/fetch', {
      method: 'POST',
      body: JSON.stringify({ source, id, format }),
    }),

  lookupCompound: (query: string, opts?: { projectId?: string; save?: boolean }) =>
    apiJson<{ success: boolean; compound: DiscoveryCompoundRecord; warnings: string[]; duplicateNote?: string }>(
      '/api/discovery-ai/compounds/lookup',
      { method: 'POST', body: JSON.stringify({ query, ...opts }) }
    ),

  saveCompound: (compound: DiscoveryCompoundRecord) =>
    apiJson<{ success: boolean; compound: DiscoveryCompoundRecord }>('/api/discovery-ai/compounds/save', {
      method: 'POST',
      body: JSON.stringify({ compound }),
    }),

  computeSimilarity: (smilesA: string, smilesB: string) =>
    apiJson<{
      success: boolean;
      tanimotoScore: number;
      sharedFeaturesCount: number;
      totalUnionFeatures: number;
      methodNote: string;
    }>('/api/discovery-ai/compounds/similarity', {
      method: 'POST',
      body: JSON.stringify({ smilesA, smilesB }),
    }),

  searchDti: (query: string) =>
    apiJson<{
      success: boolean;
      interactions: DrugTargetInteractionRecord[];
      queryType: 'target' | 'compound';
      warnings: string[];
    }>('/api/discovery-ai/dti/search', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  searchNaturalProducts: (query: string) =>
    apiJson<{
      success: boolean;
      records: NaturalProductRecord[];
      sourcesChecked: Array<{ source: string; status: 'ok' | 'unavailable'; note: string }>;
    }>('/api/discovery-ai/natural-products/search', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  searchLiterature: (query: string, limitPerSource = 5) =>
    apiJson<{ success: boolean; records: any[]; sourceStatuses: any[] }>(
      '/api/discovery-ai/literature/search',
      { method: 'POST', body: JSON.stringify({ query, limitPerSource }) }
    ),

  saveProject: (project: Partial<DiscoveryProject> & { title: string }) =>
    apiJson<{ success: boolean; project: DiscoveryProject }>('/api/discovery-ai/projects', {
      method: 'POST',
      body: JSON.stringify(project),
    }),

  deleteProject: (id: string) =>
    apiJson<{ success: boolean }>(`/api/discovery-ai/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  saveLeadOptimization: (payload: {
    parentName: string;
    parentSmiles: string;
    analogueName: string;
    analogueSmiles: string;
    modificationNote: string;
    projectId?: string;
  }) =>
    apiJson<{
      success: boolean;
      record: LeadOptimizationRecord;
      similarity: { tanimotoScore: number; sharedFeaturesCount: number; totalUnionFeatures: number; methodNote: string };
    }>('/api/discovery-ai/lead-opt', { method: 'POST', body: JSON.stringify(payload) }),

  submitJob: (payload: {
    providerId: DiscoveryComputeProviderId;
    jobType: DiscoveryJobRecord['jobType'];
    title: string;
    inputSummary: Record<string, unknown>;
    parameters: Record<string, unknown>;
    projectId?: string;
    idempotencyKey?: string;
  }) =>
    apiJson<{ success: boolean; job: DiscoveryJobRecord }>('/api/discovery-ai/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelJob: (jobId: string) =>
    apiJson<{ success: boolean; job: DiscoveryJobRecord }>(
      `/api/discovery-ai/jobs/${encodeURIComponent(jobId)}/cancel`,
      { method: 'POST' }
    ),

  saveWorkflow: (workflow: Partial<DiscoveryWorkflow> & { name: string; nodes: DiscoveryWorkflow['nodes']; edges: DiscoveryWorkflow['edges'] }) =>
    apiJson<{ success: boolean; workflow: DiscoveryWorkflow }>('/api/discovery-ai/workflows', {
      method: 'POST',
      body: JSON.stringify(workflow),
    }),

  deleteWorkflow: (id: string) =>
    apiJson<{ success: boolean }>(`/api/discovery-ai/workflows/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  validateWorkflow: (nodes: DiscoveryWorkflow['nodes'], edges: DiscoveryWorkflow['edges']) =>
    apiJson<{ success: boolean; valid: boolean; errors: string[]; warnings: string[]; order: string[] }>(
      '/api/discovery-ai/workflows/validate',
      { method: 'POST', body: JSON.stringify({ nodes, edges }) }
    ),

  executeWorkflow: (id: string, projectId?: string) =>
    apiJson<{ success: boolean; run: DiscoveryWorkflowRun }>(
      `/api/discovery-ai/workflows/${encodeURIComponent(id)}/execute`,
      { method: 'POST', body: JSON.stringify({ projectId }) }
    ),

  agentChat: (payload: {
    message: string;
    sessionId?: string;
    projectId?: string;
    targetHint?: string;
    compoundHint?: string;
  }) =>
    apiJson<{ success: boolean; session: DiscoveryAgentSession; reply: DiscoveryAgentMessage }>(
      '/api/discovery-ai/agent/chat',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  generateReport: (payload: {
    projectId?: string;
    title: string;
    objective: string;
    background?: string;
    targetSummary?: string;
    methodology?: string;
    comparativeAnalysis?: string;
    references?: DiscoveryReport['references'];
    idempotencyKey?: string;
  }) =>
    apiJson<{ success: boolean; report: DiscoveryReport }>('/api/discovery-ai/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin
  adminGetOverview: () =>
    apiJson<{
      success: boolean;
      settings: DiscoverySettings;
      tools: DiscoveryToolStatus[];
      geminiConfigured: boolean;
      stats: {
        totalProjects: number;
        totalProteins: number;
        totalCompounds: number;
        totalJobs: number;
        jobsByStatus: Record<string, number>;
        totalWorkflows: number;
        totalWorkflowRuns: number;
        totalAgentSessions: number;
        totalReports: number;
        recentJobs: DiscoveryJobRecord[];
        auditLogs: Array<{ id: string; actorId: string; action: string; detail: string; timestamp: string }>;
      };
    }>('/api/admin/discovery-ai/overview'),

  adminUpdateSettings: (patch: Partial<DiscoverySettings>) =>
    apiJson<{ success: boolean; settings: DiscoverySettings }>('/api/admin/discovery-ai/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  adminTestProvider: (providerId: DiscoveryComputeProviderId) =>
    apiJson<{ success: boolean; ok: boolean; status: string; message: string }>(
      `/api/admin/discovery-ai/tools/${encodeURIComponent(providerId)}/test`,
      { method: 'POST' }
    ),

  adminGetDataIntegrity: () =>
    apiJson<{ success: boolean; overview: DataIntegrityOverview }>('/api/admin/data-integrity/overview'),

  adminUpdateDuplicatePolicies: (patch: Partial<DuplicatePolicySettings>) =>
    apiJson<{ success: boolean; policies: DuplicatePolicySettings }>('/api/admin/data-integrity/policies', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  adminResolveDuplicateReview: (id: string, decision: 'merge' | 'keep_separate') =>
    apiJson<{ success: boolean; item: DuplicateReviewItem }>(
      `/api/admin/data-integrity/reviews/${encodeURIComponent(id)}/resolve`,
      { method: 'POST', body: JSON.stringify({ decision }) }
    ),

  adminRestoreMerge: (mergeId: string) =>
    apiJson<{ success: boolean; entry: RecordMergeHistoryEntry }>(
      `/api/admin/data-integrity/merges/${encodeURIComponent(mergeId)}/restore`,
      { method: 'POST' }
    ),
};

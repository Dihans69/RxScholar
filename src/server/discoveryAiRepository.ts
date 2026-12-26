import fs from 'node:fs';
import path from 'node:path';
import type {
  BindingPocketRecord,
  DiscoveryAgentSession,
  DiscoveryCompoundRecord,
  DiscoveryJobRecord,
  DiscoveryProject,
  DiscoveryProteinRecord,
  DiscoveryReport,
  DiscoverySettings,
  DiscoveryWorkflow,
  DiscoveryWorkflowRun,
  LeadOptimizationRecord,
} from '../types/discoveryAi';

const DB_PATH = path.resolve(process.cwd(), '.data', 'discovery-ai-db.json');

interface DiscoveryAuditLog {
  id: string;
  actorId: string;
  action: string;
  detail: string;
  timestamp: string;
}

interface DiscoveryDbSchema {
  projects: DiscoveryProject[];
  proteins: DiscoveryProteinRecord[];
  pockets: BindingPocketRecord[];
  compounds: DiscoveryCompoundRecord[];
  jobs: DiscoveryJobRecord[];
  workflows: DiscoveryWorkflow[];
  workflowRuns: DiscoveryWorkflowRun[];
  agentSessions: DiscoveryAgentSession[];
  leadOptimizations: LeadOptimizationRecord[];
  reports: DiscoveryReport[];
  settings: DiscoverySettings;
  auditLogs: DiscoveryAuditLog[];
}

function defaultSettings(): DiscoverySettings {
  return {
    discoveryEnabled: true,
    freeTierMonthlyJobs: 15,
    proTierMonthlyJobs: 200,
    maxConcurrentJobs: 3,
    defaultJobTimeoutSec: 300,
    defaultAgentModel: 'gemini-4-hydrogen',
    agentSystemPrompt:
      'You are the RxScholar Discovery Agent, an evidence-grounded computational drug discovery research assistant. Always distinguish between AI-generated suggestions, retrieved scientific evidence, computational predictions, and experimentally validated findings. Never fabricate docking scores, binding affinities, toxicity values, plant constituents, DOIs, or PMIDs.',
    toolTierAccess: {
      structure_prediction_engine: 'pro',
      pocket_detection_engine: 'free',
      docking_engine: 'free',
      virtual_screening_engine: 'pro',
      admet_engine: 'free',
      md_engine: 'enterprise',
      lead_optimization_engine: 'pro',
      blast_engine: 'free',
    },
    enabledDatabases: {
      uniprot: true,
      rcsb_pdb: true,
      alphafold: true,
      interpro: true,
      pubchem: true,
      chembl: true,
      openfda: true,
      lotus: true,
      europe_pmc: true,
      pubmed: true,
    },
    maxStorageMbPerUser: 250,
    updatedAt: new Date().toISOString(),
  };
}

function seedTemplateWorkflows(): DiscoveryWorkflow[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tpl_egfr_cancer_discovery',
      userId: 'system',
      name: 'Cancer Target Discovery — EGFR (Template)',
      description:
        'Pre-built example workflow demonstrating live target retrieval (UniProt/PDB/AlphaFold), sequence analysis, literature synthesis, reference inhibitor retrieval (ChEMBL/PubChem), and external compute steps (pocket detection, docking, ADMET) clearly marked if compute providers are unconfigured.',
      isTemplate: true,
      nodes: [
        { id: 'n1', type: 'research_question', label: 'Research Objective', x: 40, y: 60, params: { objective: 'Identify and prioritize small-molecule inhibitors of human EGFR kinase.' } },
        { id: 'n2', type: 'protein_retrieval', label: 'Retrieve EGFR Target', x: 280, y: 60, params: { query: 'P00533' } },
        { id: 'n3', type: 'sequence_analysis', label: 'Physicochemical Analysis', x: 520, y: 60, params: {} },
        { id: 'n4', type: 'ligand_retrieval', label: 'Retrieve Reference Ligand', x: 280, y: 210, params: { query: 'erlotinib' } },
        { id: 'n5', type: 'literature_analysis', label: 'Literature Evidence', x: 520, y: 210, params: { query: 'EGFR tyrosine kinase inhibitor resistance' } },
        { id: 'n6', type: 'pocket_detection', label: 'Detect Binding Pockets', x: 760, y: 60, params: { method: 'fpocket' } },
        { id: 'n7', type: 'molecular_docking', label: 'Molecular Docking', x: 760, y: 210, params: { engine: 'AutoDock Vina' } },
        { id: 'n8', type: 'admet_prediction', label: 'ADMET Profiling', x: 1000, y: 135, params: {} },
        { id: 'n9', type: 'report_generation', label: 'Compile Discovery Report', x: 1220, y: 135, params: { title: 'EGFR Discovery Workflow Report' } },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2' },
        { id: 'e2', from: 'n2', to: 'n3' },
        { id: 'e3', from: 'n1', to: 'n4' },
        { id: 'e4', from: 'n1', to: 'n5' },
        { id: 'e5', from: 'n3', to: 'n6' },
        { id: 'e6', from: 'n6', to: 'n7' },
        { id: 'e7', from: 'n4', to: 'n7' },
        { id: 'e8', from: 'n7', to: 'n8' },
        { id: 'e9', from: 'n5', to: 'n9' },
        { id: 'e10', from: 'n8', to: 'n9' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

class DiscoveryAiRepositoryClass {
  private state: DiscoveryDbSchema | null = null;

  private ensureLoaded(): DiscoveryDbSchema {
    if (this.state) return this.state;
    try {
      if (fs.existsSync(DB_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        this.state = {
          projects: Array.isArray(parsed.projects) ? parsed.projects : [],
          proteins: Array.isArray(parsed.proteins) ? parsed.proteins : [],
          pockets: Array.isArray(parsed.pockets) ? parsed.pockets : [],
          compounds: Array.isArray(parsed.compounds) ? parsed.compounds : [],
          jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
          workflows: Array.isArray(parsed.workflows) && parsed.workflows.length > 0 ? parsed.workflows : seedTemplateWorkflows(),
          workflowRuns: Array.isArray(parsed.workflowRuns) ? parsed.workflowRuns : [],
          agentSessions: Array.isArray(parsed.agentSessions) ? parsed.agentSessions : [],
          leadOptimizations: Array.isArray(parsed.leadOptimizations) ? parsed.leadOptimizations : [],
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          settings: { ...defaultSettings(), ...(parsed.settings || {}) },
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
        return this.state;
      }
    } catch {
      // Fall through to clean init
    }
    this.state = {
      projects: [],
      proteins: [],
      pockets: [],
      compounds: [],
      jobs: [],
      workflows: seedTemplateWorkflows(),
      workflowRuns: [],
      agentSessions: [],
      leadOptimizations: [],
      reports: [],
      settings: defaultSettings(),
      auditLogs: [],
    };
    this.persist();
    return this.state;
  }

  private persist(): void {
    if (!this.state) return;
    try {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
      fs.writeFileSync(DB_PATH, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (err) {
      console.error('[DiscoveryAiRepository] Persist error:', err);
    }
  }

  public addAudit(actorId: string, action: string, detail: string): void {
    const s = this.ensureLoaded();
    s.auditLogs.unshift({
      id: `daud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      actorId,
      action,
      detail,
      timestamp: new Date().toISOString(),
    });
    if (s.auditLogs.length > 400) s.auditLogs.length = 400;
    this.persist();
  }

  // Settings
  public getSettings(): DiscoverySettings {
    return this.ensureLoaded().settings;
  }

  public updateSettings(patch: Partial<DiscoverySettings>, actorId: string): DiscoverySettings {
    const s = this.ensureLoaded();
    s.settings = {
      ...s.settings,
      ...patch,
      toolTierAccess: { ...s.settings.toolTierAccess, ...(patch.toolTierAccess || {}) },
      enabledDatabases: { ...s.settings.enabledDatabases, ...(patch.enabledDatabases || {}) },
      updatedAt: new Date().toISOString(),
    };
    this.addAudit(actorId, 'settings_updated', 'Updated Discovery AI module configuration.');
    return s.settings;
  }

  // Projects
  public listProjects(userId: string): DiscoveryProject[] {
    return this.ensureLoaded().projects.filter((p) => p.userId === userId);
  }

  public getProject(userId: string, projectId: string): DiscoveryProject | undefined {
    return this.ensureLoaded().projects.find((p) => p.id === projectId && p.userId === userId);
  }

  public saveProject(project: Partial<DiscoveryProject> & { userId: string; title: string }): DiscoveryProject {
    const s = this.ensureLoaded();
    const now = new Date().toISOString();
    if (project.id) {
      const idx = s.projects.findIndex((p) => p.id === project.id && p.userId === project.userId);
      if (idx >= 0) {
        s.projects[idx] = { ...s.projects[idx], ...project, updatedAt: now };
        this.persist();
        return s.projects[idx];
      }
    }
    const created: DiscoveryProject = {
      id: `dprj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: project.userId,
      title: project.title.trim(),
      therapeuticArea: project.therapeuticArea || 'Oncology',
      disease: project.disease,
      targetName: project.targetName,
      organism: project.organism || 'Homo sapiens',
      objective: project.objective || '',
      proteinIds: project.proteinIds || [],
      compoundIds: project.compoundIds || [],
      shortlistedCompoundIds: project.shortlistedCompoundIds || [],
      pocketIds: project.pocketIds || [],
      jobIds: project.jobIds || [],
      workflowIds: project.workflowIds || [],
      linkedPaperIds: project.linkedPaperIds || [],
      reportIds: project.reportIds || [],
      notes: project.notes || '',
      status: project.status || 'active',
      createdAt: now,
      updatedAt: now,
    };
    s.projects.unshift(created);
    this.persist();
    return created;
  }

  public deleteProject(userId: string, projectId: string): boolean {
    const s = this.ensureLoaded();
    const before = s.projects.length;
    s.projects = s.projects.filter((p) => !(p.id === projectId && p.userId === userId));
    if (s.projects.length < before) {
      this.persist();
      return true;
    }
    return false;
  }

  // Proteins & Compounds
  public listProteins(userId: string): DiscoveryProteinRecord[] {
    return this.ensureLoaded().proteins.filter((p) => p.userId === userId);
  }

  public saveProtein(rec: DiscoveryProteinRecord): DiscoveryProteinRecord {
    const s = this.ensureLoaded();
    const idx = s.proteins.findIndex((p) => p.userId === rec.userId && p.id === rec.id);
    if (idx >= 0) s.proteins[idx] = rec;
    else s.proteins.unshift(rec);
    this.persist();
    return rec;
  }

  public listCompounds(userId: string): DiscoveryCompoundRecord[] {
    return this.ensureLoaded().compounds.filter((c) => c.userId === userId);
  }

  public saveCompound(rec: DiscoveryCompoundRecord): DiscoveryCompoundRecord {
    const s = this.ensureLoaded();
    const idx = s.compounds.findIndex((c) => c.userId === rec.userId && c.id === rec.id);
    if (idx >= 0) s.compounds[idx] = rec;
    else s.compounds.unshift(rec);
    this.persist();
    return rec;
  }

  // Jobs (idempotent)
  public listJobs(userId: string): DiscoveryJobRecord[] {
    return this.ensureLoaded().jobs.filter((j) => j.userId === userId);
  }

  public findJobByIdempotencyKey(userId: string, key: string): DiscoveryJobRecord | undefined {
    return this.ensureLoaded().jobs.find((j) => j.userId === userId && j.idempotencyKey === key);
  }

  public saveJob(job: DiscoveryJobRecord): DiscoveryJobRecord {
    const s = this.ensureLoaded();
    const idx = s.jobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) s.jobs[idx] = job;
    else s.jobs.unshift(job);
    this.persist();
    return job;
  }

  public countMonthlyJobs(userId: string): number {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    return this.ensureLoaded().jobs.filter(
      (j) => j.userId === userId && j.quotaCharged && new Date(j.createdAt) >= monthStart
    ).length;
  }

  // Workflows & Runs
  public listWorkflows(userId: string): DiscoveryWorkflow[] {
    return this.ensureLoaded().workflows.filter((w) => w.isTemplate || w.userId === userId);
  }

  public getWorkflow(userId: string, workflowId: string): DiscoveryWorkflow | undefined {
    return this.ensureLoaded().workflows.find((w) => w.id === workflowId && (w.isTemplate || w.userId === userId));
  }

  public saveWorkflow(wf: Partial<DiscoveryWorkflow> & { userId: string; name: string; nodes: DiscoveryWorkflow['nodes']; edges: DiscoveryWorkflow['edges'] }): DiscoveryWorkflow {
    const s = this.ensureLoaded();
    const now = new Date().toISOString();
    if (wf.id && !wf.id.startsWith('tpl_')) {
      const idx = s.workflows.findIndex((w) => w.id === wf.id && w.userId === wf.userId);
      if (idx >= 0) {
        s.workflows[idx] = { ...s.workflows[idx], ...wf, updatedAt: now };
        this.persist();
        return s.workflows[idx];
      }
    }
    const created: DiscoveryWorkflow = {
      id: `dwf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: wf.userId,
      projectId: wf.projectId,
      name: wf.name.trim(),
      description: wf.description || '',
      isTemplate: false,
      nodes: wf.nodes,
      edges: wf.edges,
      createdAt: now,
      updatedAt: now,
    };
    s.workflows.unshift(created);
    this.persist();
    return created;
  }

  public deleteWorkflow(userId: string, workflowId: string): boolean {
    const s = this.ensureLoaded();
    const before = s.workflows.length;
    s.workflows = s.workflows.filter((w) => !(w.id === workflowId && w.userId === userId && !w.isTemplate));
    if (s.workflows.length < before) {
      this.persist();
      return true;
    }
    return false;
  }

  public listWorkflowRuns(userId: string): DiscoveryWorkflowRun[] {
    return this.ensureLoaded().workflowRuns.filter((r) => r.userId === userId);
  }

  public saveWorkflowRun(run: DiscoveryWorkflowRun): DiscoveryWorkflowRun {
    const s = this.ensureLoaded();
    const idx = s.workflowRuns.findIndex((r) => r.id === run.id);
    if (idx >= 0) s.workflowRuns[idx] = run;
    else s.workflowRuns.unshift(run);
    this.persist();
    return run;
  }

  // Agent Sessions
  public listAgentSessions(userId: string): DiscoveryAgentSession[] {
    return this.ensureLoaded().agentSessions.filter((s) => s.userId === userId);
  }

  public getAgentSession(userId: string, sessionId: string): DiscoveryAgentSession | undefined {
    return this.ensureLoaded().agentSessions.find((s) => s.id === sessionId && s.userId === userId);
  }

  public saveAgentSession(session: DiscoveryAgentSession): DiscoveryAgentSession {
    const s = this.ensureLoaded();
    const idx = s.agentSessions.findIndex((x) => x.id === session.id && x.userId === session.userId);
    if (idx >= 0) s.agentSessions[idx] = session;
    else s.agentSessions.unshift(session);
    this.persist();
    return session;
  }

  // Lead Optimizations
  public listLeadOptimizations(userId: string): LeadOptimizationRecord[] {
    return this.ensureLoaded().leadOptimizations.filter((x) => x.userId === userId);
  }

  public saveLeadOptimization(rec: LeadOptimizationRecord): LeadOptimizationRecord {
    const s = this.ensureLoaded();
    s.leadOptimizations.unshift(rec);
    this.persist();
    return rec;
  }

  // Reports
  public listReports(userId: string): DiscoveryReport[] {
    return this.ensureLoaded().reports.filter((r) => r.userId === userId);
  }

  public saveReport(report: DiscoveryReport): DiscoveryReport {
    const s = this.ensureLoaded();
    const idx = s.reports.findIndex((r) => r.id === report.id);
    if (idx >= 0) s.reports[idx] = report;
    else s.reports.unshift(report);
    this.persist();
    return report;
  }

  // Admin Overview
  public getAdminStats() {
    const s = this.ensureLoaded();
    const byStatus: Record<string, number> = {};
    for (const j of s.jobs) {
      byStatus[j.status] = (byStatus[j.status] || 0) + 1;
    }
    return {
      totalProjects: s.projects.length,
      totalProteins: s.proteins.length,
      totalCompounds: s.compounds.length,
      totalJobs: s.jobs.length,
      jobsByStatus: byStatus,
      totalWorkflows: s.workflows.filter((w) => !w.isTemplate).length,
      totalWorkflowRuns: s.workflowRuns.length,
      totalAgentSessions: s.agentSessions.length,
      totalReports: s.reports.length,
      recentJobs: s.jobs.slice(0, 25),
      auditLogs: s.auditLogs.slice(0, 50),
    };
  }
}

export const DiscoveryAiRepository = new DiscoveryAiRepositoryClass();

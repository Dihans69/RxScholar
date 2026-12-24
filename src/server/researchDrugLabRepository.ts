import fs from 'node:fs';
import path from 'node:path';
import { IntegrationConfigService } from './integrationConfigService';
import type {
  AnalyticalMethodRecord,
  ComputationalJobRecord,
  DigitalNotebookEntryV2,
  DoEExperimentDesign,
  DrugCompoundProfile,
  DrugDiscoveryPipelineProject,
  DrugDiscoveryPipelineStage,
  FormulationBatchRecord,
  PKPDSimulationResult,
  ParsedDatasetSummary,
  ResearchDataSourceId,
  ResearchDrugLabAdminSettings,
  ResearchDrugLabAnalyticsSummary,
  ResearchDrugLabAuditLog,
  ResearchDrugLabDataSourceConfig,
  ResearchDrugLabPromptConfig,
  ResearchLabProjectType,
  ResearchLabProjectV2,
  ResearchQuestionRecord,
  SavedLiteratureCollection,
  SharedLabAIMode,
} from '../types/researchDrugLab';

const STORE_FILE = path.join(process.cwd(), '.data', 'research-drug-lab-db.json');

export const ALL_RESEARCH_PROJECT_TYPES: ResearchLabProjectType[] = [
  'Experimental Pharmacy Research',
  'Drug Formulation Study',
  'Pharmacology Research',
  'Medicinal Chemistry Research',
  'Computational Drug Design',
  'Analytical Method Development',
  'Nanotechnology Research',
  'Clinical Pharmacy Research',
  'Systematic Literature Review',
  'Academic Thesis Research',
  'PhD Dissertation Project',
  'Bioinformatics Research',
];

export const DEFAULT_17_DISCOVERY_STAGES: Array<{
  stageNumber: DrugDiscoveryPipelineStage['stageNumber'];
  title: string;
  phaseCategory: DrugDiscoveryPipelineStage['phaseCategory'];
  deliverableSummary: string;
}> = [
  { stageNumber: 1, title: 'Disease & Therapeutic Selection', phaseCategory: 'Discovery', deliverableSummary: 'Unmet clinical need & epidemiology dossier' },
  { stageNumber: 2, title: 'Target Identification', phaseCategory: 'Discovery', deliverableSummary: 'Gene/protein nomination from UniProt & pathways' },
  { stageNumber: 3, title: 'Target Validation', phaseCategory: 'Discovery', deliverableSummary: 'Genetic, knockdown & literature validation matrix' },
  { stageNumber: 4, title: 'Target Structural Exploration', phaseCategory: 'Discovery', deliverableSummary: 'PDB / AlphaFold cavity geometry & active residues' },
  { stageNumber: 5, title: 'Assay Strategy Design', phaseCategory: 'Discovery', deliverableSummary: 'Biochemical IC50 / cell-based primary screen plan' },
  { stageNumber: 6, title: 'Hit Identification', phaseCategory: 'Discovery', deliverableSummary: 'ChEMBL / PubChem screening hits & triage' },
  { stageNumber: 7, title: 'Hit-to-Lead Selection', phaseCategory: 'Discovery', deliverableSummary: 'Chemical series clustering & tractable scaffolds' },
  { stageNumber: 8, title: 'Molecular Docking & Interaction Analysis', phaseCategory: 'Discovery', deliverableSummary: 'Vina / worker binding pose & H-bond analysis' },
  { stageNumber: 9, title: 'Lead Optimization', phaseCategory: 'Discovery', deliverableSummary: 'Potency vs selectivity SAR iterations' },
  { stageNumber: 10, title: 'Physicochemical & Drug-Likeness Profiling', phaseCategory: 'Discovery', deliverableSummary: 'Lipinski, Veber, TPSA, logP & QED checks' },
  { stageNumber: 11, title: 'ADMET Evaluation', phaseCategory: 'Preclinical', deliverableSummary: 'Absorption, CYP, hERG & clearance profiling' },
  { stageNumber: 12, title: 'PK/PD Educational Modeling', phaseCategory: 'Preclinical', deliverableSummary: 'Exposure-response & dosing interval exploration' },
  { stageNumber: 13, title: 'Preclinical Efficacy Plan', phaseCategory: 'Preclinical', deliverableSummary: 'In vivo disease model protocol & biomarkers' },
  { stageNumber: 14, title: 'Preclinical Toxicology & Safety Plan', phaseCategory: 'Preclinical', deliverableSummary: 'MTD, hERG telemetry, Ames & 28-day GLP plan' },
  { stageNumber: 15, title: 'Formulation & Route Strategy', phaseCategory: 'Preclinical', deliverableSummary: 'BCS classification, salt/cocrystal & delivery form' },
  { stageNumber: 16, title: 'Clinical Trial Strategy (Phase I–III)', phaseCategory: 'Clinical & Regulatory', deliverableSummary: 'FIH SAD/MAD, Phase II PoC & Phase III endpoints' },
  { stageNumber: 17, title: 'Regulatory Submission Readiness (IND/NDA)', phaseCategory: 'Clinical & Regulatory', deliverableSummary: 'CTD Module 2/3/4/5 & IND completeness audit' },
];

interface AIUsageRecord {
  id: string;
  userId: string;
  mode: SharedLabAIMode | string;
  modelUsed: string;
  success: boolean;
  errorMessage?: string;
  durationMs: number;
  timestamp: string;
}

interface PersistedLabState {
  projects: Record<string, ResearchLabProjectV2>;
  literatureCollections: Record<string, SavedLiteratureCollection>;
  questions: Record<string, ResearchQuestionRecord>;
  experimentalDesigns: Record<string, DoEExperimentDesign>;
  formulations: Record<string, FormulationBatchRecord>;
  analyticalMethods: Record<string, AnalyticalMethodRecord>;
  datasets: Record<string, ParsedDatasetSummary>;
  notebookEntries: Record<string, DigitalNotebookEntryV2>;
  discoveryProjects: Record<string, DrugDiscoveryPipelineProject>;
  savedCompounds: Record<string, DrugCompoundProfile & { userId: string }>;
  pkpdSimulations: Record<string, PKPDSimulationResult & { id: string; userId: string; title: string; createdAt: string }>;
  jobs: Record<string, ComputationalJobRecord>;
  dataSources: Record<ResearchDataSourceId, ResearchDrugLabDataSourceConfig>;
  prompts: Record<string, ResearchDrugLabPromptConfig>;
  settings: ResearchDrugLabAdminSettings;
  aiUsageLogs: AIUsageRecord[];
  auditLogs: ResearchDrugLabAuditLog[];
}

function defaultDataSources(): Record<ResearchDataSourceId, ResearchDrugLabDataSourceConfig> {
  return {
    pubmed: {
      sourceId: 'pubmed',
      displayName: 'PubMed / NCBI E-Utilities',
      category: 'Literature',
      baseUrl: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: Boolean(process.env.NCBI_API_KEY),
      rateLimitPerMinute: 180,
      attributionNotice: 'National Library of Medicine (NCBI PubMed)',
    },
    europe_pmc: {
      sourceId: 'europe_pmc',
      displayName: 'Europe PMC Open Literature',
      category: 'Literature',
      baseUrl: 'https://www.ebi.ac.uk/europepmc/webservices/rest',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 120,
      attributionNotice: 'EMBL-EBI Europe PMC',
    },
    crossref: {
      sourceId: 'crossref',
      displayName: 'Crossref DOI Registry',
      category: 'Literature',
      baseUrl: 'https://api.crossref.org/works',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 120,
      attributionNotice: 'Crossref Metadata API',
    },
    openalex: {
      sourceId: 'openalex',
      displayName: 'OpenAlex Scholarly Graph',
      category: 'Literature',
      baseUrl: 'https://api.openalex.org/works',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: Boolean(process.env.OPENALEX_API_KEY),
      rateLimitPerMinute: 120,
      attributionNotice: 'OpenAlex Open Research Index',
    },
    clinicaltrials: {
      sourceId: 'clinicaltrials',
      displayName: 'ClinicalTrials.gov v2',
      category: 'Clinical & Regulatory',
      baseUrl: 'https://clinicaltrials.gov/api/v2/studies',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 90,
      attributionNotice: 'U.S. National Library of Medicine ClinicalTrials.gov',
    },
    semantic_scholar: {
      sourceId: 'semantic_scholar',
      displayName: 'Semantic Scholar Graph',
      category: 'Literature',
      baseUrl: 'https://api.semanticscholar.org/graph/v1',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 30,
      attributionNotice: 'Allen Institute Semantic Scholar API',
    },
    pubchem: {
      sourceId: 'pubchem',
      displayName: 'PubChem PUG REST',
      category: 'Chemistry',
      baseUrl: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 180,
      attributionNotice: 'NCBI PubChem Compound Database',
    },
    chembl: {
      sourceId: 'chembl',
      displayName: 'EMBL-EBI ChEMBL',
      category: 'Chemistry',
      baseUrl: 'https://www.ebi.ac.uk/chembl/api/data',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 90,
      attributionNotice: 'EMBL-EBI ChEMBL Bioactivity Database',
    },
    uniprot: {
      sourceId: 'uniprot',
      displayName: 'UniProt Protein Knowledgebase',
      category: 'Biology & Structures',
      baseUrl: 'https://rest.uniprot.org',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 120,
      attributionNotice: 'UniProt Consortium',
    },
    pdb: {
      sourceId: 'pdb',
      displayName: 'RCSB Protein Data Bank',
      category: 'Biology & Structures',
      baseUrl: 'https://data.rcsb.org/rest/v1',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 120,
      attributionNotice: 'RCSB PDB',
    },
    alphafold: {
      sourceId: 'alphafold',
      displayName: 'AlphaFold Protein Structure DB',
      category: 'Biology & Structures',
      baseUrl: 'https://alphafold.ebi.ac.uk/api',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 90,
      attributionNotice: 'DeepMind / EMBL-EBI AlphaFold DB',
    },
    openfda: {
      sourceId: 'openfda',
      displayName: 'OpenFDA Drug Labeling & Events',
      category: 'Clinical & Regulatory',
      baseUrl: 'https://api.fda.gov/drug',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 60,
      attributionNotice: 'U.S. FDA OpenFDA API',
    },
    dailymed: {
      sourceId: 'dailymed',
      displayName: 'NIH DailyMed Drug Labels',
      category: 'Clinical & Regulatory',
      baseUrl: 'https://dailymed.nlm.nih.gov/dailymed/services/v2',
      isEnabled: true,
      requiresApiKey: false,
      hasApiKeyConfigured: false,
      rateLimitPerMinute: 90,
      attributionNotice: 'NIH NLM DailyMed',
    },
  };
}

function defaultPrompts(): Record<string, ResearchDrugLabPromptConfig> {
  const now = new Date().toISOString();
  const defs: Array<{ mode: SharedLabAIMode; title: string; systemInstruction: string }> = [
    {
      mode: 'Research Planner',
      title: 'Experimental & Study Architecture Planner',
      systemInstruction:
        'You are the RxScholar Research Planner. Design clear, realistic pharmaceutical research study plans, milestones, controls, sample sizes, and ethics checklists without inventing empirical results or references.',
    },
    {
      mode: 'Literature Analyst',
      title: 'Evidence-Grounded Literature Analyst',
      systemInstruction:
        'You are the RxScholar Literature Analyst. Synthesize ONLY the retrieved literature records provided to you. Never invent PMIDs, DOIs, authors, or clinical numbers. Distinguish [Verified Source Finding] from [AI Gap Inference].',
    },
    {
      mode: 'Medicinal Chemist',
      title: 'Medicinal Chemistry & SAR Strategist',
      systemInstruction:
        'You are the RxScholar Medicinal Chemist. Analyze functional groups, Lipinski/Veber properties, bioisosteres, and SAR tradeoffs transparently. Label all computational predictions vs. experimentally verified bioactivity.',
    },
    {
      mode: 'Formulation Scientist',
      title: 'Pharmaceutics & Drug Delivery Scientist',
      systemInstruction:
        'You are the RxScholar Formulation Scientist. Advise on excipient compatibility, BCS classification, ICH Q8 QbD/DoE critical process parameters, and nanocarrier characterization without fabricating dissolution or stability values.',
    },
    {
      mode: 'Bioinformatics Assistant',
      title: 'Bioinformatics & Structural Target Assistant',
      systemInstruction:
        'You are the RxScholar Bioinformatics Assistant. Interpret real UniProt, RCSB PDB, and AlphaFold target metadata, binding domains, and conserved sequence motifs honestly.',
    },
    {
      mode: 'Data & Statistics Assistant',
      title: 'Biostatistics & Analytical Results Interpreter',
      systemInstruction:
        'You are the RxScholar Biostatistics Assistant. Interpret only the user-computed statistical outputs (t-test, ANOVA, regression, f1/f2, stability t90). Clearly note assumptions, sample-size limitations, and non-significance.',
    },
    {
      mode: 'Scientific Writing Assistant',
      title: 'Manuscript, Thesis & Regulatory Writer',
      systemInstruction:
        'You are the RxScholar Scientific Writing Assistant. Structure IMRAD manuscripts, dissertation chapters, and methods summaries using user observations and verified sources only.',
    },
  ];
  const out: Record<string, ResearchDrugLabPromptConfig> = {};
  defs.forEach((d, idx) => {
    const id = `prompt_${idx + 1}_${d.mode.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    out[id] = {
      id,
      mode: d.mode,
      title: d.title,
      systemInstruction: d.systemInstruction,
      temperatureNote: 'Low reasoning temperature (0.2) for scientific precision',
      isActive: true,
      updatedAt: now,
    };
  });
  return out;
}

function defaultSettings(): ResearchDrugLabAdminSettings {
  return {
    id: 'global',
    researchLabEnabled: true,
    drugLabEnabled: true,
    aiAssistantEnabled: true,
    dockingExecutionEnabled: true,
    admetExecutionEnabled: true,
    pkpdSimulatorEnabled: true,
    dailyAiLimitFree: 25,
    dailyAiLimitPro: 250,
    dailyComputeLimitFree: 40,
    dailyComputeLimitPro: 500,
    maxUploadSizeMb: 20,
    enabledResearchTypes: [...ALL_RESEARCH_PROJECT_TYPES],
    dockingSetupMessage:
      'External molecular docking microservice (AutoDock Vina / GNINA) is required for real 3D affinity calculations. Configure docking_engine in Admin → API & Integrations.',
    admetSetupMessage:
      'External ADMET ML prediction microservice (RDKit / DeepChem / ADMETlab) is required for predicted toxicity/clearance scoring. Configure admet_engine in Admin → API & Integrations.',
    updatedBy: 'system',
    updatedAt: new Date().toISOString(),
  };
}

class ResearchDrugLabRepositoryClass {
  private state: PersistedLabState;

  constructor() {
    this.state = {
      projects: {},
      literatureCollections: {},
      questions: {},
      experimentalDesigns: {},
      formulations: {},
      analyticalMethods: {},
      datasets: {},
      notebookEntries: {},
      discoveryProjects: {},
      savedCompounds: {},
      pkpdSimulations: {},
      jobs: {},
      dataSources: defaultDataSources(),
      prompts: defaultPrompts(),
      settings: defaultSettings(),
      aiUsageLogs: [],
      auditLogs: [],
    };
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedLabState>;
      if (parsed && typeof parsed === 'object') {
        this.state = {
          ...this.state,
          ...parsed,
          dataSources: { ...defaultDataSources(), ...(parsed.dataSources || {}) },
          prompts: { ...defaultPrompts(), ...(parsed.prompts || {}) },
          settings: { ...defaultSettings(), ...(parsed.settings || {}) },
        };
      }
    } catch {
      // Safe fallback to in-memory seed
    }
  }

  private persist(): void {
    try {
      const dir = path.dirname(STORE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore read-only disk environments
    }
  }

  private async mirrorDoc(collectionName: string, docId: string, data: unknown): Promise<void> {
    const fsDb = IntegrationConfigService.getAdminFirestore();
    if (!fsDb) return;
    try {
      await fsDb.collection(collectionName).doc(docId).set(data as Record<string, unknown>, { merge: true });
    } catch {
      // Graceful preview degradation
    }
  }

  public logAudit(actorUid: string, actorEmail: string, action: string, section: string, details: string): void {
    const entry: ResearchDrugLabAuditLog = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      actorUid,
      actorEmail,
      action,
      section,
      details,
      timestamp: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(entry);
    if (this.state.auditLogs.length > 500) this.state.auditLogs.length = 500;
    this.persist();
    void this.mirrorDoc('researchAuditLogs', entry.id, entry);
  }

  public logAIUsage(record: Omit<AIUsageRecord, 'id' | 'timestamp'>): void {
    const item: AIUsageRecord = {
      ...record,
      id: `aiu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.aiUsageLogs.unshift(item);
    if (this.state.aiUsageLogs.length > 1000) this.state.aiUsageLogs.length = 1000;
    this.persist();
    void this.mirrorDoc('researchAIUsageLogs', item.id, item);
  }

  // Settings & CMS
  public getSettings(): ResearchDrugLabAdminSettings {
    return this.state.settings;
  }

  public updateSettings(
    patch: Partial<ResearchDrugLabAdminSettings>,
    actorUid: string,
    actorEmail: string
  ): ResearchDrugLabAdminSettings {
    this.state.settings = {
      ...this.state.settings,
      ...patch,
      id: 'global',
      updatedBy: actorEmail,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    void this.mirrorDoc('researchLabSettings', 'global', this.state.settings);
    this.logAudit(actorUid, actorEmail, 'UPDATE_SETTINGS', 'Settings', 'Updated Research & Drug Lab global settings');
    return this.state.settings;
  }

  public listDataSources(): ResearchDrugLabDataSourceConfig[] {
    return Object.values(this.state.dataSources);
  }

  public updateDataSource(
    sourceId: ResearchDataSourceId,
    patch: Partial<ResearchDrugLabDataSourceConfig>,
    actorUid: string,
    actorEmail: string
  ): ResearchDrugLabDataSourceConfig | null {
    const current = this.state.dataSources[sourceId];
    if (!current) return null;
    this.state.dataSources[sourceId] = { ...current, ...patch, sourceId };
    this.persist();
    void this.mirrorDoc('researchDataSources', sourceId, this.state.dataSources[sourceId]);
    this.logAudit(actorUid, actorEmail, 'UPDATE_DATA_SOURCE', 'Data Sources', `Updated ${sourceId}`);
    return this.state.dataSources[sourceId];
  }

  public listPrompts(): ResearchDrugLabPromptConfig[] {
    return Object.values(this.state.prompts);
  }

  public updatePrompt(
    promptId: string,
    patch: Partial<ResearchDrugLabPromptConfig>,
    actorUid: string,
    actorEmail: string
  ): ResearchDrugLabPromptConfig | null {
    const cur = this.state.prompts[promptId];
    if (!cur) return null;
    this.state.prompts[promptId] = { ...cur, ...patch, id: promptId, updatedAt: new Date().toISOString() };
    this.persist();
    this.logAudit(actorUid, actorEmail, 'UPDATE_PROMPT', 'AI Prompts', `Updated prompt ${promptId}`);
    return this.state.prompts[promptId];
  }

  public listAuditLogs(): ResearchDrugLabAuditLog[] {
    return this.state.auditLogs;
  }

  public getAnalyticsSummary(): ResearchDrugLabAnalyticsSummary {
    const jobs = Object.values(this.state.jobs);
    const jobsByStatus: Record<string, number> = {};
    for (const j of jobs) {
      jobsByStatus[j.status] = (jobsByStatus[j.status] || 0) + 1;
    }
    return {
      totalProjects: Object.keys(this.state.projects).length,
      totalNotebooks: Object.keys(this.state.notebookEntries).length,
      totalFormulations: Object.keys(this.state.formulations).length,
      totalDatasets: Object.keys(this.state.datasets).length,
      totalPipelines: Object.keys(this.state.discoveryProjects).length,
      totalJobs: jobs.length,
      jobsByStatus,
      aiRequestsCount: this.state.aiUsageLogs.length,
      recentErrorsCount: this.state.aiUsageLogs.filter((l) => !l.success).length + (jobsByStatus.failed || 0),
    };
  }

  public checkDailyQuota(userId: string, kind: 'ai' | 'compute', isPro = false): { allowed: boolean; used: number; limit: number } {
    const today = new Date().toISOString().slice(0, 10);
    if (kind === 'ai') {
      const limit = isPro ? this.state.settings.dailyAiLimitPro : this.state.settings.dailyAiLimitFree;
      const used = this.state.aiUsageLogs.filter((l) => l.userId === userId && l.timestamp.startsWith(today)).length;
      return { allowed: used < limit, used, limit };
    }
    const limit = isPro ? this.state.settings.dailyComputeLimitPro : this.state.settings.dailyComputeLimitFree;
    const used = Object.values(this.state.jobs).filter((j) => j.userId === userId && j.createdAt.startsWith(today)).length;
    return { allowed: used < limit, used, limit };
  }

  // Projects
  public listProjects(userId: string): ResearchLabProjectV2[] {
    return Object.values(this.state.projects)
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveProject(project: Omit<ResearchLabProjectV2, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): ResearchLabProjectV2 {
    const now = new Date().toISOString();
    const existing = project.id ? this.state.projects[project.id] : undefined;
    const id = existing?.id || project.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: ResearchLabProjectV2 = {
      ...existing,
      ...project,
      id,
      linkedPaperIds: project.linkedPaperIds || existing?.linkedPaperIds || [],
      linkedCompoundCids: project.linkedCompoundCids || existing?.linkedCompoundCids || [],
      linkedProteinIds: project.linkedProteinIds || existing?.linkedProteinIds || [],
      linkedFormulationIds: project.linkedFormulationIds || existing?.linkedFormulationIds || [],
      linkedDoEIds: project.linkedDoEIds || existing?.linkedDoEIds || [],
      linkedDatasetIds: project.linkedDatasetIds || existing?.linkedDatasetIds || [],
      linkedNotebookIds: project.linkedNotebookIds || existing?.linkedNotebookIds || [],
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.state.projects[id] = record;
    this.persist();
    void this.mirrorDoc('researchProjects', id, record);
    return record;
  }

  public deleteProject(userId: string, id: string): boolean {
    const item = this.state.projects[id];
    if (!item || item.userId !== userId) return false;
    delete this.state.projects[id];
    this.persist();
    return true;
  }

  // Literature Collections
  public listCollections(userId: string): SavedLiteratureCollection[] {
    return Object.values(this.state.literatureCollections)
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveCollection(input: Omit<SavedLiteratureCollection, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): SavedLiteratureCollection {
    const now = new Date().toISOString();
    const existing = input.id ? this.state.literatureCollections[input.id] : undefined;
    const id = existing?.id || input.id || `litcol_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: SavedLiteratureCollection = {
      ...existing,
      ...input,
      id,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.state.literatureCollections[id] = record;
    this.persist();
    void this.mirrorDoc('researchLiteratureCollections', id, record);
    return record;
  }

  // Research Questions
  public listQuestions(userId: string): ResearchQuestionRecord[] {
    return Object.values(this.state.questions)
      .filter((q) => q.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public saveQuestion(input: Omit<ResearchQuestionRecord, 'id' | 'createdAt'> & { id?: string }): ResearchQuestionRecord {
    const id = input.id || `rq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: ResearchQuestionRecord = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    this.state.questions[id] = record;
    this.persist();
    void this.mirrorDoc('researchQuestions', id, record);
    return record;
  }

  // DoE Designs
  public listDoEDesigns(userId: string): DoEExperimentDesign[] {
    return Object.values(this.state.experimentalDesigns)
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveDoEDesign(design: DoEExperimentDesign): DoEExperimentDesign {
    const now = new Date().toISOString();
    const record: DoEExperimentDesign = {
      ...design,
      createdAt: design.createdAt || now,
      updatedAt: now,
    };
    this.state.experimentalDesigns[record.id] = record;
    this.persist();
    void this.mirrorDoc('researchExperimentalDesigns', record.id, record);
    return record;
  }

  // Formulations
  public listFormulations(userId: string): FormulationBatchRecord[] {
    return Object.values(this.state.formulations)
      .filter((f) => f.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveFormulation(input: Omit<FormulationBatchRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): FormulationBatchRecord {
    const now = new Date().toISOString();
    const existing = input.id ? this.state.formulations[input.id] : undefined;
    const id = existing?.id || input.id || `form_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: FormulationBatchRecord = {
      ...existing,
      ...input,
      id,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.state.formulations[id] = record;
    this.persist();
    void this.mirrorDoc('researchFormulations', id, record);
    return record;
  }

  // Analytical Methods
  public listAnalyticalMethods(userId: string): AnalyticalMethodRecord[] {
    return Object.values(this.state.analyticalMethods)
      .filter((m) => m.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveAnalyticalMethod(input: Omit<AnalyticalMethodRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): AnalyticalMethodRecord {
    const now = new Date().toISOString();
    const existing = input.id ? this.state.analyticalMethods[input.id] : undefined;
    const id = existing?.id || input.id || `ana_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: AnalyticalMethodRecord = {
      ...existing,
      ...input,
      id,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.state.analyticalMethods[id] = record;
    this.persist();
    void this.mirrorDoc('researchAnalyticalMethods', id, record);
    return record;
  }

  // Datasets
  public listDatasets(userId: string): ParsedDatasetSummary[] {
    return Object.values(this.state.datasets)
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getDataset(userId: string, datasetId: string): ParsedDatasetSummary | null {
    const ds = this.state.datasets[datasetId];
    if (!ds || ds.userId !== userId) return null;
    return ds;
  }

  public saveDataset(dataset: ParsedDatasetSummary): ParsedDatasetSummary {
    this.state.datasets[dataset.datasetId] = dataset;
    this.persist();
    void this.mirrorDoc('researchDatasets', dataset.datasetId, {
      ...dataset,
      allRows: dataset.allRows.slice(0, 100), // avoid Firestore 1MB doc limit on large CSVs
    });
    return dataset;
  }

  // Versioned Digital Lab Notebook
  public listNotebookEntries(userId: string): DigitalNotebookEntryV2[] {
    return Object.values(this.state.notebookEntries)
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveNotebookEntry(
    input: Omit<DigitalNotebookEntryV2, 'id' | 'versionNumber' | 'versions' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      editedBy?: string;
      changeNote?: string;
    }
  ): DigitalNotebookEntryV2 {
    const now = new Date().toISOString();
    const existing = input.id ? this.state.notebookEntries[input.id] : undefined;
    if (existing && existing.status === 'Signed & Locked') {
      throw new Error('This notebook entry is Signed & Locked and cannot be overwritten. Create an addendum or new revision entry.');
    }
    const id = existing?.id || input.id || `eln_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextVersionNumber = existing ? existing.versionNumber + 1 : 1;
    const newSnapshot = {
      versionNumber: nextVersionNumber,
      editedBy: input.editedBy || input.userId,
      editedAt: now,
      changeNote: input.changeNote || (existing ? 'Updated experimental record' : 'Initial entry created'),
      snapshotSummary: `${input.title} — ${input.measurements.length} measurements, ${input.observations.slice(0, 80)}`,
    };
    const record: DigitalNotebookEntryV2 = {
      id,
      userId: input.userId,
      projectId: input.projectId,
      experimentCode: input.experimentCode,
      title: input.title,
      status: input.status,
      aim: input.aim,
      hypothesis: input.hypothesis,
      protocolSteps: input.protocolSteps || [],
      materials: input.materials || [],
      observations: input.observations || '',
      measurements: input.measurements || [],
      conclusions: input.conclusions || '',
      tags: input.tags || [],
      attachments: input.attachments || [],
      versionNumber: nextVersionNumber,
      versions: existing ? [newSnapshot, ...existing.versions] : [newSnapshot],
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.state.notebookEntries[id] = record;
    this.persist();
    void this.mirrorDoc('researchNotebookEntries', id, record);
    return record;
  }

  // 17-Stage Drug Discovery Pipelines
  public listDiscoveryProjects(userId: string): DrugDiscoveryPipelineProject[] {
    return Object.values(this.state.discoveryProjects)
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public createDiscoveryProject(input: {
    userId: string;
    title: string;
    therapeuticArea: string;
    targetName: string;
    uniprotAccession?: string;
    pdbId?: string;
    leadCompoundName?: string;
    leadSmiles?: string;
  }): DrugDiscoveryPipelineProject {
    const now = new Date().toISOString();
    const id = `ddp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const stages: DrugDiscoveryPipelineStage[] = DEFAULT_17_DISCOVERY_STAGES.map((s, idx) => ({
      stageNumber: s.stageNumber,
      title: s.title,
      phaseCategory: s.phaseCategory,
      status: idx === 0 ? 'in_progress' : 'pending',
      deliverableSummary: s.deliverableSummary,
      notes: '',
      verifiedArtifactsCount: 0,
      updatedAt: now,
    }));
    const record: DrugDiscoveryPipelineProject = {
      id,
      userId: input.userId,
      title: input.title,
      therapeuticArea: input.therapeuticArea,
      targetName: input.targetName,
      uniprotAccession: input.uniprotAccession,
      pdbId: input.pdbId,
      leadCompoundName: input.leadCompoundName,
      leadSmiles: input.leadSmiles,
      currentStage: 1,
      stages,
      createdAt: now,
      updatedAt: now,
    };
    this.state.discoveryProjects[id] = record;
    this.persist();
    void this.mirrorDoc('drugDiscoveryProjects', id, record);
    return record;
  }

  public updateDiscoveryProjectStage(
    userId: string,
    projectId: string,
    stageNumber: number,
    patch: Partial<Pick<DrugDiscoveryPipelineStage, 'status' | 'notes' | 'verifiedArtifactsCount'>>
  ): DrugDiscoveryPipelineProject | null {
    const proj = this.state.discoveryProjects[projectId];
    if (!proj || proj.userId !== userId) return null;
    const now = new Date().toISOString();
    proj.stages = proj.stages.map((s) =>
      s.stageNumber === stageNumber ? { ...s, ...patch, updatedAt: now } : s
    );
    proj.currentStage = stageNumber as DrugDiscoveryPipelineProject['currentStage'];
    proj.updatedAt = now;
    this.persist();
    void this.mirrorDoc('drugDiscoveryProjects', projectId, proj);
    return proj;
  }

  // Saved Drug Compounds
  public listSavedCompounds(userId: string): Array<DrugCompoundProfile & { userId: string }> {
    return Object.values(this.state.savedCompounds)
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt));
  }

  public saveCompound(userId: string, compound: DrugCompoundProfile): DrugCompoundProfile & { userId: string } {
    const key = `${userId}_${compound.id}`;
    const rec = { ...compound, userId };
    this.state.savedCompounds[key] = rec;
    this.persist();
    void this.mirrorDoc('drugSavedCompounds', key, rec);
    return rec;
  }

  // PK/PD Simulations
  public listPkpdSimulations(userId: string) {
    return Object.values(this.state.pkpdSimulations)
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public savePkpdSimulation(userId: string, title: string, sim: PKPDSimulationResult) {
    const id = `pkpd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = { id, userId, title, ...sim, createdAt: new Date().toISOString() };
    this.state.pkpdSimulations[id] = record;
    this.persist();
    void this.mirrorDoc('drugPkpdSimulations', id, record);
    return record;
  }

  // Computational Job Queue
  public listJobs(userId: string): ComputationalJobRecord[] {
    return Object.values(this.state.jobs)
      .filter((j) => j.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public saveJob(job: ComputationalJobRecord): ComputationalJobRecord {
    this.state.jobs[job.id] = job;
    this.persist();
    void this.mirrorDoc('computationalJobs', job.id, job);
    return job;
  }

  public cancelJob(userId: string, jobId: string): ComputationalJobRecord | null {
    const job = this.state.jobs[jobId];
    if (!job || job.userId !== userId) return null;
    if (job.status === 'queued' || job.status === 'running') {
      job.status = 'cancelled';
      job.updatedAt = new Date().toISOString();
      this.persist();
      void this.mirrorDoc('computationalJobs', jobId, job);
    }
    return job;
  }

  // Global Search across user's saved research artifacts
  public searchUserWorkspace(userId: string, queryText: string) {
    const q = queryText.trim().toLowerCase();
    return {
      projects: this.listProjects(userId).filter((p) => p.title.toLowerCase().includes(q) || p.objective.toLowerCase().includes(q)),
      notebooks: this.listNotebookEntries(userId).filter((n) => n.title.toLowerCase().includes(q) || n.aim.toLowerCase().includes(q)),
      formulations: this.listFormulations(userId).filter((f) => f.title.toLowerCase().includes(q) || f.apiName.toLowerCase().includes(q)),
      compounds: this.listSavedCompounds(userId).filter((c) => c.name.toLowerCase().includes(q) || c.smiles.toLowerCase().includes(q)),
      pipelines: this.listDiscoveryProjects(userId).filter((p) => p.title.toLowerCase().includes(q) || p.targetName.toLowerCase().includes(q)),
    };
  }
}

export const ResearchDrugLabRepository = new ResearchDrugLabRepositoryClass();

import fs from 'fs';
import path from 'path';
import type {
  ResearchPaperRecord,
  ResearchTopicRecord,
  EducationalContentRecord,
  ResearchUpdateRecord,
  SourceRegistryRecord,
  ResearchJobRecord,
  ContentReviewRecord,
  ContentVersionSnapshot,
  AdminAuditLogRecord,
  PubMedQueryConfig,
  AiBudgetConfig,
  AiUsageTracker,
  ScheduleTaskConfig,
  FreshnessAlertRecord,
  PipelinePolicyConfig,
  UserTopicNotificationRecord,
} from '../types/researchIntelligence';

export interface KnowledgeDbState {
  researchPapers: ResearchPaperRecord[];
  researchTopics: ResearchTopicRecord[];
  educationalContent: EducationalContentRecord[];
  researchUpdates: ResearchUpdateRecord[];
  sourceRegistry: SourceRegistryRecord[];
  researchJobs: ResearchJobRecord[];
  contentReviews: ContentReviewRecord[];
  contentVersions: ContentVersionSnapshot[];
  adminAuditLogs: AdminAuditLogRecord[];
  pubmedQueries: PubMedQueryConfig[];
  freshnessAlerts: FreshnessAlertRecord[];
  topicNotifications: UserTopicNotificationRecord[];
  policies: PipelinePolicyConfig;
  budgetConfig: AiBudgetConfig;
  usageTracker: AiUsageTracker;
  schedules: ScheduleTaskConfig[];
}

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getUtcMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function computeNextUtcRun(cadence: 'daily' | 'weekly' | 'monthly', utcHour: number, utcMinute: number, dayOfWeek = 0, dayOfMonth = 1): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), utcHour, utcMinute, 0, 0));

  if (cadence === 'daily') {
    if (next.getTime() <= now.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
  } else if (cadence === 'weekly') {
    const currentDow = next.getUTCDay();
    let diff = (dayOfWeek - currentDow + 7) % 7;
    if (diff === 0 && next.getTime() <= now.getTime()) diff = 7;
    next.setUTCDate(next.getUTCDate() + diff);
  } else {
    next.setUTCDate(Math.min(Math.max(dayOfMonth, 1), 28));
    if (next.getTime() <= now.getTime()) {
      next.setUTCMonth(next.getUTCMonth() + 1);
    }
  }
  return next.toISOString();
}

const DEFAULT_SOURCES: SourceRegistryRecord[] = [
  {
    sourceId: 'src_pubmed',
    sourceName: 'NCBI PubMed E-Utilities',
    sourceType: 'literature_index',
    baseUrl: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/',
    apiEndpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi',
    enabled: true,
    priority: 1,
    reliabilityCategory: 'Tier 1 Authoritative',
    accessPolicy: 'Optional API Key',
    rateLimit: { requestsPerSecond: process.env.NCBI_API_KEY ? 10 : 3, burstLimit: 5 },
    configuration: { db: 'pubmed', retmaxDefault: 10 },
  },
  {
    sourceId: 'src_crossref',
    sourceName: 'Crossref REST API',
    sourceType: 'doi_registry',
    baseUrl: 'https://api.crossref.org',
    apiEndpoint: 'https://api.crossref.org/works',
    enabled: true,
    priority: 2,
    reliabilityCategory: 'Tier 1 Authoritative',
    accessPolicy: 'Polite Pool Mailto',
    rateLimit: { requestsPerSecond: 5, burstLimit: 10 },
    configuration: { mailto: process.env.CROSSREF_MAILTO || 'research@rxscholar.edu' },
  },
  {
    sourceId: 'src_openalex',
    sourceName: 'OpenAlex Scholarly Graph',
    sourceType: 'scholarly_graph',
    baseUrl: 'https://api.openalex.org',
    apiEndpoint: 'https://api.openalex.org/works',
    enabled: true,
    priority: 3,
    reliabilityCategory: 'Tier 2 Peer-Reviewed Graph',
    accessPolicy: 'Public API',
    rateLimit: { requestsPerSecond: 10, burstLimit: 15 },
    configuration: { mailto: process.env.CROSSREF_MAILTO || 'research@rxscholar.edu' },
  },
  {
    sourceId: 'src_europepmc',
    sourceName: 'Europe PMC Open Access',
    sourceType: 'literature_index',
    baseUrl: 'https://www.ebi.ac.uk/europepmc/webservices/rest',
    apiEndpoint: 'https://www.ebi.ac.uk/europepmc/webservices/rest/search',
    enabled: true,
    priority: 4,
    reliabilityCategory: 'Tier 2 Peer-Reviewed Graph',
    accessPolicy: 'Public API',
    rateLimit: { requestsPerSecond: 5, burstLimit: 10 },
    configuration: { resultType: 'core' },
  },
  {
    sourceId: 'src_pubchem',
    sourceName: 'NCBI PubChem PUG REST',
    sourceType: 'chemistry',
    baseUrl: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug',
    apiEndpoint: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound',
    enabled: true,
    priority: 5,
    reliabilityCategory: 'Tier 1 Authoritative',
    accessPolicy: 'Public API',
    rateLimit: { requestsPerSecond: 4, burstLimit: 5 },
    configuration: {},
  },
  {
    sourceId: 'src_openfda',
    sourceName: 'openFDA Drug Safety & FAERS',
    sourceType: 'pharmacovigilance',
    baseUrl: 'https://api.fda.gov/drug',
    apiEndpoint: 'https://api.fda.gov/drug/event.json',
    enabled: true,
    priority: 6,
    reliabilityCategory: 'Tier 1 Authoritative',
    accessPolicy: 'Public API',
    rateLimit: { requestsPerSecond: 4, burstLimit: 5 },
    configuration: {},
  },
];

const DEFAULT_TOPICS: ResearchTopicRecord[] = [
  {
    topicId: 'topic-pharmacology-glp1',
    name: 'GLP-1 Receptor Agonists & Metabolic Pharmacology',
    slug: 'glp-1-receptor-agonists',
    category: 'Pharmacology',
    description: 'Clinical pharmacology, mechanism of action, pharmacokinetics, and cardiometabolic safety of incretin mimetics.',
    relatedTopics: ['Clinical Pharmacy', 'Drug Safety', 'Diabetes Therapeutics'],
    synonyms: ['Incretin mimetics', 'Semaglutide pharmacology', 'Tirzepatide'],
    keywords: ['GLP-1', 'semaglutide', 'tirzepatide', 'pharmacokinetics', 'adverse events'],
    linkedSubjects: ['Pharmacology', 'Clinical Pharmacy'],
    linkedEquipment: ['hplc', 'dissolution-tester'],
    linkedCompounds: ['comp-semaglutide', 'comp-metformin'],
    linkedMedicines: ['med-semaglutide', 'med-metformin'],
    linkedResearch: [],
    contentCompleteness: 0,
    priorityTier: 'high',
    lastResearchUpdate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 45).toISOString(), // 45 days ago -> triggers high-priority freshness >30d
    enabled: true,
  },
  {
    topicId: 'topic-pharmaceutics-lnp',
    name: 'Lipid Nanoparticles & Targeted Drug Delivery',
    slug: 'lipid-nanoparticles-drug-delivery',
    category: 'Pharmaceutics',
    description: 'Formulation engineering, ionizable lipids, stability testing, and lyophilization parameters for nanocarriers.',
    relatedTopics: ['Biotechnology', 'Pharmaceutical Analysis', 'Formulation'],
    synonyms: ['LNPs', 'Liposomal drug delivery', 'Nanomedicine'],
    keywords: ['lipid nanoparticle', 'drug delivery', 'encapsulation efficiency', 'zeta potential'],
    linkedSubjects: ['Pharmaceutics', 'Novel Drug Delivery Systems'],
    linkedEquipment: ['hplc', 'uv-vis', 'stability-chamber'],
    linkedCompounds: ['comp-cholesterol'],
    linkedMedicines: [],
    linkedResearch: [],
    contentCompleteness: 0,
    priorityTier: 'medium',
    lastResearchUpdate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
    enabled: true,
  },
  {
    topicId: 'topic-analysis-hplc-ich',
    name: 'HPLC Method Validation & ICH Q2(R2) Impurity Profiling',
    slug: 'hplc-method-validation-ich-q2',
    category: 'Pharmaceutical Analysis',
    description: 'Analytical quality by design, system suitability testing, forced degradation, and nitrosamine trace quantitation.',
    relatedTopics: ['Regulatory Affairs', 'Pharmaceutical Chemistry'],
    synonyms: ['RP-HPLC validation', 'AQbD', 'Nitrosamine LC-MS/MS'],
    keywords: ['HPLC', 'ICH Q2', 'method validation', 'system suitability', 'impurities'],
    linkedSubjects: ['Pharmaceutical Analysis', 'Quality Assurance'],
    linkedEquipment: ['hplc', 'uv-vis', 'ftir'],
    linkedCompounds: [],
    linkedMedicines: [],
    linkedResearch: [],
    contentCompleteness: 0,
    priorityTier: 'medium',
    lastResearchUpdate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 105).toISOString(), // >90d -> medium freshness alert
    enabled: true,
  },
  {
    topicId: 'topic-medchem-protacs',
    name: 'Targeted Protein Degradation & PROTAC Medicinal Chemistry',
    slug: 'protac-medicinal-chemistry',
    category: 'Medicinal Chemistry',
    description: 'Structure-activity relationships of heterobifunctional degraders, E3 ligase recruitment, and oral bioavailability optimization.',
    relatedTopics: ['Pharmaceutical Chemistry', 'Biochemistry'],
    synonyms: ['PROTACs', 'Molecular glues', 'Targeted protein degraders'],
    keywords: ['PROTAC', 'E3 ligase', 'cereblon', 'SAR', 'beyond rule of 5'],
    linkedSubjects: ['Medicinal Chemistry'],
    linkedEquipment: ['nmr', 'ftir'],
    linkedCompounds: [],
    linkedMedicines: [],
    linkedResearch: [],
    contentCompleteness: 0,
    priorityTier: 'low',
    lastResearchUpdate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString(),
    enabled: true,
  },
  {
    topicId: 'topic-pharmacovigilance-ddi',
    name: 'CYP450 Drug-Drug Interactions & Pharmacovigilance Signals',
    slug: 'cyp450-ddi-pharmacovigilance',
    category: 'Drug Safety',
    description: 'Clinical risk stratification, QT prolongation interactions, FAERS disproportionality signals, and regulatory warnings.',
    relatedTopics: ['Pharmacology', 'Clinical Pharmacy', 'Regulatory Affairs'],
    synonyms: ['FAERS signal detection', 'DDI monitoring', 'Adverse drug reactions'],
    keywords: ['pharmacovigilance', 'drug interaction', 'CYP3A4', 'adverse reaction', 'FAERS'],
    linkedSubjects: ['Pharmacology', 'Pharmacy Practice'],
    linkedEquipment: [],
    linkedCompounds: ['comp-warfarin', 'comp-amiodarone'],
    linkedMedicines: ['med-warfarin', 'med-atorvastatin'],
    linkedResearch: [],
    contentCompleteness: 0,
    priorityTier: 'high',
    lastResearchUpdate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 35).toISOString(),
    enabled: true,
  },
];

const DEFAULT_QUERIES: PubMedQueryConfig[] = [
  {
    queryId: 'q_pharmacology_rct',
    name: 'Clinical Pharmacology & Therapeutics',
    queryString: '(pharmacology[MeSH Terms] OR "clinical pharmacy"[Title/Abstract]) AND ("randomized controlled trial"[Publication Type] OR "systematic review"[Publication Type])',
    discipline: 'Pharmacology',
    maxResults: 6,
    minYear: 2023,
    enabled: true,
    createdAt: new Date().toISOString(),
  },
  {
    queryId: 'q_pharmaceutics_delivery',
    name: 'Pharmaceutics & Nanocarrier Drug Delivery',
    queryString: '("drug delivery"[Title/Abstract] OR "lipid nanoparticle"[Title/Abstract] OR pharmaceutics[Title/Abstract]) AND dissolution OR stability',
    discipline: 'Pharmaceutics',
    maxResults: 6,
    minYear: 2023,
    enabled: true,
    createdAt: new Date().toISOString(),
  },
  {
    queryId: 'q_pharmacovigilance_safety',
    name: 'Drug Safety & Pharmacovigilance Alerts',
    queryString: '(pharmacovigilance[Title/Abstract] OR "adverse drug reaction"[Title/Abstract]) AND ("drug interaction"[Title/Abstract] OR safety)',
    discipline: 'Drug Safety',
    maxResults: 6,
    minYear: 2023,
    enabled: true,
    createdAt: new Date().toISOString(),
  },
  {
    queryId: 'q_analysis_hplc',
    name: 'Pharmaceutical Analysis & ICH Q2 Validation',
    queryString: '("HPLC"[Title/Abstract] OR "method validation"[Title/Abstract]) AND (pharmaceutical[Title/Abstract] OR impurity)',
    discipline: 'Pharmaceutical Analysis',
    maxResults: 5,
    minYear: 2022,
    enabled: true,
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_SCHEDULES: ScheduleTaskConfig[] = [
  {
    scheduleId: 'daily_discovery',
    name: 'Daily Research Discovery',
    description: 'Queries active PubMed Saved Queries, enriches with Crossref/OpenAlex, validates DOIs, classifies & queues.',
    enabled: false,
    cadence: 'daily',
    utcHour: 2,
    utcMinute: 0,
    nextRunAt: computeNextUtcRun('daily', 2, 0),
  },
  {
    scheduleId: 'weekly_expansion',
    name: 'Weekly Knowledge Expansion',
    description: 'Audits lowest-completeness Research Topics and drafts structured Gemini educational expansions.',
    enabled: false,
    cadence: 'weekly',
    utcHour: 3,
    utcMinute: 0,
    dayOfWeek: 0,
    nextRunAt: computeNextUtcRun('weekly', 3, 0, 0),
  },
  {
    scheduleId: 'monthly_intelligence',
    name: 'Monthly Intelligence & Freshness Audit',
    description: 'Runs freshness threshold checks across all topics/content and generates monthly executive intelligence brief.',
    enabled: false,
    cadence: 'monthly',
    utcHour: 4,
    utcMinute: 0,
    dayOfMonth: 1,
    nextRunAt: computeNextUtcRun('monthly', 4, 0, 0, 1),
  },
];

function createDefaultState(): KnowledgeDbState {
  return {
    researchPapers: [],
    researchTopics: DEFAULT_TOPICS,
    educationalContent: [],
    researchUpdates: [],
    sourceRegistry: DEFAULT_SOURCES,
    researchJobs: [],
    contentReviews: [],
    contentVersions: [],
    adminAuditLogs: [],
    pubmedQueries: DEFAULT_QUERIES,
    freshnessAlerts: [],
    topicNotifications: [],
    policies: {
      autoDiscoveryEnabled: true,
      autoValidationEnabled: true,
      autoGenerationEnabled: true,
      autoPublishPolicyA: true,
      autoPublishPolicyB: false,
      requireHumanReviewPolicyC: true,
      defaultDepth: 'detailed',
    },
    budgetConfig: {
      dailyUsdBudget: 5.0,
      monthlyUsdBudget: 75.0,
      maxPapersPerDay: 60,
      maxAiSummariesPerDay: 40,
      maxTopicExpansionsPerWeek: 15,
      maxBatchSize: 10,
      maxConcurrency: 2,
      autoPauseOnBudgetExhausted: true,
    },
    usageTracker: {
      dateKey: getUtcDateKey(),
      monthKey: getUtcMonthKey(),
      dailyRequests: 0,
      monthlyRequests: 0,
      dailyInputTokens: 0,
      dailyOutputTokens: 0,
      monthlyInputTokens: 0,
      monthlyOutputTokens: 0,
      dailyEstimatedCostUsd: 0,
      monthlyEstimatedCostUsd: 0,
      dailyPapersIndexed: 0,
      dailySummariesGenerated: 0,
      weeklyTopicExpansions: 0,
      failedCalls: 0,
      retriedCalls: 0,
      rateLimitHits: 0,
      budgetPaused: false,
      lastUpdated: new Date().toISOString(),
    },
    schedules: DEFAULT_SCHEDULES,
  };
}

class KnowledgeRepositoryClass {
  private dbDir = path.join(process.cwd(), 'data');
  private dbPath = path.join(process.cwd(), 'data', 'rxscholar-knowledge-db.json');
  private state: KnowledgeDbState;
  private firestoreAdminDb: any = null;

  constructor() {
    this.state = this.loadFromDisk();
    this.initOptionalFirestoreAdmin();
  }

  private initOptionalFirestoreAdmin(): void {
    try {
      const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (!fs.existsSync(configPath)) return;
      // Only attach Admin SDK if GCP application default credentials or service account is explicitly configured
      if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.FIREBASE_CONFIG) {
        return;
      }
      Promise.all([
        import('firebase-admin/app'),
        import('firebase-admin/firestore'),
      ])
        .then(([{ getApp, getApps, initializeApp }, { getFirestore }]) => {
          const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
          const adminApp = getApps().length === 0 ? initializeApp({ projectId: cfg.projectId }) : getApp();
          const dbId = cfg.firestoreDatabaseId && cfg.firestoreDatabaseId !== '(default)' ? cfg.firestoreDatabaseId : undefined;
          this.firestoreAdminDb = dbId ? getFirestore(adminApp, dbId) : getFirestore(adminApp);
        })
        .catch(() => {});
    } catch {
      // Running in local persistent repository mode without Admin ADC
    }
  }

  private loadFromDisk(): KnowledgeDbState {
    try {
      if (!fs.existsSync(this.dbDir)) {
        fs.mkdirSync(this.dbDir, { recursive: true });
      }
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<KnowledgeDbState>;
        const defaults = createDefaultState();
        const merged: KnowledgeDbState = {
          ...defaults,
          ...parsed,
          sourceRegistry: parsed.sourceRegistry?.length ? parsed.sourceRegistry : defaults.sourceRegistry,
          researchTopics: parsed.researchTopics?.length ? parsed.researchTopics : defaults.researchTopics,
          pubmedQueries: parsed.pubmedQueries?.length ? parsed.pubmedQueries : defaults.pubmedQueries,
          schedules: parsed.schedules?.length ? parsed.schedules : defaults.schedules,
          policies: { ...defaults.policies, ...(parsed.policies || {}) },
          budgetConfig: { ...defaults.budgetConfig, ...(parsed.budgetConfig || {}) },
          usageTracker: { ...defaults.usageTracker, ...(parsed.usageTracker || {}) },
        };
        this.rolloverUsageWindows(merged);
        return merged;
      }
    } catch (err) {
      console.warn('KnowledgeRepository disk load failed, creating clean default store:', err);
    }
    const fresh = createDefaultState();
    this.saveState(fresh);
    return fresh;
  }

  private rolloverUsageWindows(state: KnowledgeDbState): void {
    const today = getUtcDateKey();
    const month = getUtcMonthKey();
    if (state.usageTracker.dateKey !== today) {
      state.usageTracker.dateKey = today;
      state.usageTracker.dailyRequests = 0;
      state.usageTracker.dailyInputTokens = 0;
      state.usageTracker.dailyOutputTokens = 0;
      state.usageTracker.dailyEstimatedCostUsd = 0;
      state.usageTracker.dailyPapersIndexed = 0;
      state.usageTracker.dailySummariesGenerated = 0;
      state.usageTracker.budgetPaused = false;
    }
    if (state.usageTracker.monthKey !== month) {
      state.usageTracker.monthKey = month;
      state.usageTracker.monthlyRequests = 0;
      state.usageTracker.monthlyInputTokens = 0;
      state.usageTracker.monthlyOutputTokens = 0;
      state.usageTracker.monthlyEstimatedCostUsd = 0;
      state.usageTracker.budgetPaused = false;
    }
  }

  private saveState(stateToSave: KnowledgeDbState = this.state): void {
    try {
      if (!fs.existsSync(this.dbDir)) {
        fs.mkdirSync(this.dbDir, { recursive: true });
      }
      const tmp = `${this.dbPath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(stateToSave, null, 2), 'utf-8');
      fs.renameSync(tmp, this.dbPath);
    } catch (err) {
      console.error('KnowledgeRepository disk write error:', err);
    }
  }

  public syncDocToFirestore(collectionName: string, docId: string, data: Record<string, any>): void {
    if (!this.firestoreAdminDb) return;
    this.firestoreAdminDb
      .collection(collectionName)
      .doc(docId)
      .set(data, { merge: true })
      .catch(() => {});
  }

  public getState(): KnowledgeDbState {
    this.rolloverUsageWindows(this.state);
    return this.state;
  }

  public persist(): void {
    this.saveState(this.state);
  }

  public isFirestoreAdminConnected(): boolean {
    return Boolean(this.firestoreAdminDb);
  }

  // ---- Collection Accessors ----
  public getPapers(filters?: {
    publicationStatus?: string;
    reviewStatus?: string;
    discipline?: string;
    search?: string;
    verificationStatus?: string;
    page?: number;
    pageSize?: number;
  }): { items: ResearchPaperRecord[]; total: number } {
    let list = [...this.state.researchPapers];
    if (filters?.publicationStatus && filters.publicationStatus !== 'all') {
      list = list.filter((p) => p.publicationStatus === filters.publicationStatus);
    }
    if (filters?.reviewStatus && filters.reviewStatus !== 'all') {
      list = list.filter((p) => p.reviewStatus === filters.reviewStatus);
    }
    if (filters?.verificationStatus && filters.verificationStatus !== 'all') {
      list = list.filter((p) => p.sourceVerificationStatus === filters.verificationStatus);
    }
    if (filters?.discipline && filters.discipline !== 'All' && filters.discipline !== 'all') {
      const target = filters.discipline.toLowerCase();
      list = list.filter(
        (p) =>
          p.categories.some((c) => c.toLowerCase() === target || c.toLowerCase().includes(target)) ||
          p.keywords.some((k) => k.toLowerCase().includes(target)) ||
          p.relatedTopics.some((t) => t.toLowerCase().includes(target))
      );
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.abstract.toLowerCase().includes(q) ||
          p.journal.toLowerCase().includes(q) ||
          p.authors.some((a) => a.toLowerCase().includes(q)) ||
          (p.doi && p.doi.toLowerCase().includes(q)) ||
          (p.pmid && p.pmid.toLowerCase().includes(q)) ||
          p.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }
    list.sort((a, b) => new Date(b.indexedAt).getTime() - new Date(a.indexedAt).getTime());
    const total = list.length;
    const page = Math.max(1, filters?.page || 1);
    const pageSize = Math.min(100, Math.max(1, filters?.pageSize || 25));
    const start = (page - 1) * pageSize;
    return { items: list.slice(start, start + pageSize), total };
  }

  public upsertPaper(paper: ResearchPaperRecord): void {
    const idx = this.state.researchPapers.findIndex((p) => p.paperId === paper.paperId);
    if (idx >= 0) {
      this.state.researchPapers[idx] = paper;
    } else {
      this.state.researchPapers.unshift(paper);
    }
    this.persist();
    this.syncDocToFirestore('researchPapers', paper.paperId, paper);
  }

  public getTopics(): ResearchTopicRecord[] {
    return this.state.researchTopics;
  }

  public upsertTopic(topic: ResearchTopicRecord): void {
    const idx = this.state.researchTopics.findIndex((t) => t.topicId === topic.topicId);
    if (idx >= 0) {
      this.state.researchTopics[idx] = topic;
    } else {
      this.state.researchTopics.unshift(topic);
    }
    this.persist();
    this.syncDocToFirestore('researchTopics', topic.topicId, topic);
  }

  public getEducationalContent(): EducationalContentRecord[] {
    return this.state.educationalContent;
  }

  public upsertEducationalContent(content: EducationalContentRecord): void {
    const idx = this.state.educationalContent.findIndex((c) => c.contentId === content.contentId);
    if (idx >= 0) {
      this.state.educationalContent[idx] = content;
    } else {
      this.state.educationalContent.unshift(content);
    }
    this.persist();
    this.syncDocToFirestore('educationalContent', content.contentId, content);
  }

  public getUpdates(): ResearchUpdateRecord[] {
    return this.state.researchUpdates;
  }

  public upsertUpdate(update: ResearchUpdateRecord): void {
    const idx = this.state.researchUpdates.findIndex((u) => u.updateId === update.updateId);
    if (idx >= 0) {
      this.state.researchUpdates[idx] = update;
    } else {
      this.state.researchUpdates.unshift(update);
    }
    this.persist();
    this.syncDocToFirestore('researchUpdates', update.updateId, update);
  }

  public getSources(): SourceRegistryRecord[] {
    return this.state.sourceRegistry;
  }

  public upsertSource(source: SourceRegistryRecord): void {
    const idx = this.state.sourceRegistry.findIndex((s) => s.sourceId === source.sourceId);
    if (idx >= 0) {
      this.state.sourceRegistry[idx] = source;
    } else {
      this.state.sourceRegistry.push(source);
    }
    this.persist();
    this.syncDocToFirestore('sourceRegistry', source.sourceId, source);
  }

  public getJobs(): ResearchJobRecord[] {
    return [...this.state.researchJobs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getJobById(jobId: string): ResearchJobRecord | undefined {
    return this.state.researchJobs.find((j) => j.jobId === jobId);
  }

  public upsertJob(job: ResearchJobRecord): void {
    const idx = this.state.researchJobs.findIndex((j) => j.jobId === job.jobId);
    if (idx >= 0) {
      this.state.researchJobs[idx] = job;
    } else {
      this.state.researchJobs.unshift(job);
    }
    if (this.state.researchJobs.length > 200) {
      this.state.researchJobs = this.state.researchJobs.slice(0, 200);
    }
    this.persist();
    this.syncDocToFirestore('researchJobs', job.jobId, job);
  }

  public addReview(review: ContentReviewRecord): void {
    this.state.contentReviews.unshift(review);
    this.persist();
    this.syncDocToFirestore('contentReviews', review.reviewId, review);
  }

  public getVersions(contentId?: string): ContentVersionSnapshot[] {
    const all = [...this.state.contentVersions].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return contentId ? all.filter((v) => v.contentId === contentId) : all;
  }

  public addOrUpdateVersion(version: ContentVersionSnapshot): void {
    const idx = this.state.contentVersions.findIndex((v) => v.versionId === version.versionId);
    if (idx >= 0) {
      this.state.contentVersions[idx] = version;
    } else {
      this.state.contentVersions.unshift(version);
    }
    this.persist();
    this.syncDocToFirestore('contentVersions', version.versionId, version);
  }

  public addAuditLog(entry: Omit<AdminAuditLogRecord, 'logId' | 'timestamp'>): AdminAuditLogRecord {
    const log: AdminAuditLogRecord = {
      logId: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.state.adminAuditLogs.unshift(log);
    if (this.state.adminAuditLogs.length > 1000) {
      this.state.adminAuditLogs = this.state.adminAuditLogs.slice(0, 1000);
    }
    this.persist();
    this.syncDocToFirestore('adminAuditLogs', log.logId, log);
    return log;
  }

  public getAuditLogs(limitCount = 100): AdminAuditLogRecord[] {
    return this.state.adminAuditLogs.slice(0, limitCount);
  }

  public getQueries(): PubMedQueryConfig[] {
    return this.state.pubmedQueries;
  }

  public upsertQuery(q: PubMedQueryConfig): void {
    const idx = this.state.pubmedQueries.findIndex((item) => item.queryId === q.queryId);
    if (idx >= 0) {
      this.state.pubmedQueries[idx] = q;
    } else {
      this.state.pubmedQueries.unshift(q);
    }
    this.persist();
  }

  public deleteQuery(queryId: string): boolean {
    const before = this.state.pubmedQueries.length;
    this.state.pubmedQueries = this.state.pubmedQueries.filter((q) => q.queryId !== queryId);
    const changed = this.state.pubmedQueries.length !== before;
    if (changed) this.persist();
    return changed;
  }

  public addTopicNotification(notif: Omit<UserTopicNotificationRecord, 'notificationId' | 'createdAt' | 'isRead'>): UserTopicNotificationRecord {
    const rec: UserTopicNotificationRecord = {
      notificationId: `tnotif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      isRead: false,
      ...notif,
    };
    this.state.topicNotifications.unshift(rec);
    if (this.state.topicNotifications.length > 200) {
      this.state.topicNotifications = this.state.topicNotifications.slice(0, 200);
    }
    this.persist();
    return rec;
  }

  public computeNextRunForSchedule(sched: ScheduleTaskConfig): string {
    return computeNextUtcRun(sched.cadence, sched.utcHour, sched.utcMinute, sched.dayOfWeek, sched.dayOfMonth);
  }
}

export const KnowledgeRepository = new KnowledgeRepositoryClass();

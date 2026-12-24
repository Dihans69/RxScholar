import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  LiteratureAIAnalysisRecord,
  LiteratureAlert,
  LiteratureAuditLog,
  LiteratureDashboardStats,
  LiteratureDuplicateCandidate,
  LiteratureNotification,
  LiteraturePaperRecord,
  LiteratureProviderConfig,
  LiteratureProviderKey,
  LiteratureReviewProject,
  LiteratureReviewRecord,
  LiteratureSearchHistoryEntry,
  LiteratureSettings,
  PRISMACounts,
  RiskOfBiasAssessment,
  ScreeningDecisionValue,
  UploadedPdfInfo,
  UserPaperAnnotation,
  UserPaperCollection,
  UserPaperLibraryEntry,
  UserReadingProgress,
} from '../types/literatureCenter';
import { DEFAULT_LITERATURE_PROVIDERS } from './literatureSearchService';

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'literature-center-db.json');
const UPLOAD_ROOT = path.join(DATA_DIR, 'literature-uploads');

export interface LiteratureDbState {
  libraryEntries: UserPaperLibraryEntry[];
  collections: UserPaperCollection[];
  annotations: UserPaperAnnotation[];
  readingProgress: Record<string, UserReadingProgress>; // key: `${userId}::${paperId}`
  aiAnalyses: LiteratureAIAnalysisRecord[];
  reviews: LiteratureReviewProject[];
  alerts: LiteratureAlert[];
  notifications: LiteratureNotification[];
  searchHistory: LiteratureSearchHistoryEntry[];
  duplicateReviews: LiteratureDuplicateCandidate[];
  providers: LiteratureProviderConfig[];
  settings: LiteratureSettings;
  auditLogs: LiteratureAuditLog[];
  userPreferences: Record<string, { recommendationsEnabled: boolean; researchInterests: string[] }>;
}

export class LiteratureError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export const RISK_OF_BIAS_TOOLS: Array<{
  tool: RiskOfBiasAssessment['tool'];
  source: string;
  applicableDesigns: string;
  domains: string[];
}> = [
  {
    tool: 'RoB 2 (v2019)',
    source: 'Cochrane Risk of Bias 2 Tool (2019)',
    applicableDesigns: 'Randomized Controlled Trials (RCTs)',
    domains: [
      'Randomization process',
      'Deviations from intended interventions',
      'Missing outcome data',
      'Measurement of the outcome',
      'Selection of the reported result',
    ],
  },
  {
    tool: 'ROBINS-I (v2016)',
    source: 'Cochrane ROBINS-I Tool (2016)',
    applicableDesigns: 'Non-randomized studies of interventions',
    domains: [
      'Confounding',
      'Selection of participants',
      'Classification of interventions',
      'Deviations from intended interventions',
      'Missing data',
      'Measurement of outcomes',
      'Selection of reported result',
    ],
  },
  {
    tool: 'Newcastle-Ottawa Scale',
    source: 'Wells et al. (OHRI)',
    applicableDesigns: 'Observational cohort and case-control studies',
    domains: ['Selection', 'Comparability', 'Outcome / Exposure'],
  },
  {
    tool: 'QUADAS-2',
    source: 'Whiting et al. (2011)',
    applicableDesigns: 'Diagnostic accuracy studies',
    domains: ['Patient selection', 'Index test', 'Reference standard', 'Flow and timing'],
  },
];

const DEFAULT_SETTINGS: LiteratureSettings = {
  maxFileSizeMb: 20,
  maxComparisonPapers: 5,
  defaultCitationStyle: 'Vancouver',
  aiEnabled: true,
  recommendationsEnabled: true,
  ocrConfigured: false,
  schedulerEnabledOnServer: false,
  defaultLanguage: 'English',
  updatedAt: new Date().toISOString(),
};

let cache: LiteratureDbState | null = null;

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultState(): LiteratureDbState {
  return {
    libraryEntries: [],
    collections: [],
    annotations: [],
    readingProgress: {},
    aiAnalyses: [],
    reviews: [],
    alerts: [],
    notifications: [],
    searchHistory: [],
    duplicateReviews: [],
    providers: DEFAULT_LITERATURE_PROVIDERS.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS },
    auditLogs: [],
    userPreferences: {},
  };
}

function load(): LiteratureDbState {
  if (cache) return cache;
  ensureDir(DATA_DIR);
  if (!fs.existsSync(DB_FILE)) {
    cache = defaultState();
    save(cache);
    return cache;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    cache = {
      ...defaultState(),
      ...raw,
      providers:
        Array.isArray(raw?.providers) && raw.providers.length > 0
          ? raw.providers
          : DEFAULT_LITERATURE_PROVIDERS.map((p) => ({ ...p })),
      settings: { ...DEFAULT_SETTINGS, ...(raw?.settings || {}) },
    };
    return cache!;
  } catch {
    cache = defaultState();
    return cache;
  }
}

function save(state: LiteratureDbState): void {
  ensureDir(DATA_DIR);
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
  cache = state;
}

function pushAudit(
  db: LiteratureDbState,
  actor: { uid: string; email: string },
  action: string,
  targetType: string,
  targetId: string,
  summary: string
): void {
  db.auditLogs.unshift({
    id: genId('litaud'),
    timestamp: new Date().toISOString(),
    actorUid: actor.uid,
    actorEmail: actor.email,
    action,
    targetType,
    targetId,
    summary,
  });
  if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
}

/**
 * Pure PRISMA flow count calculator — derives every count strictly from recorded workflow data.
 * Never invents counts.
 */
export function computePRISMACounts(project: LiteratureReviewProject): PRISMACounts {
  const byDatabase: Record<string, number> = {};
  const exclusionReasonsBreakdown: Record<string, number> = {};
  let recordsExcludedTitleAbstract = 0;
  let reportsSoughtForRetrieval = 0;
  let reportsNotRetrieved = 0;
  let reportsAssessedEligibility = 0;
  let reportsExcludedFullText = 0;
  let studiesIncluded = 0;

  for (const r of project.records) {
    const dbKey = r.sourceDatabase || 'Unknown';
    byDatabase[dbKey] = (byDatabase[dbKey] || 0) + 1;
    if (r.screeningStatus === 'exclude') {
      recordsExcludedTitleAbstract += 1;
    } else if (r.screeningStatus === 'include') {
      reportsSoughtForRetrieval += 1;
      if (r.fullTextStatus === 'not-retrieved') {
        reportsNotRetrieved += 1;
      } else if (r.fullTextStatus === 'sought-retrieved' || r.fullTextStatus === 'included' || r.fullTextStatus === 'excluded') {
        reportsAssessedEligibility += 1;
        if (r.fullTextStatus === 'excluded') {
          reportsExcludedFullText += 1;
          const reason = r.fullTextExclusionReason.trim() || 'Reason not specified';
          exclusionReasonsBreakdown[reason] = (exclusionReasonsBreakdown[reason] || 0) + 1;
        } else if (r.fullTextStatus === 'included') {
          studiesIncluded += 1;
        }
      }
    }
  }

  const recordsIdentified = project.records.length + Math.max(0, project.recordsRemovedDuplicates || 0);
  const recordsScreened = project.records.length;

  return {
    recordsIdentified,
    byDatabase,
    duplicatesRemoved: Math.max(0, project.recordsRemovedDuplicates || 0),
    recordsScreened,
    recordsExcludedTitleAbstract,
    reportsSoughtForRetrieval,
    reportsNotRetrieved,
    reportsAssessedEligibility,
    reportsExcludedFullText,
    exclusionReasonsBreakdown,
    studiesIncluded,
  };
}

export const LiteratureRepository = {
  getState(): LiteratureDbState {
    return load();
  },

  resetCache(): void {
    cache = null;
  },

  // ---- Dashboard Stats (Strictly Real User Data) ----
  getUserStats(userId: string): LiteratureDashboardStats {
    const db = load();
    const lib = db.libraryEntries.filter((e) => e.userId === userId && !e.archived);
    const sevenDaysAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const reviews = db.reviews.filter((r) => r.userId === userId);
    const pendingScreening = reviews.reduce(
      (sum, rev) => sum + rev.records.filter((rec) => rec.screeningStatus === 'pending').length,
      0
    );
    return {
      totalSavedPapers: lib.length,
      recentlyAddedPapers: lib.filter((e) => new Date(e.savedAt).getTime() >= sevenDaysAgo).length,
      unreadPapers: lib.filter((e) => e.readStatus === 'unread').length,
      openAccessPapers: lib.filter((e) => e.paper.isOpenAccess || Boolean(e.uploadedPdf)).length,
      papersAwaitingScreening: pendingScreening,
      activeLiteratureReviews: reviews.length,
      savedCollections: db.collections.filter((c) => c.userId === userId).length,
      researchProjects: reviews.length,
    };
  },

  getUserBootstrap(userId: string) {
    const db = load();
    const isGuest = !userId || userId.startsWith('guest_');
    const library = isGuest ? [] : db.libraryEntries.filter((e) => e.userId === userId);
    const collections = isGuest ? [] : db.collections.filter((c) => c.userId === userId);
    const reviews = isGuest ? [] : db.reviews.filter((r) => r.userId === userId);
    const alerts = isGuest ? [] : db.alerts.filter((a) => a.userId === userId);
    const notifications = isGuest ? [] : db.notifications.filter((n) => n.userId === userId);
    const searchHistory = isGuest ? [] : db.searchHistory.filter((h) => h.userId === userId).slice(0, 30);
    const readingProgress: Record<string, UserReadingProgress> = {};
    if (!isGuest) {
      for (const [k, v] of Object.entries(db.readingProgress)) {
        if (v.userId === userId) readingProgress[v.paperId] = v;
      }
    }
    const prefs = db.userPreferences[userId] || { recommendationsEnabled: true, researchInterests: [] };

    return {
      library,
      collections,
      reviews,
      alerts,
      notifications,
      searchHistory,
      readingProgress,
      providers: db.providers,
      settings: db.settings,
      stats: isGuest
        ? {
            totalSavedPapers: 0,
            recentlyAddedPapers: 0,
            unreadPapers: 0,
            openAccessPapers: 0,
            papersAwaitingScreening: 0,
            activeLiteratureReviews: 0,
            savedCollections: 0,
            researchProjects: 0,
          }
        : this.getUserStats(userId),
      recommendationsEnabled: prefs.recommendationsEnabled,
    };
  },

  // ---- Provider Status & Admin ----
  recordSearchMetrics(
    userId: string | null,
    query: string,
    mode: string,
    providers: LiteratureProviderKey[],
    resultCount: number,
    statuses: Array<{ provider: LiteratureProviderKey; status: 'ok' | 'error' | 'rate-limited' | 'skipped'; count: number; error?: string }>,
    duplicates: LiteratureDuplicateCandidate[]
  ): void {
    const db = load();
    const now = new Date().toISOString();
    for (const st of statuses) {
      if (st.status === 'skipped') continue;
      const p = db.providers.find((x) => x.key === st.provider);
      if (p) {
        p.lastStatus = st.status;
        p.lastError = st.error || null;
        p.lastResultCount = st.count;
        p.lastCheckedAt = now;
      }
    }
    if (duplicates.length > 0) {
      db.duplicateReviews.unshift(...duplicates);
      if (db.duplicateReviews.length > 300) db.duplicateReviews = db.duplicateReviews.slice(0, 300);
    }
    if (userId && !userId.startsWith('guest_')) {
      db.searchHistory.unshift({
        id: genId('lsh'),
        userId,
        query,
        mode,
        providers,
        resultCount,
        timestamp: now,
      });
      if (db.searchHistory.length > 500) db.searchHistory = db.searchHistory.slice(0, 500);
    }
    save(db);
  },

  updateProviderConfig(
    key: LiteratureProviderKey,
    patch: Partial<Pick<LiteratureProviderConfig, 'enabled' | 'priority' | 'rateLimitPerMinute' | 'endpointUrl'>>,
    actor: { uid: string; email: string }
  ): LiteratureProviderConfig {
    const db = load();
    const prov = db.providers.find((p) => p.key === key);
    if (!prov) throw new LiteratureError('Provider not found', 404);
    Object.assign(prov, patch);
    pushAudit(db, actor, 'UPDATE_PROVIDER', 'literatureProvider', key, `Updated provider ${prov.name}`);
    save(db);
    return prov;
  },

  updateSettings(patch: Partial<LiteratureSettings>, actor: { uid: string; email: string }): LiteratureSettings {
    const db = load();
    db.settings = { ...db.settings, ...patch, updatedAt: new Date().toISOString() };
    pushAudit(db, actor, 'UPDATE_SETTINGS', 'literatureSettings', 'global', 'Updated literature center settings');
    save(db);
    return db.settings;
  },

  resolveDuplicateReview(
    id: string,
    status: 'merged' | 'kept-separate',
    actor: { uid: string; email: string }
  ): LiteratureDuplicateCandidate {
    const db = load();
    const dup = db.duplicateReviews.find((d) => d.id === id);
    if (!dup) throw new LiteratureError('Duplicate record not found', 404);
    dup.status = status;
    pushAudit(db, actor, 'RESOLVE_DUPLICATE', 'literatureDuplicate', id, `Marked duplicate as ${status}`);
    save(db);
    return dup;
  },

  // ---- Personal Library ----
  savePaperToLibrary(userId: string, paper: LiteraturePaperRecord, collectionIds: string[] = []): UserPaperLibraryEntry {
    const db = load();
    const now = new Date().toISOString();
    const existing = db.libraryEntries.find((e) => e.userId === userId && e.paperId === paper.id);
    if (existing) {
      existing.paper = { ...existing.paper, ...paper };
      for (const cid of collectionIds) {
        if (!existing.collectionIds.includes(cid)) existing.collectionIds.push(cid);
      }
      existing.updatedAt = now;
      save(db);
      return existing;
    }
    const entry: UserPaperLibraryEntry = {
      id: genId('lib'),
      userId,
      paperId: paper.id,
      paper,
      collectionIds: Array.from(new Set(collectionIds)),
      tags: [],
      notes: '',
      readStatus: 'unread',
      important: false,
      archived: false,
      uploadedPdf: null,
      savedAt: now,
      updatedAt: now,
      lastOpenedAt: null,
    };
    db.libraryEntries.unshift(entry);
    save(db);
    return entry;
  },

  updateLibraryEntry(
    userId: string,
    paperId: string,
    patch: Partial<Pick<UserPaperLibraryEntry, 'collectionIds' | 'tags' | 'notes' | 'readStatus' | 'important' | 'archived' | 'lastOpenedAt'>>
  ): UserPaperLibraryEntry {
    const db = load();
    const entry = db.libraryEntries.find((e) => e.userId === userId && e.paperId === paperId);
    if (!entry) throw new LiteratureError('Paper not found in your library', 404);
    Object.assign(entry, patch, { updatedAt: new Date().toISOString() });
    save(db);
    return entry;
  },

  removeLibraryEntry(userId: string, paperId: string): void {
    const db = load();
    const entry = db.libraryEntries.find((e) => e.userId === userId && e.paperId === paperId);
    if (!entry) throw new LiteratureError('Paper not found in your library', 404);
    if (entry.uploadedPdf?.hasLocalBlob) {
      const pdfPath = path.join(UPLOAD_ROOT, userId.replace(/[^a-zA-Z0-9_-]/g, '_'), `${entry.uploadedPdf.fileId}.pdf`);
      if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
    }
    db.libraryEntries = db.libraryEntries.filter((e) => !(e.userId === userId && e.paperId === paperId));
    db.annotations = db.annotations.filter((a) => !(a.userId === userId && a.paperId === paperId));
    save(db);
  },

  // ---- Private User PDF Storage ----
  saveUploadedPdf(
    userId: string,
    paperId: string,
    fileName: string,
    base64Data: string,
    extractedText: string,
    pageCount: number | null
  ): UserPaperLibraryEntry {
    const db = load();
    const maxBytes = (db.settings.maxFileSizeMb || 20) * 1024 * 1024;
    const cleanBase64 = base64Data.replace(/^data:application\/pdf;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0) throw new LiteratureError('Empty PDF file payload', 400);
    if (buffer.length > maxBytes) throw new LiteratureError(`PDF exceeds ${db.settings.maxFileSizeMb} MB limit`, 413);
    if (buffer.subarray(0, 5).toString('utf8') !== '%PDF-') {
      throw new LiteratureError('Invalid PDF header — upload a valid PDF document.', 400);
    }

    const entry = db.libraryEntries.find((e) => e.userId === userId && e.paperId === paperId);
    if (!entry) throw new LiteratureError('Save the paper to your library before attaching a PDF', 404);

    const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const userDir = path.join(UPLOAD_ROOT, safeUid);
    ensureDir(userDir);

    const fileId = genId('pdf');
    const filePath = path.join(userDir, `${fileId}.pdf`);
    fs.writeFileSync(filePath, buffer);

    const versionHash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const hasText = extractedText.trim().length > 40;
    const info: UploadedPdfInfo = {
      fileId,
      fileName: path.basename(fileName).slice(0, 180),
      mimeType: 'application/pdf',
      sizeBytes: buffer.length,
      versionHash,
      pageCount,
      extractionStatus: hasText ? 'extracted' : db.settings.ocrConfigured ? 'partial' : 'no-text-layer',
      extractionNote: hasText
        ? `Extracted ${extractedText.trim().length} characters client-side via PDF.js.`
        : 'No selectable text layer detected. OCR service is not configured in this environment.',
      uploadedAt: new Date().toISOString(),
      hasLocalBlob: true,
    };

    entry.uploadedPdf = info;
    entry.extractedTextPreview = extractedText.slice(0, 45000);
    entry.paper.oaStatus = 'user-uploaded-pdf';
    entry.updatedAt = new Date().toISOString();
    save(db);
    return entry;
  },

  getUserPdfFilePath(userId: string, paperId: string): { path: string; fileName: string } | null {
    const db = load();
    const entry = db.libraryEntries.find((e) => e.userId === userId && e.paperId === paperId);
    if (!entry?.uploadedPdf?.hasLocalBlob) return null;
    const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = path.join(UPLOAD_ROOT, safeUid, `${entry.uploadedPdf.fileId}.pdf`);
    if (!fs.existsSync(filePath)) return null;
    return { path: filePath, fileName: entry.uploadedPdf.fileName };
  },

  // ---- Collections ----
  createCollection(userId: string, input: { name: string; description?: string; parentId?: string | null; color?: string }): UserPaperCollection {
    const db = load();
    const now = new Date().toISOString();
    const col: UserPaperCollection = {
      id: genId('col'),
      userId,
      name: input.name.trim(),
      description: (input.description || '').trim(),
      parentId: input.parentId || null,
      color: input.color || '#0284c7',
      createdAt: now,
      updatedAt: now,
    };
    db.collections.push(col);
    save(db);
    return col;
  },

  deleteCollection(userId: string, colId: string): void {
    const db = load();
    const exists = db.collections.find((c) => c.id === colId && c.userId === userId);
    if (!exists) throw new LiteratureError('Collection not found', 404);
    db.collections = db.collections.filter((c) => !(c.id === colId && c.userId === userId));
    for (const entry of db.libraryEntries) {
      if (entry.userId === userId) {
        entry.collectionIds = entry.collectionIds.filter((id) => id !== colId);
      }
    }
    save(db);
  },

  // ---- Annotations & Reading Progress ----
  getAnnotations(userId: string, paperId: string): UserPaperAnnotation[] {
    return load().annotations.filter((a) => a.userId === userId && a.paperId === paperId);
  },

  addAnnotation(
    userId: string,
    input: {
      paperId: string;
      pdfVersion: string;
      pageNumber: number;
      color: UserPaperAnnotation['color'];
      highlightText: string;
      comment: string;
      tags?: string[];
    }
  ): UserPaperAnnotation {
    const db = load();
    const now = new Date().toISOString();
    const ann: UserPaperAnnotation = {
      id: genId('ann'),
      userId,
      paperId: input.paperId,
      pdfVersion: input.pdfVersion || 'default',
      pageNumber: Math.max(1, Number(input.pageNumber) || 1),
      color: input.color || 'yellow',
      highlightText: input.highlightText || '',
      comment: input.comment || '',
      tags: input.tags || [],
      createdAt: now,
      updatedAt: now,
    };
    db.annotations.unshift(ann);
    save(db);
    return ann;
  },

  deleteAnnotation(userId: string, annId: string): void {
    const db = load();
    const before = db.annotations.length;
    db.annotations = db.annotations.filter((a) => !(a.id === annId && a.userId === userId));
    if (db.annotations.length === before) throw new LiteratureError('Annotation not found', 404);
    save(db);
  },

  updateReadingProgress(
    userId: string,
    paperId: string,
    patch: { lastPage: number; totalPages: number; pdfVersion?: string; bookmarkedPages?: number[] }
  ): UserReadingProgress {
    const db = load();
    const key = `${userId}::${paperId}`;
    const existing = db.readingProgress[key];
    const total = Math.max(1, patch.totalPages || existing?.totalPages || 1);
    const last = Math.max(1, Math.min(total, patch.lastPage || 1));
    const rec: UserReadingProgress = {
      userId,
      paperId,
      pdfVersion: patch.pdfVersion || existing?.pdfVersion,
      lastPage: last,
      totalPages: total,
      percentComplete: Math.round((last / total) * 100),
      bookmarkedPages: patch.bookmarkedPages ?? existing?.bookmarkedPages ?? [],
      updatedAt: new Date().toISOString(),
    };
    db.readingProgress[key] = rec;
    const entry = db.libraryEntries.find((e) => e.userId === userId && e.paperId === paperId);
    if (entry) {
      entry.lastOpenedAt = rec.updatedAt;
      if (rec.percentComplete >= 95) entry.readStatus = 'read';
      else if (entry.readStatus === 'unread') entry.readStatus = 'reading';
    }
    save(db);
    return rec;
  },

  // ---- AI Analyses ----
  saveAIAnalysis(record: Omit<LiteratureAIAnalysisRecord, 'id' | 'version'>): LiteratureAIAnalysisRecord {
    const db = load();
    const priorCount = db.aiAnalyses.filter((a) => a.userId === record.userId && a.paperId === record.paperId).length;
    const full: LiteratureAIAnalysisRecord = {
      ...record,
      id: genId('laia'),
      version: priorCount + 1,
    };
    db.aiAnalyses.unshift(full);
    save(db);
    return full;
  },

  getPaperAnalyses(userId: string, paperId: string): LiteratureAIAnalysisRecord[] {
    return load().aiAnalyses.filter((a) => a.userId === userId && a.paperId === paperId);
  },

  // ---- Literature Review & Systematic Review Projects ----
  createReviewProject(
    userId: string,
    input: Partial<LiteratureReviewProject> & { title: string; researchQuestion: string }
  ): LiteratureReviewProject {
    const db = load();
    const now = new Date().toISOString();
    const project: LiteratureReviewProject = {
      id: genId('rev'),
      userId,
      title: input.title.trim(),
      topic: input.topic || '',
      researchQuestion: input.researchQuestion.trim(),
      objectives: input.objectives || '',
      researchArea: input.researchArea || 'Pharmaceutical Sciences',
      reviewType: input.reviewType || 'Systematic Review',
      dateRange: input.dateRange || '',
      inclusionCriteria: input.inclusionCriteria || '',
      exclusionCriteria: input.exclusionCriteria || '',
      searchStrategy: input.searchStrategy || '',
      selectedDatabases: input.selectedDatabases || ['pubmed', 'europepmc', 'openalex'],
      multiReviewerEnabled: Boolean(input.multiReviewerEnabled),
      customColumns: input.customColumns || [],
      records: [],
      recordsRemovedDuplicates: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.reviews.unshift(project);
    save(db);
    return project;
  },

  addPapersToReview(userId: string, reviewId: string, papers: LiteraturePaperRecord[]): LiteratureReviewProject {
    const db = load();
    const proj = db.reviews.find((r) => r.id === reviewId && r.userId === userId);
    if (!proj) throw new LiteratureError('Review project not found', 404);
    const existingIds = new Set(proj.records.map((r) => r.paperId));
    let dupCount = 0;
    for (const p of papers) {
      if (existingIds.has(p.id)) {
        dupCount += 1;
        continue;
      }
      existingIds.add(p.id);
      const rec: LiteratureReviewRecord = {
        id: genId('rrec'),
        paperId: p.id,
        paperTitle: p.title,
        authors: p.authors,
        year: p.publicationYear,
        journal: p.journal,
        sourceDatabase: p.sources[0] || 'library',
        screeningStatus: 'pending',
        exclusionReason: '',
        reviewerDecisions: [],
        hasConflict: false,
        fullTextRetrieved: p.isOpenAccess,
        fullTextStatus: 'not-sought',
        fullTextExclusionReason: '',
        extraction: {
          objective: '',
          methodology: '',
          sampleSize: '',
          materials: '',
          mainFindings: '',
          limitations: '',
          researchGap: '',
          relevance: '',
          customFields: {},
        },
        reviewerNotes: '',
      };
      proj.records.push(rec);
    }
    proj.recordsRemovedDuplicates += dupCount;
    proj.updatedAt = new Date().toISOString();
    save(db);
    return proj;
  },

  updateReviewProject(
    userId: string,
    reviewId: string,
    patch: Partial<Pick<LiteratureReviewProject, 'title' | 'topic' | 'researchQuestion' | 'objectives' | 'inclusionCriteria' | 'exclusionCriteria' | 'searchStrategy' | 'multiReviewerEnabled' | 'customColumns' | 'recordsRemovedDuplicates'>>
  ): LiteratureReviewProject {
    const db = load();
    const proj = db.reviews.find((r) => r.id === reviewId && r.userId === userId);
    if (!proj) throw new LiteratureError('Review project not found', 404);
    Object.assign(proj, patch, { updatedAt: new Date().toISOString() });
    save(db);
    return proj;
  },

  screenReviewRecord(
    userId: string,
    reviewId: string,
    recordId: string,
    input: {
      reviewerId: string;
      reviewerName: string;
      decision: ScreeningDecisionValue;
      reason?: string;
      fullTextStatus?: LiteratureReviewRecord['fullTextStatus'];
      fullTextExclusionReason?: string;
      extraction?: Partial<LiteratureReviewRecord['extraction']>;
      reviewerNotes?: string;
      riskOfBias?: RiskOfBiasAssessment;
      resolveConflict?: boolean;
    }
  ): LiteratureReviewProject {
    const db = load();
    const proj = db.reviews.find((r) => r.id === reviewId && r.userId === userId);
    if (!proj) throw new LiteratureError('Review project not found', 404);
    const rec = proj.records.find((r) => r.id === recordId);
    if (!rec) throw new LiteratureError('Review record not found', 404);

    if (input.decision) {
      const priorIdx = rec.reviewerDecisions.findIndex((d) => d.reviewerId === input.reviewerId);
      const entry = {
        reviewerId: input.reviewerId,
        reviewerName: input.reviewerName,
        decision: input.decision,
        reason: input.reason || '',
        timestamp: new Date().toISOString(),
      };
      if (priorIdx >= 0) rec.reviewerDecisions[priorIdx] = entry;
      else rec.reviewerDecisions.push(entry);

      if (proj.multiReviewerEnabled && !input.resolveConflict) {
        const distinct = new Set(rec.reviewerDecisions.map((d) => d.decision));
        rec.hasConflict = distinct.size > 1;
        if (!rec.hasConflict) {
          rec.screeningStatus = input.decision;
          rec.exclusionReason = input.reason || '';
        }
      } else {
        rec.screeningStatus = input.decision;
        rec.exclusionReason = input.reason || '';
        rec.hasConflict = false;
      }
    }
    if (input.fullTextStatus) rec.fullTextStatus = input.fullTextStatus;
    if (typeof input.fullTextExclusionReason === 'string') rec.fullTextExclusionReason = input.fullTextExclusionReason;
    if (input.extraction) rec.extraction = { ...rec.extraction, ...input.extraction };
    if (typeof input.reviewerNotes === 'string') rec.reviewerNotes = input.reviewerNotes;
    if (input.riskOfBias) rec.riskOfBias = input.riskOfBias;

    proj.updatedAt = new Date().toISOString();
    save(db);
    return proj;
  },

  deleteReviewProject(userId: string, reviewId: string): void {
    const db = load();
    const before = db.reviews.length;
    db.reviews = db.reviews.filter((r) => !(r.id === reviewId && r.userId === userId));
    if (db.reviews.length === before) throw new LiteratureError('Review project not found', 404);
    save(db);
  },

  // ---- Alerts ----
  createAlert(userId: string, input: { name: string; query: string; author?: string; identifier?: string; frequency: LiteratureAlert['frequency'] }): LiteratureAlert {
    const db = load();
    const alert: LiteratureAlert = {
      id: genId('lalt'),
      userId,
      name: input.name.trim(),
      query: input.query.trim(),
      author: input.author?.trim() || undefined,
      identifier: input.identifier?.trim() || undefined,
      frequency: input.frequency || 'weekly',
      active: true,
      lastRunAt: null,
      lastMatchCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.alerts.unshift(alert);
    save(db);
    return alert;
  },

  updateAlert(userId: string, alertId: string, patch: Partial<Pick<LiteratureAlert, 'name' | 'query' | 'frequency' | 'active'>>): LiteratureAlert {
    const db = load();
    const alert = db.alerts.find((a) => a.id === alertId && a.userId === userId);
    if (!alert) throw new LiteratureError('Alert not found', 404);
    Object.assign(alert, patch);
    save(db);
    return alert;
  },

  deleteAlert(userId: string, alertId: string): void {
    const db = load();
    db.alerts = db.alerts.filter((a) => !(a.id === alertId && a.userId === userId));
    save(db);
  },

  recordAlertNotification(userId: string, alertId: string, title: string, message: string, matchedIds: string[]): void {
    const db = load();
    const alert = db.alerts.find((a) => a.id === alertId && a.userId === userId);
    if (alert) {
      alert.lastRunAt = new Date().toISOString();
      alert.lastMatchCount = matchedIds.length;
    }
    db.notifications.unshift({
      id: genId('lnot'),
      userId,
      alertId,
      title,
      message,
      matchedPaperIds: matchedIds,
      read: false,
      createdAt: new Date().toISOString(),
    });
    save(db);
  },

  setRecommendationOptIn(userId: string, enabled: boolean, interests: string[] = []): void {
    const db = load();
    db.userPreferences[userId] = { recommendationsEnabled: enabled, researchInterests: interests };
    save(db);
  },

  // ---- Transparent Recommendations (from actual user history/collections) ----
  getRecommendationQuery(userId: string): { enabled: boolean; query: string; reason: string } {
    const db = load();
    const prefs = db.userPreferences[userId];
    if (prefs && prefs.recommendationsEnabled === false) {
      return { enabled: false, query: '', reason: 'Recommendations disabled by user.' };
    }
    if (prefs?.researchInterests?.length) {
      return {
        enabled: true,
        query: prefs.researchInterests.slice(0, 2).join(' OR '),
        reason: `Based on your selected research interests: ${prefs.researchInterests.slice(0, 2).join(', ')}.`,
      };
    }
    const recentLib = db.libraryEntries.filter((e) => e.userId === userId).slice(0, 3);
    if (recentLib.length > 0) {
      const kw = recentLib.flatMap((e) => [...e.paper.meshTerms, ...e.paper.keywords]).filter(Boolean);
      if (kw.length > 0) {
        return {
          enabled: true,
          query: kw.slice(0, 2).join(' OR '),
          reason: `Based on MeSH/keywords from papers saved in your library (${kw.slice(0, 2).join(', ')}).`,
        };
      }
      return {
        enabled: true,
        query: recentLib[0].paper.title.split(/\s+/).slice(0, 4).join(' '),
        reason: `Based on your recently saved paper: "${recentLib[0].paper.title.slice(0, 60)}".`,
      };
    }
    const recentSearch = db.searchHistory.find((h) => h.userId === userId);
    if (recentSearch) {
      return {
        enabled: true,
        query: recentSearch.query,
        reason: `Based on your recent search: "${recentSearch.query}".`,
      };
    }
    return {
      enabled: true,
      query: '',
      reason: 'Save papers or search topics to receive personalized recommendations.',
    };
  },
};

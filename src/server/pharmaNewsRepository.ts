import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  DEFAULT_PHARMA_NEWS_SETTINGS,
  INITIAL_PHARMA_NEWS_SOURCES,
  PHARMA_NEWS_CATEGORIES,
} from '../data/pharmaNewsSourcesData';
import type {
  PharmaClinicalTrialRecord,
  PharmaNewsArticle,
  PharmaNewsAuditLog,
  PharmaNewsCategory,
  PharmaNewsCorrection,
  PharmaNewsDigestJob,
  PharmaNewsDuplicate,
  PharmaNewsIngestionJob,
  PharmaNewsNotification,
  PharmaNewsProcessingLog,
  PharmaNewsRegion,
  PharmaNewsSettings,
  PharmaNewsSource,
  PharmaNewsSubscription,
  PharmaNewsVersion,
  PharmaRegulatoryUpdateRecord,
  PharmaSafetyAlertRecord,
  PublicationStatus,
  VerificationStatus,
} from '../types/pharmaNews';

export interface PharmaNewsDbState {
  articles: PharmaNewsArticle[];
  safetyAlerts: PharmaSafetyAlertRecord[];
  regulatoryUpdates: PharmaRegulatoryUpdateRecord[];
  clinicalTrials: PharmaClinicalTrialRecord[];
  sources: PharmaNewsSource[];
  ingestionJobs: PharmaNewsIngestionJob[];
  processingLogs: PharmaNewsProcessingLog[];
  versions: PharmaNewsVersion[];
  duplicates: PharmaNewsDuplicate[];
  corrections: PharmaNewsCorrection[];
  bookmarks: Array<{ userId: string; articleId: string; createdAt: string }>;
  subscriptions: Record<string, PharmaNewsSubscription>;
  notifications: PharmaNewsNotification[];
  digestJobs: PharmaNewsDigestJob[];
  settings: PharmaNewsSettings;
  auditLogs: PharmaNewsAuditLog[];
}

export class PharmaNewsError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const DB_FILE = path.resolve(process.cwd(), '.data', 'pharma-news-db.json');

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid'].forEach((k) =>
      u.searchParams.delete(k)
    );
    return u.toString().replace(/\/$/, '').toLowerCase();
  } catch {
    return (raw || '').trim().toLowerCase();
  }
}

export function normalizeTitleTokens(title: string): string[] {
  return (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

export function computeTitleSimilarity(a: string, b: string): number {
  const setA = new Set(normalizeTitleTokens(a));
  const setB = new Set(normalizeTitleTokens(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function computeDedupeKey(url: string, title: string): string {
  const base = normalizeUrl(url) || normalizeTitleTokens(title).join('-');
  return crypto.createHash('sha256').update(base).digest('hex').slice(0, 20);
}

function emptyDb(): PharmaNewsDbState {
  return {
    articles: [],
    safetyAlerts: [],
    regulatoryUpdates: [],
    clinicalTrials: [],
    sources: INITIAL_PHARMA_NEWS_SOURCES.map((s) => ({ ...s })),
    ingestionJobs: [],
    processingLogs: [],
    versions: [],
    duplicates: [],
    corrections: [],
    bookmarks: [],
    subscriptions: {},
    notifications: [],
    digestJobs: [],
    settings: { ...DEFAULT_PHARMA_NEWS_SETTINGS },
    auditLogs: [],
  };
}

let cached: PharmaNewsDbState | null = null;

function ensureDir(): void {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function load(): PharmaNewsDbState {
  if (cached) return cached;
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    cached = emptyDb();
    save(cached);
    return cached;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<PharmaNewsDbState>;
    const base = emptyDb();
    // Merge any newly added default sources without losing admin customizations
    const existingIds = new Set((parsed.sources || []).map((s) => s.id));
    const mergedSources = [
      ...(parsed.sources || []),
      ...base.sources.filter((s) => !existingIds.has(s.id)),
    ];
    cached = {
      ...base,
      ...parsed,
      sources: mergedSources,
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
    return cached;
  } catch {
    cached = emptyDb();
    return cached;
  }
}

function save(state: PharmaNewsDbState): void {
  ensureDir();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
  cached = state;
}

export function defaultSubscription(userId: string): PharmaNewsSubscription {
  return {
    userId,
    categories: [
      'Drug Safety',
      'Drug Recalls',
      'Drug Approvals',
      'Regulatory Affairs',
      'Clinical Trials',
      'Research Updates',
    ],
    regions: ['India', 'United States', 'Europe', 'Global'],
    instantCriticalAlerts: true,
    dailyDigest: false,
    weeklyDigest: true,
    browserNotificationsEnabled: false,
    emailNotificationsEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    updatedAt: new Date().toISOString(),
  };
}

export const PharmaNewsRepository = {
  getState(): PharmaNewsDbState {
    return load();
  },

  resetCacheForTests(): void {
    cached = null;
  },

  logAudit(actor: { uid: string; email: string }, action: string, entityType: string, entityId: string, summary: string): void {
    const db = load();
    db.auditLogs.unshift({
      id: genId('pnaud'),
      timestamp: new Date().toISOString(),
      actorUid: actor.uid,
      actorEmail: actor.email || actor.uid,
      action,
      entityType,
      entityId,
      summary,
    });
    if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
    save(db);
  },

  logProcessing(jobId: string, sourceId: string, step: string, level: 'info' | 'warn' | 'error', message: string): void {
    const db = load();
    db.processingLogs.unshift({
      id: genId('pnlog'),
      jobId,
      timestamp: new Date().toISOString(),
      sourceId,
      step,
      level,
      message,
    });
    if (db.processingLogs.length > 800) db.processingLogs = db.processingLogs.slice(0, 800);
    save(db);
  },

  detectDuplicate(candidate: {
    originalUrl: string;
    headline: string;
    doi?: string;
    pmid?: string;
    trialId?: string;
    sourceName: string;
  }): { existing: PharmaNewsArticle; reason: PharmaNewsDuplicate['reason']; similarity: number } | null {
    const db = load();
    if (!db.settings.enableDuplicateDetection) return null;
    const normUrl = normalizeUrl(candidate.originalUrl);
    const threshold = Math.max(0.5, Math.min(0.98, db.settings.duplicateSimilarityThreshold || 0.78));

    for (const a of db.articles) {
      if (normUrl && normalizeUrl(a.originalUrl) === normUrl) {
        return { existing: a, reason: 'exact-url', similarity: 1 };
      }
      if (candidate.doi && a.doi && candidate.doi.toLowerCase() === a.doi.toLowerCase()) {
        return { existing: a, reason: 'identifier-match', similarity: 1 };
      }
      if (candidate.pmid && a.pmid && candidate.pmid === a.pmid) {
        return { existing: a, reason: 'identifier-match', similarity: 1 };
      }
      if (candidate.trialId && a.trialId && candidate.trialId.toUpperCase() === a.trialId.toUpperCase()) {
        return { existing: a, reason: 'identifier-match', similarity: 1 };
      }
      const sim = computeTitleSimilarity(candidate.headline, a.headline);
      if (sim >= threshold) {
        return { existing: a, reason: 'normalized-title', similarity: Math.round(sim * 100) / 100 };
      }
    }
    return null;
  },

  recordDuplicate(dup: Omit<PharmaNewsDuplicate, 'id' | 'detectedAt' | 'resolved'>): void {
    const db = load();
    // Idempotency: avoid logging the same candidate title + existing id repeatedly
    const already = db.duplicates.some(
      (d) =>
        d.existingArticleId === dup.existingArticleId &&
        d.candidateUrl === dup.candidateUrl
    );
    if (already) return;
    db.duplicates.unshift({
      ...dup,
      id: genId('pndup'),
      detectedAt: new Date().toISOString(),
      resolved: false,
    });
    if (db.duplicates.length > 300) db.duplicates = db.duplicates.slice(0, 300);
    save(db);
  },

  recordVersion(article: PharmaNewsArticle, changedBy: string, changeReason: string): void {
    const db = load();
    db.versions.unshift({
      id: genId('pnver'),
      articleId: article.id,
      version: article.version,
      changedAt: new Date().toISOString(),
      changedBy,
      changeReason,
      snapshot: {
        headline: article.headline,
        summary: article.summary,
        category: article.category,
        verificationStatus: article.verificationStatus,
        publicationStatus: article.publicationStatus,
      },
    });
    if (db.versions.length > 1000) db.versions = db.versions.slice(0, 1000);
    save(db);
  },

  upsertArticleFromIngestion(
    input: Omit<PharmaNewsArticle, 'id' | 'dedupeKey' | 'version'>
  ): { created: boolean; duplicate: boolean; article: PharmaNewsArticle } {
    const db = load();
    const dup = this.detectDuplicate({
      originalUrl: input.originalUrl,
      headline: input.headline,
      doi: input.doi,
      pmid: input.pmid,
      trialId: input.trialId,
      sourceName: input.sourceName,
    });
    if (dup) {
      this.recordDuplicate({
        existingArticleId: dup.existing.id,
        existingTitle: dup.existing.headline,
        candidateTitle: input.headline,
        candidateUrl: input.originalUrl,
        sourceName: input.sourceName,
        similarityScore: dup.similarity,
        reason: dup.reason,
      });
      return { created: false, duplicate: true, article: dup.existing };
    }

    const article: PharmaNewsArticle = {
      ...input,
      id: genId('pn'),
      dedupeKey: computeDedupeKey(input.originalUrl, input.headline),
      version: 1,
    };
    db.articles.unshift(article);
    if (db.articles.length > 600) db.articles = db.articles.slice(0, 600);
    save(db);
    this.recordVersion(article, 'ingestion', `Ingested from ${article.sourceName}`);

    // Create in-app alert notification for critical safety/recall items automatically when published
    if (
      article.publicationStatus === 'Published' &&
      (article.priority === 'critical' || article.category === 'Drug Recalls')
    ) {
      this.createNotification({
        userId: '*',
        articleId: article.id,
        title: article.headline.slice(0, 120),
        message: `${article.sourceName}: ${article.summary.slice(0, 220)}`,
        category: article.category,
        severity: article.priority,
      });
    }
    return { created: true, duplicate: false, article };
  },

  upsertSafetyAlert(input: Omit<PharmaSafetyAlertRecord, 'id'>): PharmaSafetyAlertRecord {
    const db = load();
    const existing = db.safetyAlerts.find(
      (s) =>
        normalizeUrl(s.officialNotificationUrl) === normalizeUrl(input.officialNotificationUrl) &&
        s.drugOrProductName.toLowerCase() === input.drugOrProductName.toLowerCase()
    );
    if (existing) return existing;
    const record: PharmaSafetyAlertRecord = { ...input, id: genId('psa') };
    db.safetyAlerts.unshift(record);
    if (db.safetyAlerts.length > 300) db.safetyAlerts = db.safetyAlerts.slice(0, 300);
    save(db);
    return record;
  },

  upsertRegulatoryUpdate(input: Omit<PharmaRegulatoryUpdateRecord, 'id'>): PharmaRegulatoryUpdateRecord {
    const db = load();
    const existing = db.regulatoryUpdates.find(
      (r) =>
        normalizeUrl(r.originalDocumentUrl) === normalizeUrl(input.originalDocumentUrl) &&
        r.documentTitle.toLowerCase() === input.documentTitle.toLowerCase()
    );
    if (existing) return existing;
    const record: PharmaRegulatoryUpdateRecord = { ...input, id: genId('preg') };
    db.regulatoryUpdates.unshift(record);
    if (db.regulatoryUpdates.length > 300) db.regulatoryUpdates = db.regulatoryUpdates.slice(0, 300);
    save(db);
    return record;
  },

  upsertClinicalTrial(input: Omit<PharmaClinicalTrialRecord, 'id'>): PharmaClinicalTrialRecord {
    const db = load();
    const existing = db.clinicalTrials.find(
      (t) => t.trialIdentifier.toUpperCase() === input.trialIdentifier.toUpperCase()
    );
    if (existing) {
      const updated = { ...existing, ...input, id: existing.id };
      const idx = db.clinicalTrials.findIndex((t) => t.id === existing.id);
      db.clinicalTrials[idx] = updated;
      save(db);
      return updated;
    }
    const record: PharmaClinicalTrialRecord = { ...input, id: genId('pct') };
    db.clinicalTrials.unshift(record);
    if (db.clinicalTrials.length > 300) db.clinicalTrials = db.clinicalTrials.slice(0, 300);
    save(db);
    return record;
  },

  createManualArticle(
    input: Partial<PharmaNewsArticle> & { headline: string; summary: string; originalUrl: string; sourceName: string },
    actor: { uid: string; email: string }
  ): PharmaNewsArticle {
    const db = load();
    const article: PharmaNewsArticle = {
      id: genId('pn'),
      dedupeKey: computeDedupeKey(input.originalUrl, input.headline),
      headline: input.headline.trim(),
      originalTitle: (input.originalTitle || input.headline).trim(),
      summary: input.summary.trim(),
      sourceId: input.sourceId || 'manual-admin',
      sourceName: input.sourceName.trim(),
      sourceClassification: input.sourceClassification || 'Official Government Source',
      isOfficialGovernment: Boolean(input.isOfficialGovernment),
      isBreaking: Boolean(input.isBreaking),
      priority: input.priority || 'normal',
      category: PHARMA_NEWS_CATEGORIES.includes(input.category as PharmaNewsCategory)
        ? (input.category as PharmaNewsCategory)
        : 'Latest News',
      secondaryCategories: Array.isArray(input.secondaryCategories) ? input.secondaryCategories : [],
      region: (input.region || 'India') as PharmaNewsRegion,
      country: input.country || (input.region === 'India' ? 'India' : 'Global'),
      organization: input.organization || input.sourceName.trim(),
      publishedAt: input.publishedAt || null,
      updatedAt: new Date().toISOString(),
      retrievedAt: new Date().toISOString(),
      originalUrl: input.originalUrl.trim(),
      author: input.author,
      doi: input.doi,
      pmid: input.pmid,
      trialId: input.trialId,
      entities: input.entities || { drugs: [], diseases: [], technologies: [], organizations: [] },
      verificationStatus: input.verificationStatus || 'Awaiting Verification',
      publicationStatus: input.publicationStatus || 'Pending Review',
      version: 1,
      createdBy: 'admin',
      tags: Array.isArray(input.tags) ? input.tags : [],
    };
    db.articles.unshift(article);
    save(db);
    this.recordVersion(article, actor.email || actor.uid, 'Created manually by admin');
    this.logAudit(actor, 'CREATE_NEWS', 'article', article.id, `Created "${article.headline}"`);
    return article;
  },

  updateArticle(
    id: string,
    patch: Partial<PharmaNewsArticle>,
    actor: { uid: string; email: string },
    reason = 'Updated by admin'
  ): PharmaNewsArticle {
    const db = load();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) throw new PharmaNewsError('Article not found', 404);
    const current = db.articles[idx];
    const updated: PharmaNewsArticle = {
      ...current,
      ...patch,
      id: current.id,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
    };
    db.articles[idx] = updated;
    save(db);
    this.recordVersion(updated, actor.email || actor.uid, reason);
    this.logAudit(actor, 'UPDATE_NEWS', 'article', updated.id, `${reason}: "${updated.headline}"`);
    return updated;
  },

  setPublicationStatus(
    id: string,
    status: PublicationStatus,
    actor: { uid: string; email: string },
    verificationStatus?: VerificationStatus
  ): PharmaNewsArticle {
    const patch: Partial<PharmaNewsArticle> = { publicationStatus: status };
    if (verificationStatus) patch.verificationStatus = verificationStatus;
    const updated = this.updateArticle(id, patch, actor, `Status changed to ${status}`);
    if (status === 'Published' && (updated.priority === 'critical' || updated.isBreaking)) {
      this.createNotification({
        userId: '*',
        articleId: updated.id,
        title: updated.headline.slice(0, 120),
        message: `${updated.sourceName}: ${updated.summary.slice(0, 220)}`,
        category: updated.category,
        severity: updated.priority,
      });
    }
    return updated;
  },

  deleteArticle(id: string, actor: { uid: string; email: string }): void {
    const db = load();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) throw new PharmaNewsError('Article not found', 404);
    const [removed] = db.articles.splice(idx, 1);
    save(db);
    this.logAudit(actor, 'DELETE_NEWS', 'article', id, `Deleted "${removed.headline}"`);
  },

  createCorrection(
    input: { articleId: string; correctionType: PharmaNewsCorrection['correctionType']; description: string },
    actor: { uid: string; email: string }
  ): PharmaNewsCorrection {
    const db = load();
    const article = db.articles.find((a) => a.id === input.articleId);
    if (!article) throw new PharmaNewsError('Article not found', 404);
    const rec: PharmaNewsCorrection = {
      id: genId('pncor'),
      articleId: article.id,
      articleHeadline: article.headline,
      correctionType: input.correctionType,
      description: input.description.trim().slice(0, 1200),
      reportedBy: actor.email || actor.uid,
      createdAt: new Date().toISOString(),
      status: input.correctionType === 'User Report' ? 'open' : 'applied',
    };
    db.corrections.unshift(rec);
    if (input.correctionType === 'Retraction' || input.correctionType === 'Correction') {
      article.correctionNotice = rec.description;
      article.retracted = input.correctionType === 'Retraction';
      article.verificationStatus = 'Retracted or Corrected';
      article.version += 1;
      article.updatedAt = new Date().toISOString();
    }
    save(db);
    this.logAudit(actor, 'CORRECTION', 'article', article.id, `${input.correctionType}: ${rec.description.slice(0, 100)}`);
    return rec;
  },

  toggleBookmark(userId: string, articleId: string): string[] {
    const db = load();
    const idx = db.bookmarks.findIndex((b) => b.userId === userId && b.articleId === articleId);
    if (idx >= 0) {
      db.bookmarks.splice(idx, 1);
    } else {
      db.bookmarks.unshift({ userId, articleId, createdAt: new Date().toISOString() });
    }
    save(db);
    return db.bookmarks.filter((b) => b.userId === userId).map((b) => b.articleId);
  },

  getBookmarkedIds(userId: string): string[] {
    return load().bookmarks.filter((b) => b.userId === userId).map((b) => b.articleId);
  },

  getSubscription(userId: string): PharmaNewsSubscription {
    const db = load();
    return db.subscriptions[userId] || defaultSubscription(userId);
  },

  updateSubscription(userId: string, patch: Partial<PharmaNewsSubscription>): PharmaNewsSubscription {
    const db = load();
    const current = db.subscriptions[userId] || defaultSubscription(userId);
    const updated: PharmaNewsSubscription = {
      ...current,
      ...patch,
      userId,
      updatedAt: new Date().toISOString(),
    };
    db.subscriptions[userId] = updated;
    save(db);
    return updated;
  },

  createNotification(input: {
    userId: string;
    articleId?: string;
    alertId?: string;
    title: string;
    message: string;
    category: PharmaNewsCategory;
    severity: 'critical' | 'high' | 'normal';
  }): PharmaNewsNotification {
    const db = load();
    // Idempotency check
    const exists = db.notifications.find(
      (n) =>
        n.userId === input.userId &&
        ((input.articleId && n.articleId === input.articleId) ||
          (input.alertId && n.alertId === input.alertId))
    );
    if (exists) return exists;
    const notif: PharmaNewsNotification = {
      id: genId('pnntf'),
      ...input,
      createdAt: new Date().toISOString(),
      readBy: [],
      deliveryChannels: {
        inApp: 'delivered',
        browser: 'not-requested',
        email: 'not-configured',
        push: 'not-configured',
      },
    };
    db.notifications.unshift(notif);
    if (db.notifications.length > 200) db.notifications = db.notifications.slice(0, 200);
    save(db);
    return notif;
  },

  markNotificationRead(userId: string, notifId: string | 'ALL'): void {
    const db = load();
    for (const n of db.notifications) {
      if (notifId === 'ALL' || n.id === notifId) {
        if (!n.readBy.includes(userId)) n.readBy.push(userId);
      }
    }
    save(db);
  },

  generateDigest(kind: 'daily' | 'weekly', actor: { uid: string; email: string }): PharmaNewsDigestJob {
    const db = load();
    const cutoffMs = kind === 'daily' ? 24 * 3600 * 1000 : 7 * 24 * 3600 * 1000;
    const now = Date.now();
    const eligible = db.articles
      .filter((a) => a.publicationStatus === 'Published')
      .filter((a) => {
        const ts = Date.parse(a.publishedAt || a.retrievedAt);
        return Number.isFinite(ts) ? now - ts <= cutoffMs : true;
      })
      .slice(0, 15);
    const job: PharmaNewsDigestJob = {
      id: genId('pndig'),
      kind,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email || actor.uid,
      itemCount: eligible.length,
      headlineSummary:
        eligible.length > 0
          ? eligible.slice(0, 3).map((a) => a.headline).join(' · ')
          : 'No published items in selected window.',
      articleIds: eligible.map((a) => a.id),
      deliveryStatus: 'in-app-ready (email provider not configured)',
    };
    db.digestJobs.unshift(job);
    if (db.digestJobs.length > 50) db.digestJobs = db.digestJobs.slice(0, 50);
    save(db);
    this.logAudit(actor, 'GENERATE_DIGEST', 'digest', job.id, `Generated ${kind} digest (${job.itemCount} items)`);
    return job;
  },

  updateSource(id: string, patch: Partial<PharmaNewsSource>, actor: { uid: string; email: string }): PharmaNewsSource {
    const db = load();
    const idx = db.sources.findIndex((s) => s.id === id);
    if (idx === -1) throw new PharmaNewsError('Source not found', 404);
    db.sources[idx] = { ...db.sources[idx], ...patch, id };
    save(db);
    this.logAudit(actor, 'UPDATE_SOURCE', 'source', id, `Updated source ${db.sources[idx].name}`);
    return db.sources[idx];
  },

  updateSourceHealth(id: string, status: 'ok' | 'error' | 'skipped', error: string | null, count: number): void {
    const db = load();
    const idx = db.sources.findIndex((s) => s.id === id);
    if (idx === -1) return;
    db.sources[idx] = {
      ...db.sources[idx],
      lastFetchedAt: new Date().toISOString(),
      lastStatus: status,
      lastError: error,
      lastItemCount: count,
    };
    save(db);
  },

  updateSettings(patch: Partial<PharmaNewsSettings>, actor: { uid: string; email: string }): PharmaNewsSettings {
    const db = load();
    db.settings = {
      ...db.settings,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    save(db);
    this.logAudit(actor, 'UPDATE_SETTINGS', 'settings', 'global', 'Updated Pharmaceutical News & Alerts settings');
    return db.settings;
  },

  saveIngestionJob(job: PharmaNewsIngestionJob): void {
    const db = load();
    const idx = db.ingestionJobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) db.ingestionJobs[idx] = job;
    else db.ingestionJobs.unshift(job);
    if (db.ingestionJobs.length > 60) db.ingestionJobs = db.ingestionJobs.slice(0, 60);
    save(db);
  },

  resolveDuplicate(dupId: string, actor: { uid: string; email: string }): void {
    const db = load();
    const dup = db.duplicates.find((d) => d.id === dupId);
    if (!dup) throw new PharmaNewsError('Duplicate record not found', 404);
    dup.resolved = true;
    save(db);
    this.logAudit(actor, 'RESOLVE_DUPLICATE', 'duplicate', dupId, `Marked duplicate resolved`);
  },
};

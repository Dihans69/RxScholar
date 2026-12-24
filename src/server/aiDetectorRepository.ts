import fs from 'node:fs';
import path from 'node:path';
import { getFirestore } from 'firebase-admin/firestore';
import {
  DEFAULT_AI_DETECTOR_CONFIG,
  DEFAULT_DETECTOR_PROVIDERS,
} from '../data/aiDetectorPresets';
import type {
  AIDetectorAdminConfig,
  AdminDetectorAnalytics,
  DetectorAuditLog,
  DetectorInputSource,
  DetectorJob,
  DetectorProviderConfig,
  DetectorUsageLog,
  DocumentAnalysisMode,
  DocumentAnalysisReport,
  MembershipDetectorQuotaTier,
} from '../types/aiDetectorTypes';

const STORE_FILE = path.join(process.cwd(), '.data', 'ai-detector-db.json');

export interface DetectorActor {
  uid: string;
  email?: string;
  isAdmin?: boolean;
  planId?: 'free' | 'premium' | 'professional';
}

export class DetectorQuotaError extends Error {
  public statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'DetectorQuotaError';
  }
}

export class DetectorRateLimitError extends Error {
  public statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'DetectorRateLimitError';
  }
}

export class DetectorAccessError extends Error {
  public statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'DetectorAccessError';
  }
}

export class DetectorNotFoundError extends Error {
  public statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'DetectorNotFoundError';
  }
}

export class DetectorValidationError extends Error {
  public statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'DetectorValidationError';
  }
}

interface PersistedDetectorState {
  configuration: AIDetectorAdminConfig;
  providers: Record<string, DetectorProviderConfig>;
  jobs: Record<string, DetectorJob>;
  reports: Record<string, DocumentAnalysisReport>;
  usageLogs: DetectorUsageLog[];
  auditLogs: DetectorAuditLog[];
  userPlans: Record<string, 'free' | 'premium' | 'professional'>;
}

function buildInitialState(): PersistedDetectorState {
  const providersMap: Record<string, DetectorProviderConfig> = {};
  for (const p of DEFAULT_DETECTOR_PROVIDERS) {
    providersMap[p.id] = p;
  }
  return {
    configuration: { ...DEFAULT_AI_DETECTOR_CONFIG },
    providers: providersMap,
    jobs: {},
    reports: {},
    usageLogs: [],
    auditLogs: [],
    userPlans: {},
  };
}

class AIDetectorRepositoryImpl {
  private state: PersistedDetectorState;

  constructor() {
    this.state = this.load();
  }

  private load(): PersistedDetectorState {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedDetectorState>;
        const init = buildInitialState();
        return {
          configuration: {
            ...init.configuration,
            ...(parsed.configuration || {}),
            membershipTiers: {
              ...init.configuration.membershipTiers,
              ...(parsed.configuration?.membershipTiers || {}),
            },
          },
          providers: { ...init.providers, ...(parsed.providers || {}) },
          jobs: parsed.jobs || {},
          reports: parsed.reports || {},
          usageLogs: Array.isArray(parsed.usageLogs) ? parsed.usageLogs : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          userPlans: parsed.userPlans || {},
        };
      }
    } catch {
      // Corrupt store recovery -> initialize clean state
    }
    return buildInitialState();
  }

  private persist(): void {
    try {
      const dir = path.dirname(STORE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes
    }
  }

  private syncFirestoreDoc(collection: string, docId: string, data: Record<string, unknown>): void {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    try {
      const db = getFirestore();
      db.collection(collection)
        .doc(docId)
        .set(data, { merge: true })
        .catch(() => {});
    } catch {
      // Firebase Admin not active in offline mode
    }
  }

  // ----------------------------------------------------
  // CONFIGURATION & TIER QUOTA ENFORCEMENT
  // ----------------------------------------------------
  public getConfiguration(): AIDetectorAdminConfig {
    return this.state.configuration;
  }

  public updateConfiguration(
    patch: Partial<AIDetectorAdminConfig>,
    actor: DetectorActor
  ): AIDetectorAdminConfig {
    const prev = this.state.configuration;
    const next: AIDetectorAdminConfig = {
      ...prev,
      ...patch,
      membershipTiers: patch.membershipTiers
        ? { ...prev.membershipTiers, ...patch.membershipTiers }
        : prev.membershipTiers,
      pricing: patch.pricing ? { ...prev.pricing, ...patch.pricing } : prev.pricing,
      updatedAt: new Date().toISOString(),
    };
    this.state.configuration = next;
    this.recordAudit({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'DETECTOR_CONFIG_UPDATED',
      targetType: 'configuration',
      targetId: 'global',
      details: { updatedKeys: Object.keys(patch) },
    });
    this.persist();
    this.syncFirestoreDoc('aiDetectorConfigurations', 'global', next as unknown as Record<string, unknown>);
    return next;
  }

  public setUserPlan(userId: string, planId: 'free' | 'premium' | 'professional'): void {
    this.state.userPlans[userId] = planId;
    this.persist();
  }

  public getUserTier(actor: DetectorActor): MembershipDetectorQuotaTier {
    const planId = actor.planId || this.state.userPlans[actor.uid] || 'free';
    return (
      this.state.configuration.membershipTiers[planId] ||
      this.state.configuration.membershipTiers.free
    );
  }

  public getUserUsageSummary(actor: DetectorActor): {
    plan: MembershipDetectorQuotaTier;
    dailyUsed: number;
    monthlyUsed: number;
    lastMinuteCount: number;
  } {
    const now = Date.now();
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const userLogs = this.state.usageLogs.filter(
      (l) => l.userId === actor.uid && l.action === 'analyze' && l.success
    );
    const dailyUsed = userLogs.filter((l) => new Date(l.timestamp).getTime() >= dayStart.getTime()).length;
    const monthlyUsed = userLogs.filter((l) => new Date(l.timestamp).getTime() >= monthStart.getTime()).length;
    const lastMinuteCount = this.state.usageLogs.filter(
      (l) => l.userId === actor.uid && now - new Date(l.timestamp).getTime() <= 60_000
    ).length;

    return {
      plan: this.getUserTier(actor),
      dailyUsed,
      monthlyUsed,
      lastMinuteCount,
    };
  }

  public enforceRateAndQuota(
    actor: DetectorActor,
    options: { wordCount: number; isUpload?: boolean; requiresExternalProvider?: boolean }
  ): void {
    const cfg = this.state.configuration;
    if (!cfg.isDetectorActive && !actor.isAdmin) {
      throw new DetectorAccessError('AI Writing Detector is currently paused by an administrator.');
    }

    const summary = this.getUserUsageSummary(actor);
    if (!actor.isAdmin) {
      if (summary.lastMinuteCount >= cfg.rateLimitPerMinute) {
        throw new DetectorRateLimitError(
          `Rate limit reached (${cfg.rateLimitPerMinute} checks/minute). Please wait briefly before running another check.`
        );
      }
      if (summary.dailyUsed >= summary.plan.dailyChecksLimit) {
        throw new DetectorQuotaError(
          `Daily check limit (${summary.plan.dailyChecksLimit}) reached for your ${summary.plan.label}.`
        );
      }
      if (summary.monthlyUsed >= summary.plan.monthlyChecksLimit) {
        throw new DetectorQuotaError(
          `Monthly check limit (${summary.plan.monthlyChecksLimit}) reached for your ${summary.plan.label}.`
        );
      }
      if (options.wordCount > summary.plan.maxWordsPerCheck) {
        throw new DetectorQuotaError(
          `Document length (${options.wordCount} words) exceeds your ${summary.plan.label} cap of ${summary.plan.maxWordsPerCheck} words.`
        );
      }
      if (options.isUpload && !summary.plan.allowDocumentUpload) {
        throw new DetectorQuotaError(`Document file uploads require an upgraded membership tier.`);
      }
      if (options.requiresExternalProvider && !summary.plan.allowExternalProvider) {
        throw new DetectorQuotaError(
          `External calibrated detector checks require Premium or Professional membership.`
        );
      }
    }
    if (options.wordCount > cfg.maxTextLengthWords) {
      throw new DetectorValidationError(
        `Submitted text (${options.wordCount} words) exceeds system maximum (${cfg.maxTextLengthWords} words).`
      );
    }
  }

  // ----------------------------------------------------
  // PROVIDERS (INTEGRATION-LINKED)
  // ----------------------------------------------------
  public listProviders(): DetectorProviderConfig[] {
    return Object.values(this.state.providers);
  }

  public getProvider(providerId: string): DetectorProviderConfig | null {
    return this.state.providers[providerId] || null;
  }

  public getActiveCalibratedDetectorProvider(): DetectorProviderConfig | null {
    return (
      Object.values(this.state.providers).find(
        (p) =>
          p.providerType === 'ai-detector' &&
          p.isEnabled &&
          p.isCalibrated &&
          Boolean(p.endpointUrl) &&
          p.connectionStatus === 'connected'
      ) || null
    );
  }

  public getActiveSimilarityProvider(): DetectorProviderConfig | null {
    return (
      Object.values(this.state.providers).find(
        (p) =>
          p.providerType === 'plagiarism-checker' &&
          p.isEnabled &&
          Boolean(p.endpointUrl) &&
          p.connectionStatus === 'connected'
      ) || null
    );
  }

  public upsertProvider(
    payload: Partial<DetectorProviderConfig> & { id?: string },
    actor: DetectorActor
  ): DetectorProviderConfig {
    const id =
      payload.id?.trim() ||
      `prov_${(payload.name || 'custom').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;
    const existing = this.state.providers[id];
    const now = new Date().toISOString();
    const record: DetectorProviderConfig = {
      id,
      integrationId: payload.integrationId ?? existing?.integrationId ?? 'external-ai-detector',
      name: payload.name ?? existing?.name ?? 'Custom Detector Provider',
      providerType: payload.providerType ?? existing?.providerType ?? 'ai-detector',
      endpointUrl: payload.endpointUrl ?? existing?.endpointUrl ?? '',
      modelVersion: payload.modelVersion ?? existing?.modelVersion ?? '',
      supportedLanguages: payload.supportedLanguages ?? existing?.supportedLanguages ?? ['en'],
      supportedFileTypes: payload.supportedFileTypes ?? existing?.supportedFileTypes ?? ['txt', 'md', 'pdf', 'docx'],
      maxWordsPerRequest: payload.maxWordsPerRequest ?? existing?.maxWordsPerRequest ?? 15000,
      isEnabled: payload.isEnabled ?? existing?.isEnabled ?? false,
      isCalibrated: payload.isCalibrated ?? existing?.isCalibrated ?? true,
      connectionStatus:
        payload.connectionStatus ??
        existing?.connectionStatus ??
        (payload.endpointUrl ? 'connected' : 'unconfigured'),
      lastTestedAt: payload.lastTestedAt ?? existing?.lastTestedAt ?? null,
      lastErrorMessage: payload.lastErrorMessage ?? existing?.lastErrorMessage ?? null,
      limitationsNote:
        payload.limitationsNote ??
        existing?.limitationsNote ??
        'External provider calibrated against vendor documentation.',
      updatedAt: now,
    };
    this.state.providers[id] = record;
    this.recordAudit({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: existing ? 'DETECTOR_PROVIDER_UPDATED' : 'DETECTOR_PROVIDER_CREATED',
      targetType: 'provider',
      targetId: id,
      details: { name: record.name, providerType: record.providerType, isEnabled: record.isEnabled },
    });
    this.persist();
    this.syncFirestoreDoc('aiDetectorProviders', id, record as unknown as Record<string, unknown>);
    return record;
  }

  public deleteProvider(providerId: string, actor: DetectorActor): void {
    if (!this.state.providers[providerId]) {
      throw new DetectorNotFoundError(`Provider "${providerId}" not found.`);
    }
    delete this.state.providers[providerId];
    this.recordAudit({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'DETECTOR_PROVIDER_DELETED',
      targetType: 'provider',
      targetId: providerId,
      details: {},
    });
    this.persist();
  }

  // ----------------------------------------------------
  // JOBS (IDEMPOTENCY, CANCELLATION, RETRY TRACKING)
  // ----------------------------------------------------
  public createJob(params: {
    userId: string;
    documentName: string;
    inputSource: DetectorInputSource;
    analysisMode: DocumentAnalysisMode;
    wordCount: number;
    idempotencyKey?: string;
  }): { job: DetectorJob; deduplicated: boolean } {
    if (params.idempotencyKey) {
      const existing = Object.values(this.state.jobs).find(
        (j) =>
          j.userId === params.userId &&
          j.idempotencyKey === params.idempotencyKey &&
          j.status !== 'failed' &&
          j.status !== 'cancelled'
      );
      if (existing) return { job: existing, deduplicated: true };
    }
    const now = new Date().toISOString();
    const id = `djob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const job: DetectorJob = {
      id,
      userId: params.userId,
      documentName: params.documentName,
      inputSource: params.inputSource,
      analysisMode: params.analysisMode,
      status: 'queued',
      idempotencyKey: params.idempotencyKey,
      wordCount: params.wordCount,
      retryCount: 0,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    this.state.jobs[id] = job;
    this.persist();
    this.syncFirestoreDoc('aiDetectorJobs', id, job as unknown as Record<string, unknown>);
    return { job, deduplicated: false };
  }

  public updateJob(
    jobId: string,
    patch: Partial<DetectorJob>
  ): DetectorJob | null {
    const existing = this.state.jobs[jobId];
    if (!existing) return null;
    const next: DetectorJob = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.state.jobs[jobId] = next;
    this.persist();
    this.syncFirestoreDoc('aiDetectorJobs', jobId, next as unknown as Record<string, unknown>);
    return next;
  }

  public cancelJob(jobId: string, actor: DetectorActor): DetectorJob {
    const job = this.state.jobs[jobId];
    if (!job) throw new DetectorNotFoundError(`Detection job "${jobId}" not found.`);
    if (job.userId !== actor.uid && !actor.isAdmin) {
      throw new DetectorAccessError('You do not have permission to cancel this detection job.');
    }
    const updated = this.updateJob(jobId, {
      status: 'cancelled',
      completedAt: new Date().toISOString(),
    })!;
    return updated;
  }

  public getJob(jobId: string, actor: DetectorActor): DetectorJob {
    const job = this.state.jobs[jobId];
    if (!job) throw new DetectorNotFoundError(`Detection job "${jobId}" not found.`);
    if (job.userId !== actor.uid && !actor.isAdmin) {
      throw new DetectorAccessError('Unauthorized access to detection job.');
    }
    return job;
  }

  // ----------------------------------------------------
  // REPORTS (STRICT USER ISOLATION & PRIVACY MINIMALISM)
  // ----------------------------------------------------
  public saveReport(report: DocumentAnalysisReport, actor: DetectorActor): DocumentAnalysisReport {
    const cfg = this.state.configuration;
    const sanitizeForPersistence: DocumentAnalysisReport = {
      ...report,
      userId: actor.uid,
      rawTextRetained: cfg.retainRawSubmittedText,
      extractedText: cfg.retainRawSubmittedText ? report.extractedText : '',
      retentionPolicyDays: cfg.privacyRetentionDays,
    };
    this.state.reports[report.id] = sanitizeForPersistence;
    this.pruneExpiredReports();
    this.persist();
    this.syncFirestoreDoc(
      'aiDetectorReports',
      report.id,
      sanitizeForPersistence as unknown as Record<string, unknown>
    );
    // Return full in-session report to the owner so interactive highlighting works cleanly right after run
    return {
      ...report,
      userId: actor.uid,
    };
  }

  public pruneExpiredReports(): number {
    const now = Date.now();
    let pruned = 0;
    for (const [id, rep] of Object.entries(this.state.reports)) {
      const retentionMs = (rep.retentionPolicyDays || this.state.configuration.privacyRetentionDays) * 86_400_000;
      const age = now - new Date(rep.analyzedAt).getTime();
      if (age > retentionMs) {
        delete this.state.reports[id];
        pruned++;
      }
    }
    return pruned;
  }

  public listUserReports(actor: DetectorActor): DocumentAnalysisReport[] {
    this.pruneExpiredReports();
    return Object.values(this.state.reports)
      .filter((r) => r.userId === actor.uid)
      .sort((a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime());
  }

  public getReportForUser(reportId: string, actor: DetectorActor): DocumentAnalysisReport {
    const rep = this.state.reports[reportId];
    if (!rep) throw new DetectorNotFoundError(`Detection report "${reportId}" not found.`);
    // Strict privacy isolation: even admins cannot read private user submissions unless owner
    if (rep.userId !== actor.uid) {
      throw new DetectorAccessError(
        'Access denied: you can only access detection reports that belong to your own account.'
      );
    }
    return rep;
  }

  public deleteReport(reportId: string, actor: DetectorActor): void {
    const rep = this.state.reports[reportId];
    if (!rep) throw new DetectorNotFoundError(`Detection report "${reportId}" not found.`);
    if (rep.userId !== actor.uid) {
      throw new DetectorAccessError('You can only delete your own detection reports.');
    }
    delete this.state.reports[reportId];
    this.recordAudit({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'DETECTOR_REPORT_DELETED',
      targetType: 'report',
      targetId: reportId,
      details: { documentName: rep.documentName },
    });
    this.persist();
  }

  // ----------------------------------------------------
  // USAGE & AUDIT LOGS + REAL ADMIN ANALYTICS
  // ----------------------------------------------------
  public recordUsage(entry: Omit<DetectorUsageLog, 'id' | 'timestamp'>): DetectorUsageLog {
    const log: DetectorUsageLog = {
      ...entry,
      id: `dlog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.usageLogs.unshift(log);
    if (this.state.usageLogs.length > 2000) {
      this.state.usageLogs = this.state.usageLogs.slice(0, 2000);
    }
    this.persist();
    this.syncFirestoreDoc('aiDetectorUsageLogs', log.id, log as unknown as Record<string, unknown>);
    return log;
  }

  public recordAudit(entry: Omit<DetectorAuditLog, 'id' | 'timestamp'>): DetectorAuditLog {
    const log: DetectorAuditLog = {
      ...entry,
      id: `daudit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(log);
    if (this.state.auditLogs.length > 1000) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 1000);
    }
    this.persist();
    this.syncFirestoreDoc('aiDetectorAuditLogs', log.id, log as unknown as Record<string, unknown>);
    return log;
  }

  public getAdminAnalytics(): AdminDetectorAnalytics {
    const analysisLogs = this.state.usageLogs.filter((l) => l.action === 'analyze');
    const successful = analysisLogs.filter((l) => l.success);
    const failed = analysisLogs.filter((l) => !l.success);
    const allReports = Object.values(this.state.reports);

    const byFileType: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const byMethod: Record<string, number> = {};

    for (const log of analysisLogs) {
      byFileType[log.fileType || 'text/plain'] = (byFileType[log.fileType || 'text/plain'] || 0) + 1;
      byMethod[log.methodUsed || 'statistical-linguistic-only'] =
        (byMethod[log.methodUsed || 'statistical-linguistic-only'] || 0) + 1;
    }

    for (const rep of allReports) {
      byCategory[rep.analysisMode] = (byCategory[rep.analysisMode] || 0) + 1;
    }

    const topCategory =
      Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None recorded yet';

    const avgProcessingTimeMs =
      successful.length > 0
        ? Math.round(
            successful.reduce((acc, l) => acc + (l.processingTimeMs || 0), 0) / successful.length
          )
        : 0;

    return {
      totalAnalyses: analysisLogs.length,
      successfulAnalyses: successful.length,
      failedAnalyses: failed.length,
      totalWordsAnalyzed: successful.reduce((acc, l) => acc + (l.wordCount || 0), 0),
      totalPagesAnalyzed: allReports.reduce((acc, r) => acc + (r.pageCount || 1), 0),
      avgProcessingTimeMs,
      mostUsedDocumentCategory: topCategory,
      byFileType,
      byCategory,
      byMethod,
      recentLogs: this.state.usageLogs.slice(0, 30),
      lastUpdated: new Date().toISOString(),
    };
  }
}

export const AIDetectorRepository = new AIDetectorRepositoryImpl();

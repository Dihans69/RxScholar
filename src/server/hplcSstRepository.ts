import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_SST_SETTINGS,
  SEED_SST_METHODS,
} from '../data/hplcSstSeedData';
import {
  calculateAllSSTParameters,
  calculateStandardPrep,
  evaluateSSTAgainstCriteria,
} from '../lib/hplcSstEngine';
import type {
  SSTAcceptanceCriterion,
  SSTAnalysisRecord,
  SSTAuditLogEntry,
  SSTBootstrapPayload,
  SSTInstrumentConfig,
  SSTMethodRecord,
  SSTReviewEntry,
  SSTReviewStatus,
  SSTSettings,
} from '../types/hplcSst';

interface SSTMethodVersionSnapshot {
  id: string;
  methodDocId: string;
  methodId: string;
  version: string;
  snapshot: SSTMethodRecord;
  savedAt: string;
  savedBy: string;
  reason: string;
}

interface SSTCriteriaVersionSnapshot {
  id: string;
  criterionId: string;
  methodDocId: string;
  version: number;
  snapshot: SSTAcceptanceCriterion;
  savedAt: string;
  savedBy: string;
  reason: string;
}

interface HplcSSTDBShape {
  methods: SSTMethodRecord[];
  methodVersions: SSTMethodVersionSnapshot[];
  criteriaVersions: SSTCriteriaVersionSnapshot[];
  analyses: SSTAnalysisRecord[];
  savedInstruments: SSTInstrumentConfig[];
  auditLogs: SSTAuditLogEntry[];
  settings: SSTSettings;
  aiUsageCount: Record<string, number>;
}

const DB_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DB_DIR, 'hplc-sst-db.json');

function defaultDb(): HplcSSTDBShape {
  return {
    methods: structuredClone(SEED_SST_METHODS),
    methodVersions: [],
    criteriaVersions: [],
    analyses: [],
    savedInstruments: SEED_SST_METHODS.map((m) => ({
      ...structuredClone(m.instrumentConfig),
      id: `inst-seed-${m.id}`,
      label: `${m.instrumentConfig.instrumentId} — ${m.title.split('(')[0].trim()} (Educational)`,
    })),
    auditLogs: [],
    settings: structuredClone(DEFAULT_SST_SETTINGS),
    aiUsageCount: {},
  };
}

function readDb(): HplcSSTDBShape {
  try {
    if (!fs.existsSync(DB_FILE)) return defaultDb();
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<HplcSSTDBShape>;
    return {
      methods:
        Array.isArray(parsed.methods) && parsed.methods.length > 0
          ? parsed.methods
          : structuredClone(SEED_SST_METHODS),
      methodVersions: Array.isArray(parsed.methodVersions) ? parsed.methodVersions : [],
      criteriaVersions: Array.isArray(parsed.criteriaVersions) ? parsed.criteriaVersions : [],
      analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
      savedInstruments: Array.isArray(parsed.savedInstruments) ? parsed.savedInstruments : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      settings: parsed.settings
        ? { ...DEFAULT_SST_SETTINGS, ...parsed.settings }
        : structuredClone(DEFAULT_SST_SETTINGS),
      aiUsageCount:
        parsed.aiUsageCount && typeof parsed.aiUsageCount === 'object'
          ? parsed.aiUsageCount
          : {},
    };
  } catch {
    return defaultDb();
  }
}

function writeDb(db: HplcSSTDBShape): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function appendAudit(
  db: HplcSSTDBShape,
  entry: Omit<SSTAuditLogEntry, 'id' | 'timestamp'>
): void {
  db.auditLogs.unshift({
    id: makeId('aud'),
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.auditLogs.length > 1000) {
    db.auditLogs = db.auditLogs.slice(0, 1000);
  }
}

export class SSTForbiddenError extends Error {
  status = 403;
}
export class SSTNotFoundError extends Error {
  status = 404;
}
export class SSTConflictError extends Error {
  status = 409;
}

export const HplcSSTRepository = {
  getSettings(): SSTSettings {
    return readDb().settings;
  },

  updateSettings(
    patch: Partial<SSTSettings>,
    actorUid: string,
    actorEmail: string
  ): SSTSettings {
    const db = readDb();
    db.settings = {
      ...db.settings,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'UPDATE_SETTINGS',
      entityType: 'settings',
      entityId: 'global',
      summary: 'Updated HPLC SST global module settings.',
      metadata: { keys: Object.keys(patch) },
    });
    writeDb(db);
    return db.settings;
  },

  checkAndIncrementAIUsage(userId: string, isPro: boolean): { allowed: boolean; used: number; limit: number } {
    const db = readDb();
    const limit = isPro ? db.settings.aiDailyLimitPro : db.settings.aiDailyLimitFree;
    const dayKey = new Date().toISOString().slice(0, 10);
    const key = `${userId}:${dayKey}`;
    const current = db.aiUsageCount[key] || 0;
    if (current >= limit) {
      return { allowed: false, used: current, limit };
    }
    db.aiUsageCount[key] = current + 1;
    writeDb(db);
    return { allowed: true, used: current + 1, limit };
  },

  getBootstrap(params: {
    userId?: string;
    isAuthenticated: boolean;
    canViewAllAnalyses: boolean;
    canViewAuditLogs: boolean;
  }): SSTBootstrapPayload {
    const db = readDb();
    const visibleAnalyses = !params.isAuthenticated
      ? []
      : params.canViewAllAnalyses
      ? db.analyses
      : db.analyses.filter((a) => a.userId === params.userId || a.analysisType === 'simulation');

    // Compute stats STRICTLY from authorized records; separate simulations from controlled pass/fail
    const controlled = visibleAnalyses.filter(
      (a) => a.analysisType === 'actual' || a.analysisType === 'uploaded'
    );
    const simulatedCount = visibleAnalyses.filter((a) => a.analysisType === 'simulation').length;

    const stats = {
      totalAnalyses: visibleAnalyses.length,
      passedAnalyses: controlled.filter((a) => a.evaluation?.overallTechnicalStatus === 'PASS').length,
      failedAnalyses: controlled.filter((a) => a.evaluation?.overallTechnicalStatus === 'FAIL').length,
      pendingReviews: controlled.filter((a) => a.reviewStatus === 'Pending Review').length,
      draftMethods: db.methods.filter((m) => m.approvalStatus === 'Draft' || m.approvalStatus === 'Pending Approval').length,
      simulatedCount,
      actualAndUploadedCount: controlled.length,
    };

    const visibleMethods = db.settings.allowEducationalSimulations
      ? db.methods
      : db.methods.filter((m) => !m.isSimulationOnly);

    return {
      methods: visibleMethods,
      analyses: visibleAnalyses,
      savedInstruments: db.savedInstruments,
      auditLogs: params.canViewAuditLogs ? db.auditLogs.slice(0, 200) : [],
      settings: db.settings,
      stats,
    };
  },

  listMethods(): SSTMethodRecord[] {
    return readDb().methods;
  },

  createMethod(
    input: Partial<SSTMethodRecord>,
    actorUid: string,
    actorEmail: string
  ): SSTMethodRecord {
    const db = readDb();
    const now = new Date().toISOString();
    const methodId = String(input.methodId || '').trim();
    const title = String(input.title || '').trim();
    if (!methodId || !title) {
      throw new Error('methodId and title are required.');
    }
    const id = makeId('mth');
    const version = String(input.version || '1.0').trim();
    const rawCriteria = Array.isArray(input.criteria) ? input.criteria : [];
    const criteria: SSTAcceptanceCriterion[] = rawCriteria.map((c) => ({
      ...c,
      id: c.id || makeId('crit'),
      methodId,
      methodVersion: version,
      // New criteria always start as Draft; approval requires separate RBAC action
      approvalStatus: 'Draft',
      approvedBy: undefined,
      approvedAt: undefined,
      version: 1,
    }));

    const record: SSTMethodRecord = {
      id,
      methodId,
      version,
      title,
      productName: String(input.productName || '').trim(),
      analyteName: String(input.analyteName || '').trim(),
      description: String(input.description || '').trim(),
      sourceType: input.sourceType || 'method-specific',
      sourceReference: String(input.sourceReference || '').trim(),
      requiredReplicateCount:
        typeof input.requiredReplicateCount === 'number' && input.requiredReplicateCount >= 2
          ? Math.round(input.requiredReplicateCount)
          : null,
      preferredResolutionConvention: input.preferredResolutionConvention || 'baseline',
      preferredPlatesConvention: input.preferredPlatesConvention || 'half-height',
      approvalStatus: 'Draft',
      isSimulationOnly: Boolean(input.isSimulationOnly || input.sourceType === 'educational-example'),
      instrumentConfig: input.instrumentConfig as SSTInstrumentConfig,
      criteria,
      createdBy: actorEmail || actorUid,
      createdAt: now,
      updatedAt: now,
    };

    db.methods.unshift(record);
    db.methodVersions.unshift({
      id: makeId('mv'),
      methodDocId: record.id,
      methodId: record.methodId,
      version: record.version,
      snapshot: structuredClone(record),
      savedAt: now,
      savedBy: actorEmail || actorUid,
      reason: 'Initial method creation',
    });
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'CREATE_METHOD',
      entityType: 'method',
      entityId: record.id,
      summary: `Created draft HPLC method ${record.methodId} v${record.version} (${record.title}).`,
    });
    writeDb(db);
    return record;
  },

  updateMethod(
    id: string,
    patch: Partial<SSTMethodRecord>,
    actorUid: string,
    actorEmail: string,
    canApprove: boolean
  ): SSTMethodRecord {
    const db = readDb();
    const idx = db.methods.findIndex((m) => m.id === id);
    if (idx === -1) throw new SSTNotFoundError('Method not found.');
    const existing = db.methods[idx];
    if (existing.approvalStatus === 'Approved' && !canApprove) {
      throw new SSTForbiddenError('Approved methods cannot be modified without SST approval authority.');
    }

    const now = new Date().toISOString();
    // Snapshot previous version before updating
    db.methodVersions.unshift({
      id: makeId('mv'),
      methodDocId: existing.id,
      methodId: existing.methodId,
      version: existing.version,
      snapshot: structuredClone(existing),
      savedAt: now,
      savedBy: actorEmail || actorUid,
      reason: 'Pre-update snapshot',
    });

    const nextVersion = existing.approvalStatus === 'Approved'
      ? incrementMinorVersion(existing.version)
      : existing.version;

    const updated: SSTMethodRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      methodId: existing.methodId,
      version: nextVersion,
      approvalStatus: existing.approvalStatus === 'Approved' ? 'Draft' : existing.approvalStatus,
      updatedAt: now,
    };
    db.methods[idx] = updated;
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'UPDATE_METHOD',
      entityType: 'method',
      entityId: updated.id,
      summary: `Updated method ${updated.methodId} to v${updated.version} (status: ${updated.approvalStatus}).`,
    });
    writeDb(db);
    return updated;
  },

  approveMethod(id: string, actorUid: string, actorEmail: string): SSTMethodRecord {
    const db = readDb();
    const idx = db.methods.findIndex((m) => m.id === id);
    if (idx === -1) throw new SSTNotFoundError('Method not found.');
    const now = new Date().toISOString();
    const m = db.methods[idx];
    m.approvalStatus = 'Approved';
    m.approvedBy = actorEmail || actorUid;
    m.approvedAt = now;
    m.updatedAt = now;
    db.methodVersions.unshift({
      id: makeId('mv'),
      methodDocId: m.id,
      methodId: m.methodId,
      version: m.version,
      snapshot: structuredClone(m),
      savedAt: now,
      savedBy: actorEmail || actorUid,
      reason: 'Method approved',
    });
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'APPROVE_METHOD',
      entityType: 'method',
      entityId: m.id,
      summary: `Approved HPLC method ${m.methodId} v${m.version}.`,
    });
    writeDb(db);
    return m;
  },

  addCriterionToMethod(
    methodDocId: string,
    criterionInput: Omit<SSTAcceptanceCriterion, 'id' | 'methodId' | 'methodVersion' | 'approvalStatus' | 'version' | 'approvedBy' | 'approvedAt'>,
    actorUid: string,
    actorEmail: string
  ): SSTAcceptanceCriterion {
    const db = readDb();
    const method = db.methods.find((m) => m.id === methodDocId);
    if (!method) throw new SSTNotFoundError('Method not found.');
    const now = new Date().toISOString();
    const existingCount = method.criteria.filter((c) => c.parameterKey === criterionInput.parameterKey).length;
    const crit: SSTAcceptanceCriterion = {
      ...criterionInput,
      id: makeId('crit'),
      methodId: method.methodId,
      methodVersion: method.version,
      approvalStatus: 'Draft',
      version: existingCount + 1,
      effectiveDate: criterionInput.effectiveDate || now.slice(0, 10),
    };
    method.criteria.push(crit);
    method.updatedAt = now;
    db.criteriaVersions.unshift({
      id: makeId('cv'),
      criterionId: crit.id,
      methodDocId,
      version: crit.version,
      snapshot: structuredClone(crit),
      savedAt: now,
      savedBy: actorEmail || actorUid,
      reason: 'Created draft criterion',
    });
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'ADD_CRITERION',
      entityType: 'criteria',
      entityId: crit.id,
      summary: `Added draft criterion "${crit.parameterName}" (${crit.operator} ${crit.limitValue ?? `${crit.limitMin}-${crit.limitMax}`}) to ${method.methodId}.`,
    });
    writeDb(db);
    return crit;
  },

  approveCriterion(criterionId: string, actorUid: string, actorEmail: string): SSTAcceptanceCriterion {
    const db = readDb();
    for (const method of db.methods) {
      const idx = method.criteria.findIndex((c) => c.id === criterionId);
      if (idx !== -1) {
        const now = new Date().toISOString();
        const crit = method.criteria[idx];
        crit.approvalStatus = 'Approved';
        crit.approvedBy = actorEmail || actorUid;
        crit.approvedAt = now;
        method.updatedAt = now;
        db.criteriaVersions.unshift({
          id: makeId('cv'),
          criterionId: crit.id,
          methodDocId: method.id,
          version: crit.version,
          snapshot: structuredClone(crit),
          savedAt: now,
          savedBy: actorEmail || actorUid,
          reason: 'Criterion approved',
        });
        appendAudit(db, {
          actorUid,
          actorEmail,
          action: 'APPROVE_CRITERION',
          entityType: 'criteria',
          entityId: crit.id,
          summary: `Approved criterion "${crit.parameterName}" (v${crit.version}) on ${method.methodId}.`,
        });
        writeDb(db);
        return crit;
      }
    }
    throw new SSTNotFoundError('Acceptance criterion not found.');
  },

  saveInstrument(
    inst: SSTInstrumentConfig,
    actorUid: string,
    actorEmail: string
  ): SSTInstrumentConfig {
    const db = readDb();
    const record: SSTInstrumentConfig = {
      ...inst,
      id: inst.id || makeId('inst'),
      label: inst.label || `${inst.instrumentId || 'LC'} — ${inst.columnName || 'Column'}`,
    };
    const existingIdx = db.savedInstruments.findIndex((i) => i.id === record.id);
    if (existingIdx !== -1) {
      db.savedInstruments[existingIdx] = record;
    } else {
      db.savedInstruments.unshift(record);
    }
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'SAVE_INSTRUMENT',
      entityType: 'settings',
      entityId: record.id!,
      summary: `Saved reusable HPLC instrument config "${record.label}".`,
    });
    writeDb(db);
    return record;
  },

  listAnalyses(userId: string, canViewAll: boolean): SSTAnalysisRecord[] {
    const db = readDb();
    if (canViewAll) return db.analyses;
    return db.analyses.filter((a) => a.userId === userId || a.analysisType === 'simulation');
  },

  getAnalysisById(id: string): SSTAnalysisRecord | null {
    return readDb().analyses.find((a) => a.id === id) || null;
  },

  createAnalysis(
    userId: string,
    actorEmail: string,
    payload: Partial<SSTAnalysisRecord>
  ): SSTAnalysisRecord {
    const db = readDb();
    const now = new Date().toISOString();
    const analysisType = payload.analysisType || 'actual';
    if (analysisType === 'simulation' && !db.settings.allowEducationalSimulations) {
      throw new SSTForbiddenError('Educational simulations are disabled by administrator settings.');
    }
    const id = makeId('sst');
    const codePrefix = analysisType === 'simulation' ? 'SIM' : analysisType === 'uploaded' ? 'UPL' : 'SST';
    const seqNum = String(db.analyses.length + 1).padStart(4, '0');
    const analysisCode = `${codePrefix}-${new Date().getFullYear()}-${seqNum}`;

    const standardPrep = calculateStandardPrep({
      referenceStandardName: payload.standardPrep?.referenceStandardName || '',
      batchOrLot: payload.standardPrep?.batchOrLot || '',
      purityPercent: payload.standardPrep?.purityPercent ?? null,
      weightMg: payload.standardPrep?.weightMg ?? null,
      finalVolumeMl: payload.standardPrep?.finalVolumeMl ?? null,
      dilutionFactor: payload.standardPrep?.dilutionFactor ?? null,
      solventOrDiluent: payload.standardPrep?.solventOrDiluent || '',
      preparationDate: payload.standardPrep?.preparationDate || now.slice(0, 10),
      expiryOrValidity: payload.standardPrep?.expiryOrValidity || '',
    });

    const injections = Array.isArray(payload.injections) ? payload.injections : [];
    const criteriaSnapshot = Array.isArray(payload.criteriaSnapshot) ? payload.criteriaSnapshot : [];
    const resolutionConvention = payload.resolutionConvention || 'baseline';
    const platesConvention = payload.platesConvention || 'half-height';

    const calculations = calculateAllSSTParameters({
      injections,
      instrumentConfig: payload.instrumentConfig as SSTInstrumentConfig,
      analysisType,
      resolutionConvention,
      platesConvention,
    });

    const record: SSTAnalysisRecord = {
      id,
      userId,
      analysisCode,
      title: String(payload.title || 'Untitled SST Analysis').trim(),
      productName: String(payload.productName || '').trim(),
      analyteName: String(payload.analyteName || '').trim(),
      methodId: String(payload.methodId || 'CUSTOM').trim(),
      methodVersion: String(payload.methodVersion || '1.0').trim(),
      methodTitle: String(payload.methodTitle || 'Custom Method').trim(),
      analysisDate: payload.analysisDate || now.slice(0, 10),
      analyst: String(payload.analyst || actorEmail || '').trim(),
      instrumentId: String(payload.instrumentId || payload.instrumentConfig?.instrumentId || '').trim(),
      laboratoryName: String(payload.laboratoryName || '').trim(),
      analysisType,
      isLocked: false,
      instrumentConfig: payload.instrumentConfig as SSTInstrumentConfig,
      standardPrep,
      requiredReplicateCount:
        typeof payload.requiredReplicateCount === 'number' ? payload.requiredReplicateCount : null,
      resolutionConvention,
      platesConvention,
      injections,
      provenance: Array.isArray(payload.provenance) ? payload.provenance : [],
      criteriaSnapshot,
      calculations,
      evaluation: null,
      reviewStatus: 'Not Submitted',
      reviews: [],
      deviationsAndObservations: String(payload.deviationsAndObservations || ''),
      references: Array.isArray(payload.references) ? payload.references : [],
      createdAt: now,
      updatedAt: now,
    };

    db.analyses.unshift(record);
    appendAudit(db, {
      actorUid: userId,
      actorEmail,
      action: 'CREATE_ANALYSIS',
      entityType: 'analysis',
      entityId: record.id,
      summary: `Created ${analysisType} SST analysis ${record.analysisCode}: ${record.title}.`,
    });
    writeDb(db);
    return record;
  },

  updateAnalysis(
    id: string,
    patch: Partial<SSTAnalysisRecord>,
    actorUid: string,
    actorEmail: string,
    isAdminOverride: boolean
  ): SSTAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === id);
    if (idx === -1) throw new SSTNotFoundError('SST analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== actorUid && !isAdminOverride) {
      throw new SSTForbiddenError('You do not have permission to edit this SST analysis.');
    }
    if (existing.isLocked) {
      throw new SSTConflictError(
        'This SST analysis is locked after submission/review and cannot be overwritten. Duplicate it to start a new revision.'
      );
    }

    const nextStd = patch.standardPrep
      ? calculateStandardPrep({
          referenceStandardName: patch.standardPrep.referenceStandardName ?? existing.standardPrep.referenceStandardName,
          batchOrLot: patch.standardPrep.batchOrLot ?? existing.standardPrep.batchOrLot,
          purityPercent: patch.standardPrep.purityPercent !== undefined ? patch.standardPrep.purityPercent : existing.standardPrep.purityPercent,
          weightMg: patch.standardPrep.weightMg !== undefined ? patch.standardPrep.weightMg : existing.standardPrep.weightMg,
          finalVolumeMl: patch.standardPrep.finalVolumeMl !== undefined ? patch.standardPrep.finalVolumeMl : existing.standardPrep.finalVolumeMl,
          dilutionFactor: patch.standardPrep.dilutionFactor !== undefined ? patch.standardPrep.dilutionFactor : existing.standardPrep.dilutionFactor,
          solventOrDiluent: patch.standardPrep.solventOrDiluent ?? existing.standardPrep.solventOrDiluent,
          preparationDate: patch.standardPrep.preparationDate ?? existing.standardPrep.preparationDate,
          expiryOrValidity: patch.standardPrep.expiryOrValidity ?? existing.standardPrep.expiryOrValidity,
        })
      : existing.standardPrep;

    const nextInjections = Array.isArray(patch.injections) ? patch.injections : existing.injections;
    const nextInstrument = patch.instrumentConfig || existing.instrumentConfig;
    const nextResConv = patch.resolutionConvention || existing.resolutionConvention;
    const nextPlatesConv = patch.platesConvention || existing.platesConvention;

    const calculations = calculateAllSSTParameters({
      injections: nextInjections,
      instrumentConfig: nextInstrument,
      analysisType: existing.analysisType,
      resolutionConvention: nextResConv,
      platesConvention: nextPlatesConv,
    });

    const updated: SSTAnalysisRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      userId: existing.userId,
      analysisCode: existing.analysisCode,
      analysisType: existing.analysisType, // provenance type cannot be silently switched
      isLocked: existing.isLocked,
      standardPrep: nextStd,
      injections: nextInjections,
      instrumentConfig: nextInstrument,
      resolutionConvention: nextResConv,
      platesConvention: nextPlatesConv,
      calculations,
      updatedAt: new Date().toISOString(),
    };
    db.analyses[idx] = updated;
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'UPDATE_ANALYSIS',
      entityType: 'analysis',
      entityId: updated.id,
      summary: `Updated SST analysis ${updated.analysisCode} (${updated.injections.length} injections).`,
    });
    writeDb(db);
    return updated;
  },

  evaluateAnalysis(
    id: string,
    actorUid: string,
    actorEmail: string,
    isAdminOverride: boolean
  ): SSTAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === id);
    if (idx === -1) throw new SSTNotFoundError('SST analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== actorUid && !isAdminOverride) {
      throw new SSTForbiddenError('You do not have permission to evaluate this analysis.');
    }
    const calculations = calculateAllSSTParameters({
      injections: existing.injections,
      instrumentConfig: existing.instrumentConfig,
      analysisType: existing.analysisType,
      resolutionConvention: existing.resolutionConvention,
      platesConvention: existing.platesConvention,
    });
    const evaluation = evaluateSSTAgainstCriteria({
      calculations,
      criteria: existing.criteriaSnapshot,
      injections: existing.injections,
      standardPrep: existing.standardPrep,
      requiredReplicateCount: existing.requiredReplicateCount,
      analysisType: existing.analysisType,
      methodId: existing.methodId,
      methodVersion: existing.methodVersion,
      reviewStatus: existing.reviewStatus,
      requireApprovedCriteriaForControlled: db.settings.requireApprovedCriteriaForControlledAnalysis,
    });
    existing.calculations = calculations;
    existing.evaluation = evaluation;
    existing.updatedAt = new Date().toISOString();
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'EVALUATE_ANALYSIS',
      entityType: 'analysis',
      entityId: existing.id,
      summary: `Evaluated ${existing.analysisCode}: Technical status = ${evaluation.overallTechnicalStatus} (Review status = ${existing.reviewStatus}).`,
    });
    writeDb(db);
    return existing;
  },

  submitForReview(
    id: string,
    actorUid: string,
    actorEmail: string,
    isAdminOverride: boolean
  ): SSTAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === id);
    if (idx === -1) throw new SSTNotFoundError('SST analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== actorUid && !isAdminOverride) {
      throw new SSTForbiddenError('Only the owner or administrator may submit this analysis for review.');
    }
    if (!existing.evaluation) {
      throw new Error('Run SST evaluation before submitting for human review.');
    }
    existing.reviewStatus = 'Pending Review';
    existing.evaluation.reviewStatus = 'Pending Review';
    existing.isLocked = true; // Lock dataset upon submission for review
    existing.updatedAt = new Date().toISOString();
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'SUBMIT_REVIEW',
      entityType: 'review',
      entityId: existing.id,
      summary: `Submitted ${existing.analysisCode} for human reviewer evaluation (dataset locked).`,
    });
    writeDb(db);
    return existing;
  },

  recordReviewDecision(
    id: string,
    decision: SSTReviewStatus,
    comments: string,
    reviewerUid: string,
    reviewerEmail: string
  ): SSTAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === id);
    if (idx === -1) throw new SSTNotFoundError('SST analysis not found.');
    const existing = db.analyses[idx];
    const now = new Date().toISOString();
    const entry: SSTReviewEntry = {
      id: makeId('rev'),
      analysisId: existing.id,
      reviewerUid,
      reviewerEmail,
      decision,
      comments: String(comments || '').trim(),
      createdAt: now,
    };
    existing.reviews.push(entry);
    existing.reviewStatus = decision;
    if (existing.evaluation) {
      existing.evaluation.reviewStatus = decision;
    }
    // Re-open editability only if explicitly returned for correction
    existing.isLocked = decision !== 'Reviewed - Returned';
    existing.updatedAt = now;
    appendAudit(db, {
      actorUid: reviewerUid,
      actorEmail: reviewerEmail,
      action: 'REVIEW_DECISION',
      entityType: 'review',
      entityId: existing.id,
      summary: `Recorded human review decision "${decision}" on ${existing.analysisCode}.`,
      metadata: { decision, locked: existing.isLocked },
    });
    writeDb(db);
    return existing;
  },

  deleteAnalysis(
    id: string,
    actorUid: string,
    actorEmail: string,
    isAdminOverride: boolean
  ): boolean {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    const existing = db.analyses[idx];
    if (existing.userId !== actorUid && !isAdminOverride) {
      throw new SSTForbiddenError('You do not have permission to delete this analysis.');
    }
    if (existing.isLocked) {
      throw new SSTConflictError('Locked/reviewed SST analyses cannot be deleted to preserve the audit trail.');
    }
    db.analyses.splice(idx, 1);
    appendAudit(db, {
      actorUid,
      actorEmail,
      action: 'DELETE_ANALYSIS',
      entityType: 'analysis',
      entityId: existing.id,
      summary: `Deleted unlocked SST draft ${existing.analysisCode}.`,
    });
    writeDb(db);
    return true;
  },

  listAuditLogs(limit = 200): SSTAuditLogEntry[] {
    return readDb().auditLogs.slice(0, limit);
  },
};

function incrementMinorVersion(v: string): string {
  const parts = v.split('.').map((p) => Number(p));
  if (parts.length === 2 && parts.every((n) => Number.isFinite(n))) {
    return `${parts[0]}.${parts[1] + 1}`;
  }
  return `${v}.1`;
}

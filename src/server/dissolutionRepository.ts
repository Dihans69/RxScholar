import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  aggregateTimePointStats,
  analyzeReleaseKinetics,
  calculateCumulativeDrugRelease,
  calculateDissolutionEfficiency,
  calculateIvrtIvptFlux,
  calculateSimilarityF2,
  evaluateDissolutionAcceptance,
} from '../lib/dissolutionEngine';
import {
  DEFAULT_DISSOLUTION_SETTINGS,
  SEED_DISSOLUTION_METHODS,
} from '../data/dissolutionSeedData';
import type {
  DissolutionAcceptanceCriterion,
  DissolutionAuditLogEntry,
  DissolutionBootstrapPayload,
  DissolutionDashboardStats,
  DissolutionEvaluationRecord,
  DissolutionExperimentRecord,
  DissolutionKineticRecord,
  DissolutionMethodRecord,
  DissolutionReviewStatus,
  DissolutionSettings,
  DissolutionVesselMeasurement,
  IVRTIVPTStudyRecord,
} from '../types/dissolution';

export class DissolutionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export class DissolutionForbiddenError extends DissolutionError {
  constructor(message = 'You do not have permission to access or modify this dissolution record.') {
    super(message, 403);
  }
}

export class DissolutionNotFoundError extends DissolutionError {
  constructor(message = 'Dissolution record not found.') {
    super(message, 404);
  }
}

export class DissolutionValidationError extends DissolutionError {
  constructor(message: string) {
    super(message, 400);
  }
}

interface DissolutionDbState {
  experiments: DissolutionExperimentRecord[];
  methods: DissolutionMethodRecord[];
  criteria: DissolutionAcceptanceCriterion[];
  evaluations: DissolutionEvaluationRecord[];
  kinetics: DissolutionKineticRecord[];
  ivrtStudies: IVRTIVPTStudyRecord[];
  ivptStudies: IVRTIVPTStudyRecord[];
  auditLogs: DissolutionAuditLogEntry[];
  settings: DissolutionSettings;
  aiUsage: Record<string, { date: string; count: number }>;
  counters: { exp: number; eval: number; ivrt: number; ivpt: number };
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'dissolution-db.json');
const FILES_DIR = path.join(DATA_DIR, 'dissolution-files');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILES_DIR)) fs.mkdirSync(FILES_DIR, { recursive: true });
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function sanitizeFilename(name: string): string {
  return (path.basename(name || 'data.csv').replace(/[^a-zA-Z0-9._-]/g, '_') || 'data.csv').slice(0, 80);
}

function sha256(buf: Buffer | string): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function writeImmutableRaw(filename: string, content: string): { storagePath: string; sha256Hash: string } {
  ensureDirs();
  const hash = sha256(content);
  const safe = `${Date.now()}_${hash.slice(0, 10)}_${sanitizeFilename(filename)}`;
  const abs = path.join(FILES_DIR, safe);
  fs.writeFileSync(abs, content, 'utf8');
  return { storagePath: path.relative(DATA_DIR, abs), sha256Hash: hash };
}

function defaultState(): DissolutionDbState {
  return {
    experiments: [],
    methods: [...SEED_DISSOLUTION_METHODS],
    criteria: [],
    evaluations: [],
    kinetics: [],
    ivrtStudies: [],
    ivptStudies: [],
    auditLogs: [],
    settings: { ...DEFAULT_DISSOLUTION_SETTINGS },
    aiUsage: {},
    counters: { exp: 1, eval: 1, ivrt: 1, ivpt: 1 },
  };
}

let cached: DissolutionDbState | null = null;

function loadState(): DissolutionDbState {
  if (cached) return cached;
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    cached = defaultState();
    saveState(cached);
    return cached;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<DissolutionDbState>;
    const def = defaultState();
    cached = {
      ...def,
      ...raw,
      settings: { ...def.settings, ...(raw.settings || {}) },
      counters: { ...def.counters, ...(raw.counters || {}) },
    };
    return cached;
  } catch {
    cached = defaultState();
    saveState(cached);
    return cached;
  }
}

function saveState(state: DissolutionDbState): void {
  ensureDirs();
  const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
  cached = state;
}

function appendAudit(state: DissolutionDbState, entry: Omit<DissolutionAuditLogEntry, 'id' | 'timestamp'>): void {
  state.auditLogs.unshift({ id: makeId('disaud'), timestamp: nowIso(), ...entry });
  if (state.auditLogs.length > 500) state.auditLogs.length = 500;
}

function assertOwnerOrAdmin(ownerId: string, actorUid: string, isAdmin: boolean): void {
  if (ownerId !== actorUid && !isAdmin) throw new DissolutionForbiddenError();
}

function recalcExperiment(exp: DissolutionExperimentRecord): DissolutionExperimentRecord {
  const calculatedPoints =
    exp.measurements.length > 0 && exp.labelClaimMg > 0
      ? calculateCumulativeDrugRelease({
          measurements: exp.measurements,
          labelClaimMg: exp.labelClaimMg,
          protocol: exp.samplingProtocol,
        })
      : [];
  const timePointStats = aggregateTimePointStats(calculatedPoints);
  const dissolutionEfficiency =
    timePointStats.length >= 2 ? calculateDissolutionEfficiency(timePointStats, 0) : null;
  return { ...exp, calculatedPoints, timePointStats, dissolutionEfficiency };
}

function computeStats(params: {
  experiments: DissolutionExperimentRecord[];
  methods: DissolutionMethodRecord[];
  criteria: DissolutionAcceptanceCriterion[];
  evaluations: DissolutionEvaluationRecord[];
  kinetics: DissolutionKineticRecord[];
  ivrtStudies: IVRTIVPTStudyRecord[];
  ivptStudies: IVRTIVPTStudyRecord[];
}): DissolutionDashboardStats {
  return {
    experimentsCount: params.experiments.length,
    methodsCount: params.methods.filter((m) => m.approvalStatus !== 'Archived').length,
    criteriaCount: params.criteria.length,
    evaluationsCount: params.evaluations.length,
    kineticAnalysesCount: params.kinetics.length,
    ivrtStudiesCount: params.ivrtStudies.length,
    ivptStudiesCount: params.ivptStudies.length,
    simulationCount:
      params.experiments.filter((e) => e.isSimulation).length +
      params.kinetics.filter((k) => k.isSimulation).length +
      params.ivrtStudies.filter((s) => s.isSimulation).length +
      params.ivptStudies.filter((s) => s.isSimulation).length,
  };
}

export const DissolutionRepository = {
  getSettings(): DissolutionSettings {
    return loadState().settings;
  },

  updateSettings(patch: Partial<DissolutionSettings>, actorUid: string, actorEmail: string): DissolutionSettings {
    const state = loadState();
    state.settings = {
      ...state.settings,
      ...patch,
      maxFileSizeMb: Math.max(1, Math.min(50, Number(patch.maxFileSizeMb ?? state.settings.maxFileSizeMb))),
      aiDailyLimitFree: Math.max(0, Math.min(500, Number(patch.aiDailyLimitFree ?? state.settings.aiDailyLimitFree))),
      aiDailyLimitPro: Math.max(0, Math.min(2000, Number(patch.aiDailyLimitPro ?? state.settings.aiDailyLimitPro))),
      updatedAt: nowIso(),
    };
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: 'UPDATE_DISSOLUTION_SETTINGS',
      entityType: 'settings',
      entityId: 'dissolution',
      summary: 'Updated Phase 5 Dissolution module settings.',
    });
    saveState(state);
    return state.settings;
  },

  getBootstrap(params: {
    userId?: string;
    isAuthenticated: boolean;
    canViewAll: boolean;
    canViewAuditLogs: boolean;
  }): DissolutionBootstrapPayload {
    const state = loadState();
    const filterOwned = <T extends { userId: string }>(arr: T[]) =>
      !params.isAuthenticated ? [] : params.canViewAll ? arr : arr.filter((x) => x.userId === params.userId);

    const methods = state.methods.filter((m) =>
      state.settings.allowEducationalExamples ? true : !m.isEducationalExample
    );
    const experiments = filterOwned(state.experiments).filter((e) => !e.isArchived);
    const evaluations = filterOwned(state.evaluations);
    const kinetics = filterOwned(state.kinetics);
    const ivrtStudies = filterOwned(state.ivrtStudies);
    const ivptStudies = filterOwned(state.ivptStudies);

    return {
      experiments,
      methods,
      criteria: state.criteria,
      evaluations,
      kinetics,
      ivrtStudies,
      ivptStudies,
      auditLogs: params.canViewAuditLogs ? state.auditLogs.slice(0, 150) : [],
      settings: state.settings,
      stats: computeStats({
        experiments,
        methods,
        criteria: state.criteria,
        evaluations,
        kinetics,
        ivrtStudies,
        ivptStudies,
      }),
    };
  },

  // --- Methods ---
  saveMethod(input: Partial<DissolutionMethodRecord>, actorUid: string, actorEmail: string): DissolutionMethodRecord {
    const state = loadState();
    if (!input.name?.trim() || !input.methodCode?.trim()) {
      throw new DissolutionValidationError('Method code and name are required.');
    }
    const now = nowIso();
    const rec: DissolutionMethodRecord = {
      id: makeId('dismth'),
      methodCode: input.methodCode.trim(),
      name: input.name.trim(),
      version: input.version?.trim() || '1.0',
      dosageForm: input.dosageForm || 'Immediate-release tablets',
      apparatusId: input.apparatusId || 'USP-2',
      rpmOrFlowValue: input.rpmOrFlowValue ?? null,
      rpmOrFlowUnit: input.rpmOrFlowUnit || 'rpm',
      temperatureC: input.temperatureC ?? 37,
      mediumSummary: input.mediumSummary || '',
      mediumVolumeMl: Number(input.mediumVolumeMl) || 900,
      samplingProtocol: input.samplingProtocol || 'constant-volume-full-replacement',
      analyticalMethod: input.analyticalMethod || 'UV-Visible',
      filtrationInfo: input.filtrationInfo || '',
      referenceSource: input.referenceSource || '',
      notes: input.notes || '',
      isEducationalExample: false,
      approvalStatus: 'Draft',
      createdBy: actorUid,
      createdAt: now,
      updatedAt: now,
    };
    state.methods.unshift(rec);
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: 'CREATE_DISSOLUTION_METHOD',
      entityType: 'method',
      entityId: rec.id,
      summary: `Created draft dissolution method ${rec.methodCode} v${rec.version}.`,
    });
    saveState(state);
    return rec;
  },

  approveMethod(id: string, status: 'Approved' | 'Archived' | 'Draft', actorUid: string, actorEmail: string): DissolutionMethodRecord {
    const state = loadState();
    const rec = state.methods.find((m) => m.id === id);
    if (!rec) throw new DissolutionNotFoundError('Method not found.');
    rec.approvalStatus = status;
    if (status === 'Approved') {
      rec.approvedBy = actorEmail;
      rec.approvedAt = nowIso();
    }
    rec.updatedAt = nowIso();
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: `DISSOLUTION_METHOD_${status.toUpperCase()}`,
      entityType: 'method',
      entityId: rec.id,
      summary: `Set method ${rec.methodCode} status to ${status}.`,
    });
    saveState(state);
    return rec;
  },

  // --- Experiments ---
  createExperiment(params: {
    userId: string;
    actorEmail: string;
    input: Partial<DissolutionExperimentRecord>;
    rawTextContent?: string;
    originalFilename?: string;
  }): DissolutionExperimentRecord {
    const state = loadState();
    const inp = params.input;
    if (!inp.experimentName?.trim()) throw new DissolutionValidationError('Experiment name is required.');
    const labelClaimMg = Number(inp.labelClaimMg);
    if (!Number.isFinite(labelClaimMg) || labelClaimMg <= 0) {
      throw new DissolutionValidationError('Label claim (mg) must be strictly positive.');
    }
    const now = nowIso();
    const code = `DIS-${String(state.counters.exp++).padStart(4, '0')}`;
    const rawUploads = [];
    if (params.rawTextContent) {
      const stored = writeImmutableRaw(params.originalFilename || `${code}.csv`, params.rawTextContent);
      rawUploads.push({
        id: makeId('disraw'),
        originalFilename: sanitizeFilename(params.originalFilename || `${code}.csv`),
        format: (inp.isSimulation ? 'simulation' : 'csv') as any,
        sha256Hash: stored.sha256Hash,
        storagePath: stored.storagePath,
        rowCount: inp.measurements?.length || 0,
        uploadedAt: now,
      });
    }

    const base: DissolutionExperimentRecord = {
      id: makeId('disexp'),
      userId: params.userId,
      code,
      experimentName: inp.experimentName.trim().slice(0, 160),
      experimentId: inp.experimentId?.trim() || code,
      productName: inp.productName?.trim() || '',
      productCode: inp.productCode?.trim() || '',
      dosageForm: inp.dosageForm || 'Immediate-release tablets',
      strengthLabel: inp.strengthLabel?.trim() || `${labelClaimMg} mg`,
      labelClaimMg,
      batchNumber: inp.batchNumber?.trim() || '',
      manufacturingDate: inp.manufacturingDate || '',
      expiryDate: inp.expiryDate || '',
      experimentDate: inp.experimentDate || now.slice(0, 10),
      analyst: inp.analyst?.trim() || params.actorEmail,
      reviewer: inp.reviewer?.trim() || '',
      purpose: inp.purpose || '',
      referenceMethod: inp.referenceMethod || '',
      methodDocId: inp.methodDocId,
      apparatus: {
        type: inp.apparatus?.type || 'USP-2',
        manufacturer: inp.apparatus?.manufacturer || '',
        model: inp.apparatus?.model || '',
        instrumentId: inp.apparatus?.instrumentId || '',
        numberOfUnits: Math.max(1, Number(inp.apparatus?.numberOfUnits) || 6),
        speedOrFlow: inp.apparatus?.speedOrFlow ?? 50,
        speedOrFlowUnit: inp.apparatus?.speedOrFlowUnit || 'rpm',
        temperatureC: inp.apparatus?.temperatureC ?? 37,
        samplingPosition: inp.apparatus?.samplingPosition || 'Midway between surface & top of paddle/basket',
        sinkConditionStatus: inp.apparatus?.sinkConditionStatus || 'Unknown',
      },
      media: Array.isArray(inp.media) ? inp.media : [],
      samplingProtocol: inp.samplingProtocol || 'constant-volume-full-replacement',
      samplingSchedule: Array.isArray(inp.samplingSchedule) ? inp.samplingSchedule : [],
      measurements: Array.isArray(inp.measurements) ? inp.measurements : [],
      rawUploads,
      calculatedPoints: [],
      timePointStats: [],
      dissolutionEfficiency: null,
      analyticalSource: inp.analyticalSource || 'UV-Visible',
      calibrationRef: inp.calibrationRef || '',
      isSimulation: Boolean(inp.isSimulation),
      isArchived: false,
      reviewStatus: 'Pending Review',
      createdAt: now,
      updatedAt: now,
    };

    const calculated = recalcExperiment(base);
    state.experiments.unshift(calculated);
    appendAudit(state, {
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: calculated.isSimulation ? 'CREATE_DISSOLUTION_SIM' : 'CREATE_DISSOLUTION_EXPERIMENT',
      entityType: 'experiment',
      entityId: calculated.id,
      summary: `Created ${code} ("${calculated.experimentName}", ${calculated.measurements.length} measurements).`,
    });
    saveState(state);
    return calculated;
  },

  updateExperiment(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdmin: boolean;
    patch: Partial<DissolutionExperimentRecord>;
    rawTextContent?: string;
    originalFilename?: string;
  }): DissolutionExperimentRecord {
    const state = loadState();
    const idx = state.experiments.findIndex((e) => e.id === params.id);
    if (idx === -1) throw new DissolutionNotFoundError('Dissolution experiment not found.');
    const existing = state.experiments[idx];
    assertOwnerOrAdmin(existing.userId, params.actorUid, params.isAdmin);

    const rawUploads = [...existing.rawUploads];
    if (params.rawTextContent) {
      const stored = writeImmutableRaw(params.originalFilename || `${existing.code}_import.csv`, params.rawTextContent);
      rawUploads.push({
        id: makeId('disraw'),
        originalFilename: sanitizeFilename(params.originalFilename || `${existing.code}_import.csv`),
        format: 'csv',
        sha256Hash: stored.sha256Hash,
        storagePath: stored.storagePath,
        rowCount: (params.patch.measurements || existing.measurements).length,
        uploadedAt: nowIso(),
      });
    }

    const updated = recalcExperiment({
      ...existing,
      ...params.patch,
      id: existing.id,
      userId: existing.userId,
      code: existing.code,
      rawUploads,
      updatedAt: nowIso(),
    });
    state.experiments[idx] = updated;
    appendAudit(state, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'UPDATE_DISSOLUTION_EXPERIMENT',
      entityType: 'experiment',
      entityId: updated.id,
      summary: `Updated ${updated.code} (${updated.measurements.length} measurements, recalculated release profile).`,
    });
    saveState(state);
    return updated;
  },

  deleteExperiment(id: string, actorUid: string, actorEmail: string, isAdmin: boolean): void {
    const state = loadState();
    const rec = state.experiments.find((e) => e.id === id);
    if (!rec) throw new DissolutionNotFoundError('Experiment not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdmin);
    rec.isArchived = true;
    rec.updatedAt = nowIso();
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: 'ARCHIVE_DISSOLUTION_EXPERIMENT',
      entityType: 'experiment',
      entityId: rec.id,
      summary: `Archived dissolution experiment ${rec.code}.`,
    });
    saveState(state);
  },

  // --- Criteria & Staged Evaluation ---
  createCriterion(input: Partial<DissolutionAcceptanceCriterion>, actorUid: string, actorEmail: string): DissolutionAcceptanceCriterion {
    const state = loadState();
    if (!input.productName?.trim() || !Number.isFinite(Number(input.qValuePercent)) || !Number.isFinite(Number(input.samplingTimeMin))) {
      throw new DissolutionValidationError('Product name, Q value (%), and sampling time (min) are required.');
    }
    const rec: DissolutionAcceptanceCriterion = {
      id: makeId('discrit'),
      methodDocId: input.methodDocId || '',
      methodVersion: input.methodVersion || '1.0',
      productName: input.productName.trim(),
      qValuePercent: Number(input.qValuePercent),
      samplingTimeMin: Number(input.samplingTimeMin),
      stage1Units: Math.max(1, Number(input.stage1Units) || 6),
      stage2Units: Math.max(2, Number(input.stage2Units) || 12),
      stage3Units: Math.max(3, Number(input.stage3Units) || 24),
      stageRulesLabel: input.stageRulesLabel || 'Method-specific S1/S2/S3',
      enableStagedEvaluation: input.enableStagedEvaluation !== false,
      s1IndividualMinOffset: Number(input.s1IndividualMinOffset ?? 5),
      s2AvgMinOffset: Number(input.s2AvgMinOffset ?? 0),
      s2IndividualFloorOffset: Number(input.s2IndividualFloorOffset ?? -15),
      s3AvgMinOffset: Number(input.s3AvgMinOffset ?? 0),
      s3MaxBelow15Count: Number(input.s3MaxBelow15Count ?? 2),
      s3IndividualFloorOffset: Number(input.s3IndividualFloorOffset ?? -25),
      referenceSource: input.referenceSource || '',
      pharmacopoeiaRef: input.pharmacopoeiaRef || '',
      effectiveDate: input.effectiveDate || new Date().toISOString().slice(0, 10),
      approvalStatus: 'Draft',
    };
    state.criteria.unshift(rec);
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: 'CREATE_DISSOLUTION_CRITERION',
      entityType: 'criterion',
      entityId: rec.id,
      summary: `Created draft Q=${rec.qValuePercent}% criterion for "${rec.productName}".`,
    });
    saveState(state);
    return rec;
  },

  approveCriterion(id: string, actorUid: string, actorEmail: string): DissolutionAcceptanceCriterion {
    const state = loadState();
    const rec = state.criteria.find((c) => c.id === id);
    if (!rec) throw new DissolutionNotFoundError('Criterion not found.');
    rec.approvalStatus = 'Approved';
    rec.approvedBy = actorEmail;
    rec.approvedAt = nowIso();
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: 'APPROVE_DISSOLUTION_CRITERION',
      entityType: 'criterion',
      entityId: rec.id,
      summary: `Approved dissolution criterion "${rec.productName}" (Q=${rec.qValuePercent}%).`,
    });
    saveState(state);
    return rec;
  },

  evaluateExperiment(params: {
    experimentId: string;
    criterionId: string;
    actorUid: string;
    actorEmail: string;
    isAdmin: boolean;
  }): DissolutionEvaluationRecord {
    const state = loadState();
    const exp = state.experiments.find((e) => e.id === params.experimentId);
    if (!exp) throw new DissolutionNotFoundError('Experiment not found.');
    assertOwnerOrAdmin(exp.userId, params.actorUid, params.isAdmin);
    const crit = state.criteria.find((c) => c.id === params.criterionId);
    if (!crit) throw new DissolutionNotFoundError('Acceptance criterion not found.');

    const evalRes = evaluateDissolutionAcceptance({ experiment: exp, criterion: crit, requireApproved: true });
    const rec: DissolutionEvaluationRecord = {
      id: makeId('diseval'),
      userId: params.actorUid,
      experimentId: exp.id,
      experimentCode: exp.code,
      criterionId: crit.id,
      criterionSnapshot: { ...crit },
      stageEvaluated: evalRes.stageEvaluated,
      unitValuesPct: evalRes.unitValuesPct,
      meanPct: evalRes.meanPct,
      overallStatus: evalRes.overallStatus,
      findings: evalRes.findings,
      reviewStatus: 'Pending Review',
      disclaimer:
        'Mathematical dissolution evaluation only — NEVER constitutes automatic batch release authorization.',
      createdAt: nowIso(),
    };
    state.evaluations.unshift(rec);
    appendAudit(state, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'EVALUATE_DISSOLUTION_CRITERION',
      entityType: 'evaluation',
      entityId: rec.id,
      summary: `Evaluated ${exp.code} against Q=${crit.qValuePercent}% → ${rec.overallStatus}.`,
    });
    saveState(state);
    return rec;
  },

  reviewEvaluation(id: string, decision: DissolutionReviewStatus, notes: string, actorUid: string, actorEmail: string): DissolutionEvaluationRecord {
    const state = loadState();
    const rec = state.evaluations.find((e) => e.id === id);
    if (!rec) throw new DissolutionNotFoundError('Evaluation not found.');
    rec.reviewStatus = decision;
    rec.reviewedBy = actorEmail;
    rec.reviewedAt = nowIso();
    rec.reviewNotes = notes || '';
    appendAudit(state, {
      actorUid,
      actorEmail,
      action: 'REVIEW_DISSOLUTION_EVALUATION',
      entityType: 'evaluation',
      entityId: rec.id,
      summary: `Reviewed evaluation for ${rec.experimentCode}: ${decision}.`,
    });
    saveState(state);
    return rec;
  },

  // --- Kinetics ---
  saveKineticAnalysis(params: {
    experimentId: string;
    geometry: DissolutionKineticRecord['geometry'];
    kpMaxFraction: number;
    actorUid: string;
    actorEmail: string;
    isAdmin: boolean;
  }): DissolutionKineticRecord {
    const state = loadState();
    const exp = state.experiments.find((e) => e.id === params.experimentId);
    if (!exp) throw new DissolutionNotFoundError('Experiment not found.');
    assertOwnerOrAdmin(exp.userId, params.actorUid, params.isAdmin);
    const pts = exp.timePointStats
      .filter((s) => s.meanPct !== null)
      .map((s) => ({ timeMin: s.timeMin, percentReleased: s.meanPct! }));
    const models = analyzeReleaseKinetics({
      timePoints: pts,
      geometry: params.geometry,
      kpMaxFraction: params.kpMaxFraction,
    });
    const rec: DissolutionKineticRecord = {
      id: makeId('diskin'),
      userId: params.actorUid,
      experimentId: exp.id,
      experimentCode: exp.code,
      title: `${exp.code} Kinetics (${params.geometry})`,
      geometry: params.geometry,
      kpMaxFraction: params.kpMaxFraction,
      models,
      isSimulation: exp.isSimulation,
      createdAt: nowIso(),
    };
    state.kinetics.unshift(rec);
    appendAudit(state, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'RUN_DISSOLUTION_KINETICS',
      entityType: 'kinetics',
      entityId: rec.id,
      summary: `Saved 5-model kinetic analysis for ${exp.code}.`,
    });
    saveState(state);
    return rec;
  },

  // --- f2 Comparison ---
  computeF2FromExperiments(params: {
    refExpId: string;
    testExpId: string;
    actorUid: string;
    isAdmin: boolean;
  }) {
    const state = loadState();
    const refExp = state.experiments.find((e) => e.id === params.refExpId);
    const testExp = state.experiments.find((e) => e.id === params.testExpId);
    if (!refExp || !testExp) throw new DissolutionNotFoundError('Select valid reference and test experiments.');
    assertOwnerOrAdmin(refExp.userId, params.actorUid, params.isAdmin);
    assertOwnerOrAdmin(testExp.userId, params.actorUid, params.isAdmin);

    const mismatches: string[] = [];
    if (refExp.apparatus.type !== testExp.apparatus.type) mismatches.push('Different apparatus');
    if (refExp.apparatus.temperatureC !== testExp.apparatus.temperatureC) mismatches.push('Different temperature');
    if (refExp.apparatus.speedOrFlow !== testExp.apparatus.speedOrFlow) mismatches.push('Different speed/flow');
    if (refExp.samplingProtocol !== testExp.samplingProtocol) mismatches.push('Different sampling protocol');

    return calculateSimilarityF2({
      reference: refExp.timePointStats.filter((s) => s.meanPct !== null).map((s) => ({ timeMin: s.timeMin, meanPct: s.meanPct!, rsdPct: s.rsdPct })),
      test: testExp.timePointStats.filter((s) => s.meanPct !== null).map((s) => ({ timeMin: s.timeMin, meanPct: s.meanPct!, rsdPct: s.rsdPct })),
      refUnits: refExp.apparatus.numberOfUnits,
      testUnits: testExp.apparatus.numberOfUnits,
      rules: state.settings.defaultF2Rules,
      conditionMismatches: mismatches,
    });
  },

  // --- IVRT / IVPT ---
  saveIvrtIvptStudy(params: {
    userId: string;
    actorEmail: string;
    studyType: 'IVRT' | 'IVPT';
    title: string;
    formulationName: string;
    membraneType: string;
    receptorMedium: string;
    diffusionAreaCm2: number;
    receptorVolumeMl: number;
    temperatureC: number;
    samplingScheduleNotes: string;
    membraneIntegrityCheck: string;
    points: Array<{ timeHr: number; cumulativeAmountMcg: number }>;
    notes: string;
    isSimulation?: boolean;
  }): IVRTIVPTStudyRecord {
    const state = loadState();
    const calc = calculateIvrtIvptFlux({ points: params.points || [], diffusionAreaCm2: Number(params.diffusionAreaCm2) || 1 });
    const counter = params.studyType === 'IVRT' ? state.counters.ivrt++ : state.counters.ivpt++;
    const code = `${params.studyType}-${String(counter).padStart(4, '0')}`;
    const now = nowIso();
    const rec: IVRTIVPTStudyRecord = {
      id: makeId(params.studyType.toLowerCase()),
      userId: params.userId,
      studyType: params.studyType,
      code,
      title: String(params.title || code).trim(),
      formulationName: params.formulationName || '',
      membraneType: params.membraneType || '',
      receptorMedium: params.receptorMedium || '',
      diffusionAreaCm2: Number(params.diffusionAreaCm2) || 1,
      receptorVolumeMl: Number(params.receptorVolumeMl) || 10,
      temperatureC: Number(params.temperatureC) || 32,
      samplingScheduleNotes: params.samplingScheduleNotes || '',
      membraneIntegrityCheck: params.membraneIntegrityCheck || '',
      points: calc.normalizedPoints,
      fluxMcgCm2Hr: calc.fluxMcgCm2Hr,
      lagTimeHr: calc.lagTimeHr,
      rSquared: calc.rSquared,
      notes: params.notes || '',
      isSimulation: Boolean(params.isSimulation),
      createdAt: now,
      updatedAt: now,
    };
    if (params.studyType === 'IVRT') state.ivrtStudies.unshift(rec);
    else state.ivptStudies.unshift(rec);
    appendAudit(state, {
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: `SAVE_${params.studyType}_STUDY`,
      entityType: params.studyType,
      entityId: rec.id,
      summary: `Saved ${code} (flux=${rec.fluxMcgCm2Hr?.toFixed(3) ?? '—'} mcg/cm²/h).`,
    });
    saveState(state);
    return rec;
  },

  // --- AI Quota ---
  checkAndIncrementAIUsage(userId: string, isPro: boolean): { allowed: boolean; used: number; limit: number } {
    const state = loadState();
    const today = new Date().toISOString().slice(0, 10);
    const limit = isPro ? state.settings.aiDailyLimitPro : state.settings.aiDailyLimitFree;
    const current = state.aiUsage[userId];
    const usedBefore = current && current.date === today ? current.count : 0;
    if (usedBefore >= limit) return { allowed: false, used: usedBefore, limit };
    state.aiUsage[userId] = { date: today, count: usedBefore + 1 };
    saveState(state);
    return { allowed: true, used: usedBefore + 1, limit };
  },
};

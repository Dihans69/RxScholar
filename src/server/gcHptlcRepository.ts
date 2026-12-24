import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  DEFAULT_DETECTION_CONFIG,
  DEFAULT_PROCESSING_CONFIG,
  detectChromatogramPeaks,
  processChromatogramSignal,
} from '../lib/chromatogramEngine';
import {
  calculateCalibrationCurve,
  calculateRfFromDistances,
  calculateRfFromPlateCoords,
  evaluateGCSST,
  evaluateHPTLCSuitability,
  quantifyUnknownSample,
} from '../lib/gcHptlcEngine';
import {
  DEFAULT_PHASE4_SETTINGS,
  SEED_GC_METHODS,
  SEED_HPTLC_METHODS,
} from '../data/gcHptlcSeedData';
import type {
  CalibrationPoint,
  CalibrationResult,
  GCChromatogramRecord,
  GCCalibrationRecord,
  GCInjectionRow,
  GCInjectionSequenceRecord,
  GCMethodRecord,
  GCSSTAnalysisRecord,
  GCSSTCriterion,
  HPTLCCalibrationRecord,
  HPTLCDensitogramRecord,
  HPTLCMethodRecord,
  HPTLCPlateRecord,
  HPTLCSpot,
  HPTLCSSTAnalysisRecord,
  HPTLCSSTCriterion,
  HPTLCTrack,
  Phase4AuditLogEntry,
  Phase4BootstrapPayload,
  Phase4DashboardStats,
  Phase4Settings,
  ReviewStatus,
} from '../types/gcHptlc';
import type {
  ChromatogramMetadata,
  ChromatogramValidationReport,
  PeakDetectionConfig,
  SignalPoint,
  SignalProcessingConfig,
} from '../types/chromatogram';

export class Phase4Error extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export class Phase4ForbiddenError extends Phase4Error {
  constructor(message = 'You do not have permission to access or modify this record.') {
    super(message, 403);
  }
}

export class Phase4NotFoundError extends Phase4Error {
  constructor(message = 'Record not found.') {
    super(message, 404);
  }
}

export class Phase4ValidationError extends Phase4Error {
  constructor(message: string) {
    super(message, 400);
  }
}

interface Phase4DbState {
  gcMethods: GCMethodRecord[];
  gcSequences: GCInjectionSequenceRecord[];
  gcChromatograms: GCChromatogramRecord[];
  gcCriteria: GCSSTCriterion[];
  gcSstAnalyses: GCSSTAnalysisRecord[];
  gcCalibrations: GCCalibrationRecord[];
  hptlcMethods: HPTLCMethodRecord[];
  hptlcPlates: HPTLCPlateRecord[];
  hptlcDensitograms: HPTLCDensitogramRecord[];
  hptlcCriteria: HPTLCSSTCriterion[];
  hptlcSstAnalyses: HPTLCSSTAnalysisRecord[];
  hptlcCalibrations: HPTLCCalibrationRecord[];
  auditLogs: Phase4AuditLogEntry[];
  settings: Phase4Settings;
  aiUsage: Record<string, { date: string; count: number }>;
  counters: {
    gcChrom: number;
    gcSst: number;
    hptlcPlate: number;
    hptlcDens: number;
    hptlcSst: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'gc-hptlc-db.json');
const FILES_DIR = path.join(DATA_DIR, 'gc-hptlc-files');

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
  const base = path.basename(name || 'file.dat').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 80) || 'file.dat';
}

function sha256(buf: Buffer | string): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function writeImmutableFile(subdir: 'gc' | 'hptlc-plates' | 'hptlc-dens', filename: string, content: Buffer | string): { storagePath: string; sha256Hash: string } {
  ensureDirs();
  const targetDir = path.join(FILES_DIR, subdir);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const hash = sha256(content);
  const safeName = `${Date.now()}_${hash.slice(0, 10)}_${sanitizeFilename(filename)}`;
  const absPath = path.join(targetDir, safeName);
  fs.writeFileSync(absPath, content);
  return { storagePath: path.relative(DATA_DIR, absPath), sha256Hash: hash };
}

function readStoredFile(relPath: string): Buffer | null {
  try {
    const resolved = path.resolve(DATA_DIR, relPath);
    if (!resolved.startsWith(FILES_DIR)) return null;
    if (!fs.existsSync(resolved)) return null;
    return fs.readFileSync(resolved);
  } catch {
    return null;
  }
}

function defaultState(): Phase4DbState {
  return {
    gcMethods: [...SEED_GC_METHODS],
    gcSequences: [],
    gcChromatograms: [],
    gcCriteria: [],
    gcSstAnalyses: [],
    gcCalibrations: [],
    hptlcMethods: [...SEED_HPTLC_METHODS],
    hptlcPlates: [],
    hptlcDensitograms: [],
    hptlcCriteria: [],
    hptlcSstAnalyses: [],
    hptlcCalibrations: [],
    auditLogs: [],
    settings: { ...DEFAULT_PHASE4_SETTINGS },
    aiUsage: {},
    counters: {
      gcChrom: 1,
      gcSst: 1,
      hptlcPlate: 1,
      hptlcDens: 1,
      hptlcSst: 1,
    },
  };
}

let cachedState: Phase4DbState | null = null;

function loadState(): Phase4DbState {
  if (cachedState) return cachedState;
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    cachedState = defaultState();
    saveState(cachedState);
    return cachedState;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<Phase4DbState>;
    const def = defaultState();
    cachedState = {
      ...def,
      ...raw,
      settings: { ...def.settings, ...(raw.settings || {}) },
      counters: { ...def.counters, ...(raw.counters || {}) },
    };
    return cachedState;
  } catch {
    cachedState = defaultState();
    saveState(cachedState);
    return cachedState;
  }
}

function saveState(state: Phase4DbState): void {
  ensureDirs();
  const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
  cachedState = state;
}

function appendAudit(
  state: Phase4DbState,
  entry: Omit<Phase4AuditLogEntry, 'id' | 'timestamp'>
): void {
  state.auditLogs.unshift({
    id: makeId('p4aud'),
    timestamp: nowIso(),
    ...entry,
  });
  if (state.auditLogs.length > 500) {
    state.auditLogs.length = 500;
  }
}

function stripGcChromPoints(c: GCChromatogramRecord): GCChromatogramRecord {
  const { rawPoints, processedPoints, baselinePoints, ...rest } = c;
  return rest;
}

function stripDensPoints(d: HPTLCDensitogramRecord): HPTLCDensitogramRecord {
  const { rawPoints, processedPoints, baselinePoints, ...rest } = d;
  return rest;
}

function stripPlateImage(p: HPTLCPlateRecord): HPTLCPlateRecord {
  const { imageDataUrl, ...rest } = p;
  return rest;
}

function assertOwnerOrAdmin(ownerId: string, actorUid: string, isAdminOverride: boolean): void {
  if (ownerId !== actorUid && !isAdminOverride) {
    throw new Phase4ForbiddenError();
  }
}

function validatePoints(rawPoints: unknown): SignalPoint[] {
  if (!Array.isArray(rawPoints) || rawPoints.length < 5) {
    throw new Phase4ValidationError('At least 5 numeric signal points are required.');
  }
  const clean: SignalPoint[] = [];
  for (const pt of rawPoints) {
    const t = Number((pt as any)?.t);
    const y = Number((pt as any)?.y);
    if (!Number.isFinite(t) || !Number.isFinite(y)) continue;
    clean.push({ t, y });
  }
  if (clean.length < 5) {
    throw new Phase4ValidationError('Signal contains fewer than 5 valid finite numeric points.');
  }
  clean.sort((a, b) => a.t - b.t);
  return clean;
}

function computeStats(params: {
  gcMethods: GCMethodRecord[];
  gcSequences: GCInjectionSequenceRecord[];
  gcChromatograms: GCChromatogramRecord[];
  gcSstAnalyses: GCSSTAnalysisRecord[];
  gcCalibrations: GCCalibrationRecord[];
  hptlcMethods: HPTLCMethodRecord[];
  hptlcPlates: HPTLCPlateRecord[];
  hptlcDensitograms: HPTLCDensitogramRecord[];
  hptlcSstAnalyses: HPTLCSSTAnalysisRecord[];
  hptlcCalibrations: HPTLCCalibrationRecord[];
}): Phase4DashboardStats {
  const simCount =
    params.gcChromatograms.filter((c) => c.isSimulation).length +
    params.gcSstAnalyses.filter((s) => s.analysisType === 'simulation').length +
    params.gcCalibrations.filter((c) => c.isSimulation).length +
    params.hptlcPlates.filter((p) => p.isSimulation).length +
    params.hptlcDensitograms.filter((d) => d.isSimulation).length +
    params.hptlcSstAnalyses.filter((s) => s.analysisType === 'simulation').length +
    params.hptlcCalibrations.filter((c) => c.isSimulation).length;

  return {
    gcMethodsCount: params.gcMethods.filter((m) => m.approvalStatus !== 'Archived').length,
    gcSequencesCount: params.gcSequences.length,
    gcChromatogramsCount: params.gcChromatograms.length,
    gcSstCount: params.gcSstAnalyses.length,
    gcCalibrationsCount: params.gcCalibrations.length,
    hptlcMethodsCount: params.hptlcMethods.filter((m) => m.approvalStatus !== 'Archived').length,
    hptlcPlatesCount: params.hptlcPlates.length,
    hptlcDensitogramsCount: params.hptlcDensitograms.length,
    hptlcSstCount: params.hptlcSstAnalyses.length,
    hptlcCalibrationsCount: params.hptlcCalibrations.length,
    simulationCount: simCount,
  };
}

function defaultValidationReport(points: SignalPoint[]): ChromatogramValidationReport {
  return {
    isValid: points.length >= 5,
    totalRows: points.length,
    validPoints: points.length,
    missingValues: 0,
    invalidNumbers: 0,
    duplicateTimes: 0,
    nonMonotonicCount: 0,
    abnormalGaps: 0,
    medianStep: points.length >= 2 ? points[1].t - points[0].t : null,
    minTime: points[0]?.t ?? null,
    maxTime: points[points.length - 1]?.t ?? null,
    minResponse: points.length > 0 ? Math.min(...points.map((p) => p.y)) : null,
    maxResponse: points.length > 0 ? Math.max(...points.map((p) => p.y)) : null,
    issues: [],
  };
}

function normalizeTrackList(tracks: any[]): HPTLCTrack[] {
  if (!Array.isArray(tracks)) return [];
  return tracks.map((t, idx) => ({
    id: String(t.id || makeId('trk')),
    trackNumber: Number.isFinite(Number(t.trackNumber)) ? Number(t.trackNumber) : idx + 1,
    label: String(t.label || `Track ${idx + 1}`).slice(0, 60),
    role: (['standard', 'sample', 'blank', 'qc', 'simulation'].includes(t.role)
      ? t.role
      : 'sample') as HPTLCTrack['role'],
    xPercent: Math.max(0, Math.min(100, Number(t.xPercent) || 50)),
    sampleName: String(t.sampleName || '').slice(0, 120),
    applicationVolumeUl:
      t.applicationVolumeUl !== null && t.applicationVolumeUl !== undefined && Number.isFinite(Number(t.applicationVolumeUl))
        ? Number(t.applicationVolumeUl)
        : null,
    notes: String(t.notes || '').slice(0, 300),
  }));
}

function recalcSpots(
  spots: any[],
  originLineYPercent: number | null,
  solventFrontYPercent: number | null,
  physicalDevelopmentDistanceCm: number | null
): HPTLCSpot[] {
  if (!Array.isArray(spots)) return [];
  return spots.map((s, idx) => {
    const yPercent = Math.max(0, Math.min(100, Number(s.yPercent) || 50));
    const hasManualDist =
      s.distanceFromOriginCm !== null &&
      s.distanceFromOriginCm !== undefined &&
      s.solventFrontDistanceCm !== null &&
      s.solventFrontDistanceCm !== undefined &&
      s.useManualDistance === true;

    const rfCalc = hasManualDist
      ? {
          distanceFromOriginCm: Number(s.distanceFromOriginCm),
          solventFrontDistanceCm: Number(s.solventFrontDistanceCm),
          ...calculateRfFromDistances({
            spotDistanceCm: Number(s.distanceFromOriginCm),
            solventFrontDistanceCm: Number(s.solventFrontDistanceCm),
          }),
        }
      : (() => {
          const r = calculateRfFromPlateCoords({
            spotYPercent: yPercent,
            originLineYPercent,
            solventFrontYPercent,
            physicalDevelopmentDistanceCm,
          });
          return {
            distanceFromOriginCm: r.distanceFromOriginCm,
            solventFrontDistanceCm: r.solventFrontDistanceCm,
            rfValue: r.rfValue,
            status: r.status,
            warning: r.warning,
          };
        })();

    const validSources = ['user-marked', 'auto-detected', 'ai-suggested', 'manually-confirmed'];
    return {
      id: String(s.id || makeId('spt')),
      trackId: String(s.trackId || ''),
      label: String(s.label || `Spot ${idx + 1}`).slice(0, 60),
      yPercent,
      radiusPercent: Math.max(0.5, Math.min(15, Number(s.radiusPercent) || 2.2)),
      compoundGuess: String(s.compoundGuess || '').slice(0, 120),
      source: (validSources.includes(s.source) ? s.source : 'user-marked') as HPTLCSpot['source'],
      colorHint: String(s.colorHint || '#10b981').slice(0, 32),
      distanceFromOriginCm: rfCalc.distanceFromOriginCm,
      solventFrontDistanceCm: rfCalc.solventFrontDistanceCm,
      rfValue: rfCalc.rfValue,
      rfStatus: rfCalc.status,
      rfWarning: rfCalc.warning,
      notes: String(s.notes || '').slice(0, 300),
    };
  });
}

function makeDefaultBaseMetadata(title: string, isSimulation: boolean): ChromatogramMetadata {
  return {
    sampleName: title,
    dataRole: isSimulation ? 'simulation' : 'sample',
    detectorType: 'FID',
    signalChannel: 'A',
    instrumentId: '',
    methodId: '',
    injectionId: '1',
    acquisitionDate: new Date().toISOString().slice(0, 10),
    dataSource: isSimulation ? 'Educational Simulation' : 'Uploaded Dataset',
    originalTimeUnit: 'min',
    responseUnit: 'pA',
    holdUpTimeMin: null,
    notes: '',
  };
}

export const GcHptlcRepository = {
  getSettings(): Phase4Settings {
    return loadState().settings;
  },

  updateSettings(patch: Partial<Phase4Settings>, actorUid: string, actorEmail: string): Phase4Settings {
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
      domain: 'settings',
      actorUid,
      actorEmail,
      action: 'UPDATE_PHASE4_SETTINGS',
      entityType: 'settings',
      entityId: 'phase4',
      summary: 'Updated Phase 4 GC & HPTLC configuration settings.',
    });
    saveState(state);
    return state.settings;
  },

  getBootstrap(params: {
    userId?: string;
    isAuthenticated: boolean;
    canViewAll: boolean;
    canViewAuditLogs: boolean;
  }): Phase4BootstrapPayload {
    const state = loadState();
    const uid = params.userId;
    const allowAll = params.isAuthenticated && params.canViewAll;

    const filterOwned = <T extends { userId: string }>(arr: T[]) =>
      !params.isAuthenticated ? [] : allowAll ? arr : arr.filter((x) => x.userId === uid);

    const gcMethods = state.gcMethods.filter((m) =>
      state.settings.allowEducationalExamples ? true : !m.isEducationalExample
    );
    const hptlcMethods = state.hptlcMethods.filter((m) =>
      state.settings.allowEducationalExamples ? true : !m.isEducationalExample
    );
    const gcSequences = filterOwned(state.gcSequences);
    const gcChromatograms = filterOwned(state.gcChromatograms).filter((c) => !c.isArchived).map(stripGcChromPoints);
    const gcSstAnalyses = filterOwned(state.gcSstAnalyses);
    const gcCalibrations = filterOwned(state.gcCalibrations);
    const hptlcPlates = filterOwned(state.hptlcPlates).filter((p) => !p.isArchived).map(stripPlateImage);
    const hptlcDensitograms = filterOwned(state.hptlcDensitograms).filter((d) => !d.isArchived).map(stripDensPoints);
    const hptlcSstAnalyses = filterOwned(state.hptlcSstAnalyses);
    const hptlcCalibrations = filterOwned(state.hptlcCalibrations);

    return {
      gcMethods,
      gcSequences,
      gcChromatograms,
      gcCriteria: state.gcCriteria,
      gcSstAnalyses,
      gcCalibrations,
      hptlcMethods,
      hptlcPlates,
      hptlcDensitograms,
      hptlcCriteria: state.hptlcCriteria,
      hptlcSstAnalyses,
      hptlcCalibrations,
      auditLogs: params.canViewAuditLogs ? state.auditLogs.slice(0, 150) : [],
      settings: state.settings,
      stats: computeStats({
        gcMethods,
        gcSequences,
        gcChromatograms,
        gcSstAnalyses,
        gcCalibrations,
        hptlcMethods,
        hptlcPlates,
        hptlcDensitograms,
        hptlcSstAnalyses,
        hptlcCalibrations,
      }),
    };
  },

  // ----------------------------- GC METHODS -------------------------------
  saveGcMethod(input: Partial<GCMethodRecord>, actorUid: string, actorEmail: string, isEdit: boolean): GCMethodRecord {
    const state = loadState();
    const now = nowIso();
    if (!input.methodName?.trim()) throw new Phase4ValidationError('GC method name is required.');
    if (!input.methodId?.trim()) throw new Phase4ValidationError('GC method ID is required.');

    if (isEdit && input.id) {
      const existing = state.gcMethods.find((m) => m.id === input.id);
      if (!existing) throw new Phase4NotFoundError('GC method not found.');
      const updated: GCMethodRecord = {
        ...existing,
        ...input,
        id: existing.id,
        approvalStatus: input.approvalStatus === 'Approved' ? existing.approvalStatus : (input.approvalStatus || 'Draft'),
        isEducationalExample: false,
        updatedAt: now,
      };
      const idx = state.gcMethods.findIndex((m) => m.id === existing.id);
      state.gcMethods[idx] = updated;
      appendAudit(state, {
        domain: 'gc',
        actorUid,
        actorEmail,
        action: 'UPDATE_GC_METHOD',
        entityType: 'gcMethod',
        entityId: updated.id,
        summary: `Updated GC method ${updated.methodId} v${updated.version}.`,
      });
      saveState(state);
      return updated;
    }

    const record: GCMethodRecord = {
      id: makeId('gcmth'),
      methodId: input.methodId.trim(),
      methodName: input.methodName.trim(),
      version: input.version?.trim() || '1.0',
      purpose: input.purpose || '',
      sampleType: input.sampleType || '',
      instrumentManufacturer: input.instrumentManufacturer || '',
      instrumentModel: input.instrumentModel || '',
      instrumentId: input.instrumentId || '',
      detectorType: input.detectorType || 'FID',
      columnManufacturer: input.columnManufacturer || '',
      columnId: input.columnId || '',
      columnType: input.columnType || 'capillary',
      stationaryPhase: input.stationaryPhase || '',
      columnLengthM: input.columnLengthM ?? null,
      internalDiameterMm: input.internalDiameterMm ?? null,
      filmThicknessUm: input.filmThicknessUm ?? null,
      carrierGas: input.carrierGas || 'Helium',
      carrierMode: input.carrierMode || 'constant-flow',
      carrierFlowMlMin: input.carrierFlowMlMin ?? null,
      carrierPressurePsi: input.carrierPressurePsi ?? null,
      injectorTempC: input.injectorTempC ?? null,
      detectorTempC: input.detectorTempC ?? null,
      initialOvenTempC: input.initialOvenTempC ?? null,
      initialHoldMin: input.initialHoldMin ?? null,
      temperatureProgram: Array.isArray(input.temperatureProgram) ? input.temperatureProgram : [],
      injectionMode: input.injectionMode || 'split',
      injectionVolumeUl: input.injectionVolumeUl ?? null,
      splitRatio: input.splitRatio || '',
      runTimeMin: input.runTimeMin ?? null,
      solventDelayMin: input.solventDelayMin ?? null,
      dataAcquisitionHz: input.dataAcquisitionHz ?? null,
      referenceSource: input.referenceSource || '',
      notes: input.notes || '',
      isEducationalExample: false,
      approvalStatus: 'Draft',
      createdBy: actorUid,
      createdAt: now,
      updatedAt: now,
    };
    state.gcMethods.unshift(record);
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: 'CREATE_GC_METHOD',
      entityType: 'gcMethod',
      entityId: record.id,
      summary: `Created GC method ${record.methodId} v${record.version}.`,
    });
    saveState(state);
    return record;
  },

  approveGcMethod(id: string, status: 'Approved' | 'Archived' | 'Draft', actorUid: string, actorEmail: string): GCMethodRecord {
    const state = loadState();
    const rec = state.gcMethods.find((m) => m.id === id);
    if (!rec) throw new Phase4NotFoundError('GC method not found.');
    rec.approvalStatus = status;
    if (status === 'Approved') {
      rec.approvedBy = actorEmail;
      rec.approvedAt = nowIso();
    }
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: `GC_METHOD_${status.toUpperCase()}`,
      entityType: 'gcMethod',
      entityId: rec.id,
      summary: `Set GC method ${rec.methodId} status to ${status}.`,
    });
    saveState(state);
    return rec;
  },

  // --------------------------- GC SEQUENCES -------------------------------
  saveGcSequence(params: {
    id?: string;
    name: string;
    methodDocId: string;
    methodCode: string;
    injections: GCInjectionRow[];
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
  }): GCInjectionSequenceRecord {
    const state = loadState();
    if (!params.name?.trim()) throw new Phase4ValidationError('Sequence name is required.');
    const normalizedInjections: GCInjectionRow[] = (params.injections || []).map((row, idx) => ({
      id: String(row.id || makeId('ginj')),
      order: idx + 1,
      role: row.role || 'Sample',
      sampleId: String(row.sampleId || '').slice(0, 80),
      vialPosition: String(row.vialPosition || '').slice(0, 24),
      injectionVolumeUl:
        row.injectionVolumeUl !== null && row.injectionVolumeUl !== undefined && Number.isFinite(Number(row.injectionVolumeUl))
          ? Number(row.injectionVolumeUl)
          : null,
      methodId: String(row.methodId || params.methodCode || '').slice(0, 60),
      linkedChromatogramId: row.linkedChromatogramId,
      notes: String(row.notes || '').slice(0, 240),
    }));

    const now = nowIso();
    if (params.id) {
      const idx = state.gcSequences.findIndex((s) => s.id === params.id);
      if (idx === -1) throw new Phase4NotFoundError('GC injection sequence not found.');
      assertOwnerOrAdmin(state.gcSequences[idx].userId, params.actorUid, params.isAdminOverride);
      const updated: GCInjectionSequenceRecord = {
        ...state.gcSequences[idx],
        name: params.name.trim(),
        methodDocId: params.methodDocId || state.gcSequences[idx].methodDocId,
        methodCode: params.methodCode || state.gcSequences[idx].methodCode,
        injections: normalizedInjections,
        updatedAt: now,
      };
      state.gcSequences[idx] = updated;
      appendAudit(state, {
        domain: 'gc',
        actorUid: params.actorUid,
        actorEmail: params.actorEmail,
        action: 'UPDATE_GC_SEQUENCE',
        entityType: 'gcSequence',
        entityId: updated.id,
        summary: `Updated GC injection sequence "${updated.name}" (${updated.injections.length} injections).`,
      });
      saveState(state);
      return updated;
    }

    const created: GCInjectionSequenceRecord = {
      id: makeId('gcseq'),
      userId: params.actorUid,
      name: params.name.trim(),
      methodDocId: params.methodDocId || '',
      methodCode: params.methodCode || '',
      injections: normalizedInjections,
      createdAt: now,
      updatedAt: now,
    };
    state.gcSequences.unshift(created);
    appendAudit(state, {
      domain: 'gc',
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'CREATE_GC_SEQUENCE',
      entityType: 'gcSequence',
      entityId: created.id,
      summary: `Created GC injection sequence "${created.name}" (${created.injections.length} injections).`,
    });
    saveState(state);
    return created;
  },

  deleteGcSequence(id: string, actorUid: string, actorEmail: string, isAdminOverride: boolean): void {
    const state = loadState();
    const idx = state.gcSequences.findIndex((s) => s.id === id);
    if (idx === -1) throw new Phase4NotFoundError('GC sequence not found.');
    assertOwnerOrAdmin(state.gcSequences[idx].userId, actorUid, isAdminOverride);
    const removed = state.gcSequences.splice(idx, 1)[0];
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: 'DELETE_GC_SEQUENCE',
      entityType: 'gcSequence',
      entityId: removed.id,
      summary: `Deleted GC sequence "${removed.name}".`,
    });
    saveState(state);
  },

  // ------------------------- GC CHROMATOGRAMS -----------------------------
  getGcChromatogram(id: string, actorUid: string, isAdminOverride: boolean): GCChromatogramRecord {
    const state = loadState();
    const rec = state.gcChromatograms.find((c) => c.id === id);
    if (!rec) throw new Phase4NotFoundError('GC chromatogram not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdminOverride);
    return rec;
  },

  createGcChromatogram(params: {
    userId: string;
    actorEmail: string;
    title: string;
    methodDocId?: string;
    methodCode?: string;
    gcMetadata?: Partial<GCChromatogramRecord['gcMetadata']>;
    baseMetadata?: Partial<ChromatogramMetadata>;
    rawPoints: SignalPoint[];
    validationReport?: ChromatogramValidationReport;
    originalFilename: string;
    format: GCChromatogramRecord['format'];
    rawTextContent?: string;
    processingConfig?: Partial<SignalProcessingConfig>;
    detectionConfig?: Partial<PeakDetectionConfig>;
    isSimulation: boolean;
  }): GCChromatogramRecord {
    const state = loadState();
    const rawPoints = validatePoints(params.rawPoints);
    const procConfig: SignalProcessingConfig = {
      ...DEFAULT_PROCESSING_CONFIG,
      baseline: {
        ...DEFAULT_PROCESSING_CONFIG.baseline,
        method: state.settings.defaultGcBaselineMethod,
        ...(params.processingConfig?.baseline || {}),
      },
      ...(params.processingConfig || {}),
    };
    const detConfig: PeakDetectionConfig = {
      ...DEFAULT_DETECTION_CONFIG,
      ...(params.detectionConfig || {}),
    };

    const rawText = params.rawTextContent || JSON.stringify(rawPoints);
    const stored = writeImmutableFile('gc', params.originalFilename || 'gc_signal.csv', rawText);

    const processed = processChromatogramSignal(rawPoints, procConfig);
    const detected = detectChromatogramPeaks(processed.processedPoints, processed.baselinePoints, detConfig);
    const code = `GC-${String(state.counters.gcChrom++).padStart(4, '0')}`;
    const now = nowIso();

    const record: GCChromatogramRecord = {
      id: makeId('gcchr'),
      userId: params.userId,
      code,
      title: String(params.title || params.originalFilename || code).trim().slice(0, 140),
      methodDocId: params.methodDocId,
      methodCode: params.methodCode || '',
      gcMetadata: {
        detectorType: params.gcMetadata?.detectorType || 'FID',
        carrierGas: params.gcMetadata?.carrierGas || 'Helium',
        columnSummary: params.gcMetadata?.columnSummary || '',
        ovenProgramSummary: params.gcMetadata?.ovenProgramSummary || '',
        injectionMode: params.gcMetadata?.injectionMode || 'split',
        splitRatio: params.gcMetadata?.splitRatio || '',
        injectorTempC: params.gcMetadata?.injectorTempC ?? null,
        detectorTempC: params.gcMetadata?.detectorTempC ?? null,
        injectionId: params.gcMetadata?.injectionId || code,
        sampleId: params.gcMetadata?.sampleId || '',
      },
      baseMetadata: {
        ...makeDefaultBaseMetadata(params.title || code, params.isSimulation),
        ...(params.baseMetadata || {}),
      },
      originalFilename: sanitizeFilename(params.originalFilename || `${code}.csv`),
      sha256Hash: stored.sha256Hash,
      format: params.format,
      storagePath: stored.storagePath,
      rawPointCount: rawPoints.length,
      rawPoints,
      processedPoints: processed.processedPoints,
      baselinePoints: processed.baselinePoints,
      processingConfig: procConfig,
      detectionConfig: detConfig,
      processingVersion: 1,
      noiseEstimate: detected.noiseEstimate,
      baselineNoiseHeight: detected.baselineNoiseHeight,
      peaks: detected.peaks,
      validationReport: params.validationReport || defaultValidationReport(rawPoints),
      isSimulation: params.isSimulation,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };

    state.gcChromatograms.unshift(record);
    appendAudit(state, {
      domain: 'gc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: params.isSimulation ? 'CREATE_GC_SIMULATION' : 'UPLOAD_GC_CHROMATOGRAM',
      entityType: 'gcChromatogram',
      entityId: record.id,
      summary: `Saved GC chromatogram ${code} ("${record.title}", ${record.peaks.length} peaks detected, SHA-256 ${record.sha256Hash.slice(0, 8)}).`,
    });
    saveState(state);
    return record;
  },

  reprocessGcChromatogram(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    processingConfig?: SignalProcessingConfig;
    detectionConfig?: PeakDetectionConfig;
  }): GCChromatogramRecord {
    const state = loadState();
    const rec = state.gcChromatograms.find((c) => c.id === params.id);
    if (!rec) throw new Phase4NotFoundError('GC chromatogram not found.');
    assertOwnerOrAdmin(rec.userId, params.actorUid, params.isAdminOverride);
    if (!rec.rawPoints || rec.rawPoints.length < 5) {
      throw new Phase4ValidationError('Immutable raw points unavailable for reprocessing.');
    }

    const procConfig = params.processingConfig || rec.processingConfig;
    const detConfig = params.detectionConfig || rec.detectionConfig;
    const processed = processChromatogramSignal(rec.rawPoints, procConfig);
    const detected = detectChromatogramPeaks(processed.processedPoints, processed.baselinePoints, detConfig);

    rec.processingConfig = procConfig;
    rec.detectionConfig = detConfig;
    rec.processedPoints = processed.processedPoints;
    rec.baselinePoints = processed.baselinePoints;
    rec.noiseEstimate = detected.noiseEstimate;
    rec.baselineNoiseHeight = detected.baselineNoiseHeight;
    rec.peaks = detected.peaks;
    rec.processingVersion += 1;
    rec.updatedAt = nowIso();

    appendAudit(state, {
      domain: 'gc',
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'REPROCESS_GC_CHROMATOGRAM',
      entityType: 'gcChromatogram',
      entityId: rec.id,
      summary: `Reprocessed ${rec.code} from immutable raw data (v${rec.processingVersion}, ${rec.peaks.length} peaks).`,
    });
    saveState(state);
    return rec;
  },

  deleteGcChromatogram(id: string, actorUid: string, actorEmail: string, isAdminOverride: boolean): void {
    const state = loadState();
    const rec = state.gcChromatograms.find((c) => c.id === id);
    if (!rec) throw new Phase4NotFoundError('GC chromatogram not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdminOverride);
    rec.isArchived = true;
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: 'ARCHIVE_GC_CHROMATOGRAM',
      entityType: 'gcChromatogram',
      entityId: rec.id,
      summary: `Archived GC chromatogram ${rec.code}.`,
    });
    saveState(state);
  },

  // --------------------------- GC CRITERIA & SST --------------------------
  createGcCriterion(input: Partial<GCSSTCriterion>, actorUid: string, actorEmail: string): GCSSTCriterion {
    const state = loadState();
    if (!input.methodDocId || !input.parameter || !input.label) {
      throw new Phase4ValidationError('Method, parameter, and label are required.');
    }
    const rec: GCSSTCriterion = {
      id: makeId('gccrit'),
      methodDocId: input.methodDocId,
      methodVersion: input.methodVersion || '1.0',
      parameter: input.parameter,
      label: input.label.trim(),
      convention: input.convention || 'USP <621> / Method SOP',
      operator: input.operator || 'lte',
      limitMin: input.limitMin ?? null,
      limitMax: input.limitMax ?? null,
      unit: input.unit || '',
      requiredReplicates: input.requiredReplicates ?? null,
      referenceSource: input.referenceSource || '',
      effectiveDate: input.effectiveDate || new Date().toISOString().slice(0, 10),
      approvalStatus: 'Draft',
    };
    state.gcCriteria.unshift(rec);
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: 'CREATE_GC_CRITERION',
      entityType: 'gcCriterion',
      entityId: rec.id,
      summary: `Created draft GC SST criterion "${rec.label}".`,
    });
    saveState(state);
    return rec;
  },

  approveGcCriterion(id: string, actorUid: string, actorEmail: string): GCSSTCriterion {
    const state = loadState();
    const rec = state.gcCriteria.find((c) => c.id === id);
    if (!rec) throw new Phase4NotFoundError('GC SST criterion not found.');
    rec.approvalStatus = 'Approved';
    rec.approvedBy = actorEmail;
    rec.approvedAt = nowIso();
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: 'APPROVE_GC_CRITERION',
      entityType: 'gcCriterion',
      entityId: rec.id,
      summary: `Approved GC SST criterion "${rec.label}".`,
    });
    saveState(state);
    return rec;
  },

  runGcSst(params: {
    userId: string;
    actorEmail: string;
    isAdminOverride: boolean;
    title: string;
    methodDocId: string;
    chromatogramIds: string[];
    analytePeakLabel?: string;
    analysisType?: 'actual' | 'uploaded' | 'simulation';
  }): GCSSTAnalysisRecord {
    const state = loadState();
    const method = state.gcMethods.find((m) => m.id === params.methodDocId);
    if (!method) throw new Phase4ValidationError('Select a valid GC method.');
    const chroms = params.chromatogramIds
      .map((id) => state.gcChromatograms.find((c) => c.id === id))
      .filter((c): c is GCChromatogramRecord => Boolean(c));
    if (chroms.length === 0) throw new Phase4ValidationError('Select at least one GC chromatogram.');
    for (const c of chroms) {
      assertOwnerOrAdmin(c.userId, params.userId, params.isAdminOverride);
    }

    const criteria = state.gcCriteria.filter((c) => c.methodDocId === method.id);
    const evalRes = evaluateGCSST({
      chromatograms: chroms,
      criteria,
      analytePeakLabel: params.analytePeakLabel,
      requireApprovedCriteria: true,
    });
    const code = `GC-SST-${String(state.counters.gcSst++).padStart(4, '0')}`;
    const hasSim = chroms.some((c) => c.isSimulation);
    const now = nowIso();

    const record: GCSSTAnalysisRecord = {
      id: makeId('gcsst'),
      userId: params.userId,
      code,
      title: String(params.title || `${method.methodId} SST`).trim(),
      methodDocId: method.id,
      methodCode: method.methodId,
      methodVersion: method.version,
      chromatogramIds: chroms.map((c) => c.id),
      analytePeakLabel: params.analytePeakLabel || '',
      analysisType: hasSim ? 'simulation' : params.analysisType || 'uploaded',
      isLocked: false,
      criterionSnapshot: criteria,
      computedMetrics: evalRes.computedMetrics,
      results: evalRes.results,
      overallStatus: evalRes.overallStatus,
      reviewStatus: 'Pending Review',
      disclaimer:
        'Deterministic GC SST calculation against configured method criteria. Does NOT authorize batch release without authorized QA review.',
      createdAt: now,
      updatedAt: now,
    };
    state.gcSstAnalyses.unshift(record);
    appendAudit(state, {
      domain: 'gc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: 'EVALUATE_GC_SST',
      entityType: 'gcSst',
      entityId: record.id,
      summary: `Evaluated GC SST ${code} (${record.overallStatus}, ${chroms.length} chromatogram(s)).`,
    });
    saveState(state);
    return record;
  },

  reviewGcSst(id: string, decision: ReviewStatus, notes: string, actorUid: string, actorEmail: string): GCSSTAnalysisRecord {
    const state = loadState();
    const rec = state.gcSstAnalyses.find((s) => s.id === id);
    if (!rec) throw new Phase4NotFoundError('GC SST analysis not found.');
    rec.reviewStatus = decision;
    rec.reviewedBy = actorEmail;
    rec.reviewedAt = nowIso();
    rec.reviewNotes = notes || '';
    if (decision === 'Reviewed - Accepted') rec.isLocked = true;
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'gc',
      actorUid,
      actorEmail,
      action: 'REVIEW_GC_SST',
      entityType: 'gcSst',
      entityId: rec.id,
      summary: `Reviewed GC SST ${rec.code}: ${decision}.`,
    });
    saveState(state);
    return rec;
  },

  // --------------------------- GC CALIBRATIONS ----------------------------
  saveGcCalibration(params: {
    userId: string;
    actorEmail: string;
    title: string;
    methodDocId?: string;
    analyteName: string;
    unit: string;
    mode: 'external' | 'internal';
    regressionType: CalibrationResult['regressionType'];
    points: CalibrationPoint[];
    samples: Array<{
      sampleLabel: string;
      sampleResponse: number;
      internalStdResponse?: number | null;
      internalStdConc?: number | null;
      dilutionFactor: number;
      expectedSpikedConc?: number | null;
    }>;
    isSimulation?: boolean;
  }): GCCalibrationRecord {
    const state = loadState();
    const result = calculateCalibrationCurve({
      mode: params.mode,
      regressionType: params.regressionType,
      points: params.points || [],
    });
    const sampleResults = (params.samples || []).map((s) =>
      quantifyUnknownSample({
        calibration: result,
        sampleLabel: s.sampleLabel || 'Sample',
        sampleResponse: Number(s.sampleResponse) || 0,
        internalStdResponse: s.internalStdResponse ?? null,
        internalStdConc: s.internalStdConc ?? null,
        dilutionFactor: Number(s.dilutionFactor) || 1,
        unit: params.unit || 'µg/mL',
        expectedSpikedConc: s.expectedSpikedConc ?? null,
      })
    );
    const now = nowIso();
    const rec: GCCalibrationRecord = {
      id: makeId('gccal'),
      userId: params.userId,
      title: String(params.title || `${params.analyteName || 'Analyte'} Calibration`).trim(),
      methodDocId: params.methodDocId,
      analyteName: params.analyteName || 'Analyte',
      unit: params.unit || 'µg/mL',
      mode: params.mode,
      regressionType: params.regressionType,
      points: params.points || [],
      result,
      samples: sampleResults,
      isSimulation: Boolean(params.isSimulation),
      createdAt: now,
      updatedAt: now,
    };
    state.gcCalibrations.unshift(rec);
    appendAudit(state, {
      domain: 'gc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: 'SAVE_GC_CALIBRATION',
      entityType: 'gcCalibration',
      entityId: rec.id,
      summary: `Saved GC calibration "${rec.title}" (${rec.result.equation}).`,
    });
    saveState(state);
    return rec;
  },

  // --------------------------- HPTLC METHODS ------------------------------
  saveHptlcMethod(input: Partial<HPTLCMethodRecord>, actorUid: string, actorEmail: string, isEdit: boolean): HPTLCMethodRecord {
    const state = loadState();
    const now = nowIso();
    if (!input.methodName?.trim()) throw new Phase4ValidationError('HPTLC method name is required.');
    if (!input.methodId?.trim()) throw new Phase4ValidationError('HPTLC method ID is required.');

    if (isEdit && input.id) {
      const idx = state.hptlcMethods.findIndex((m) => m.id === input.id);
      if (idx === -1) throw new Phase4NotFoundError('HPTLC method not found.');
      const existing = state.hptlcMethods[idx];
      const updated: HPTLCMethodRecord = {
        ...existing,
        ...input,
        id: existing.id,
        approvalStatus: input.approvalStatus === 'Approved' ? existing.approvalStatus : (input.approvalStatus || 'Draft'),
        isEducationalExample: false,
        updatedAt: now,
      };
      state.hptlcMethods[idx] = updated;
      appendAudit(state, {
        domain: 'hptlc',
        actorUid,
        actorEmail,
        action: 'UPDATE_HPTLC_METHOD',
        entityType: 'hptlcMethod',
        entityId: updated.id,
        summary: `Updated HPTLC method ${updated.methodId} v${updated.version}.`,
      });
      saveState(state);
      return updated;
    }

    const record: HPTLCMethodRecord = {
      id: makeId('hpmth'),
      methodId: input.methodId.trim(),
      methodName: input.methodName.trim(),
      version: input.version?.trim() || '1.0',
      sampleType: input.sampleType || '',
      stationaryPhase: input.stationaryPhase || 'Silica gel 60 F254',
      plateManufacturer: input.plateManufacturer || '',
      plateType: input.plateType || '',
      plateDimensionsMm: input.plateDimensionsMm || '200 x 100 mm',
      mobilePhaseComposition: input.mobilePhaseComposition || '',
      chamberType: input.chamberType || 'Twin-trough glass chamber',
      chamberSaturationMin: input.chamberSaturationMin ?? null,
      developmentDistanceMm: input.developmentDistanceMm ?? null,
      applicationVolumeUl: input.applicationVolumeUl ?? null,
      bandWidthMm: input.bandWidthMm ?? null,
      applicationPositionMm: input.applicationPositionMm ?? null,
      dryingConditions: input.dryingConditions || '',
      derivatizationReagent: input.derivatizationReagent || '',
      detectionWavelengthNm: input.detectionWavelengthNm ?? null,
      scanningMode: input.scanningMode || 'absorbance',
      scanningSpeedMmS: input.scanningSpeedMmS ?? null,
      densitometerConfig: input.densitometerConfig || '',
      referenceStandard: input.referenceStandard || '',
      analysisWavelengthNm: input.analysisWavelengthNm ?? null,
      referenceSource: input.referenceSource || '',
      notes: input.notes || '',
      isEducationalExample: false,
      approvalStatus: 'Draft',
      createdBy: actorUid,
      createdAt: now,
      updatedAt: now,
    };
    state.hptlcMethods.unshift(record);
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: 'CREATE_HPTLC_METHOD',
      entityType: 'hptlcMethod',
      entityId: record.id,
      summary: `Created HPTLC method ${record.methodId} v${record.version}.`,
    });
    saveState(state);
    return record;
  },

  approveHptlcMethod(id: string, status: 'Approved' | 'Archived' | 'Draft', actorUid: string, actorEmail: string): HPTLCMethodRecord {
    const state = loadState();
    const rec = state.hptlcMethods.find((m) => m.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC method not found.');
    rec.approvalStatus = status;
    if (status === 'Approved') {
      rec.approvedBy = actorEmail;
      rec.approvedAt = nowIso();
    }
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: `HPTLC_METHOD_${status.toUpperCase()}`,
      entityType: 'hptlcMethod',
      entityId: rec.id,
      summary: `Set HPTLC method ${rec.methodId} status to ${status}.`,
    });
    saveState(state);
    return rec;
  },

  // --------------------------- HPTLC PLATES -------------------------------
  getHptlcPlate(id: string, actorUid: string, isAdminOverride: boolean): HPTLCPlateRecord {
    const state = loadState();
    const rec = state.hptlcPlates.find((p) => p.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC plate record not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdminOverride);
    const buf = readStoredFile(rec.storagePath);
    return {
      ...rec,
      imageDataUrl: buf ? `data:${rec.mimeType};base64,${buf.toString('base64')}` : rec.imageDataUrl,
    };
  },

  createHptlcPlate(params: {
    userId: string;
    actorEmail: string;
    title: string;
    methodDocId?: string;
    methodCode?: string;
    visualizationMode: HPTLCPlateRecord['visualizationMode'];
    originalFilename: string;
    mimeType: string;
    imageDataUrl: string;
    physicalDevelopmentDistanceCm?: number | null;
    isSimulation?: boolean;
  }): HPTLCPlateRecord {
    const state = loadState();
    const m = /^data:([^;]+);base64,(.+)$/.exec(params.imageDataUrl || '');
    if (!m) {
      throw new Phase4ValidationError('Plate image must be a valid base64 data URL (PNG, JPG, JPEG, TIFF).');
    }
    const buf = Buffer.from(m[2], 'base64');
    const maxBytes = Math.max(1, state.settings.maxFileSizeMb) * 1024 * 1024;
    if (buf.length > maxBytes) {
      throw new Phase4ValidationError(`Plate image exceeds maximum size of ${state.settings.maxFileSizeMb} MB.`);
    }
    const stored = writeImmutableFile('hptlc-plates', params.originalFilename || 'plate.png', buf);
    const code = `PLT-${String(state.counters.hptlcPlate++).padStart(4, '0')}`;
    const now = nowIso();

    const record: HPTLCPlateRecord = {
      id: makeId('hpplt'),
      userId: params.userId,
      code,
      title: String(params.title || code).trim().slice(0, 140),
      methodDocId: params.methodDocId,
      methodCode: params.methodCode || '',
      visualizationMode: params.visualizationMode || 'UV-254',
      originalFilename: sanitizeFilename(params.originalFilename || `${code}.png`),
      mimeType: m[1] || params.mimeType || 'image/png',
      sha256Hash: stored.sha256Hash,
      storagePath: stored.storagePath,
      viewSettings: { rotationDeg: 0, brightness: 100, contrast: 100, crop: null },
      originLineYPercent: 86,
      solventFrontYPercent: 14,
      physicalDevelopmentDistanceCm: params.physicalDevelopmentDistanceCm ?? 8.0,
      tracks: [],
      spots: [],
      isSimulation: Boolean(params.isSimulation),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    state.hptlcPlates.unshift(record);
    appendAudit(state, {
      domain: 'hptlc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: 'UPLOAD_HPTLC_PLATE',
      entityType: 'hptlcPlate',
      entityId: record.id,
      summary: `Uploaded HPTLC plate ${code} ("${record.title}", immutable SHA-256 ${record.sha256Hash.slice(0, 8)}).`,
    });
    saveState(state);
    return { ...record, imageDataUrl: params.imageDataUrl };
  },

  updateHptlcPlate(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    patch: Partial<HPTLCPlateRecord>;
  }): HPTLCPlateRecord {
    const state = loadState();
    const rec = state.hptlcPlates.find((p) => p.id === params.id);
    if (!rec) throw new Phase4NotFoundError('HPTLC plate not found.');
    assertOwnerOrAdmin(rec.userId, params.actorUid, params.isAdminOverride);

    if (params.patch.title !== undefined) rec.title = String(params.patch.title).trim().slice(0, 140) || rec.title;
    if (params.patch.visualizationMode) rec.visualizationMode = params.patch.visualizationMode;
    if (params.patch.viewSettings) {
      rec.viewSettings = {
        rotationDeg: Number(params.patch.viewSettings.rotationDeg) || 0,
        brightness: Math.max(20, Math.min(250, Number(params.patch.viewSettings.brightness) || 100)),
        contrast: Math.max(20, Math.min(250, Number(params.patch.viewSettings.contrast) || 100)),
        crop: params.patch.viewSettings.crop || null,
      };
    }
    if (params.patch.originLineYPercent !== undefined) {
      rec.originLineYPercent =
        params.patch.originLineYPercent === null
          ? null
          : Math.max(0, Math.min(100, Number(params.patch.originLineYPercent)));
    }
    if (params.patch.solventFrontYPercent !== undefined) {
      rec.solventFrontYPercent =
        params.patch.solventFrontYPercent === null
          ? null
          : Math.max(0, Math.min(100, Number(params.patch.solventFrontYPercent)));
    }
    if (params.patch.physicalDevelopmentDistanceCm !== undefined) {
      rec.physicalDevelopmentDistanceCm =
        params.patch.physicalDevelopmentDistanceCm === null
          ? null
          : Math.max(0.1, Number(params.patch.physicalDevelopmentDistanceCm));
    }
    if (params.patch.tracks) rec.tracks = normalizeTrackList(params.patch.tracks);
    if (params.patch.spots) {
      rec.spots = recalcSpots(
        params.patch.spots,
        rec.originLineYPercent,
        rec.solventFrontYPercent,
        rec.physicalDevelopmentDistanceCm
      );
    } else if (
      params.patch.originLineYPercent !== undefined ||
      params.patch.solventFrontYPercent !== undefined ||
      params.patch.physicalDevelopmentDistanceCm !== undefined
    ) {
      // Recalculate existing spots when reference lines move
      rec.spots = recalcSpots(
        rec.spots,
        rec.originLineYPercent,
        rec.solventFrontYPercent,
        rec.physicalDevelopmentDistanceCm
      );
    }
    rec.updatedAt = nowIso();

    appendAudit(state, {
      domain: 'hptlc',
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'UPDATE_HPTLC_PLATE_ANNOTATIONS',
      entityType: 'hptlcPlate',
      entityId: rec.id,
      summary: `Updated HPTLC plate ${rec.code} (${rec.tracks.length} tracks, ${rec.spots.length} spots). Original image untouched.`,
    });
    saveState(state);
    const buf = readStoredFile(rec.storagePath);
    return {
      ...rec,
      imageDataUrl: buf ? `data:${rec.mimeType};base64,${buf.toString('base64')}` : undefined,
    };
  },

  deleteHptlcPlate(id: string, actorUid: string, actorEmail: string, isAdminOverride: boolean): void {
    const state = loadState();
    const rec = state.hptlcPlates.find((p) => p.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC plate not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdminOverride);
    rec.isArchived = true;
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: 'ARCHIVE_HPTLC_PLATE',
      entityType: 'hptlcPlate',
      entityId: rec.id,
      summary: `Archived HPTLC plate ${rec.code}.`,
    });
    saveState(state);
  },

  // ------------------------ HPTLC DENSITOGRAMS ----------------------------
  getHptlcDensitogram(id: string, actorUid: string, isAdminOverride: boolean): HPTLCDensitogramRecord {
    const state = loadState();
    const rec = state.hptlcDensitograms.find((d) => d.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC densitogram not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdminOverride);
    return rec;
  },

  createHptlcDensitogram(params: {
    userId: string;
    actorEmail: string;
    title: string;
    plateId?: string;
    trackLabel?: string;
    sampleId?: string;
    standardId?: string;
    role?: HPTLCDensitogramRecord['role'];
    wavelengthNm?: number | null;
    responseMode?: HPTLCDensitogramRecord['responseMode'];
    xAxisType?: 'rf' | 'distance-mm';
    rawPoints: SignalPoint[];
    validationReport?: ChromatogramValidationReport;
    originalFilename: string;
    format: HPTLCDensitogramRecord['format'];
    rawTextContent?: string;
    isSimulation: boolean;
  }): HPTLCDensitogramRecord {
    const state = loadState();
    const rawPoints = validatePoints(params.rawPoints);
    const xAxisType = params.xAxisType || 'rf';
    const procConfig: SignalProcessingConfig = {
      ...DEFAULT_PROCESSING_CONFIG,
      baseline: {
        ...DEFAULT_PROCESSING_CONFIG.baseline,
        method: state.settings.defaultHptlcBaselineMethod,
      },
    };
    const detConfig: PeakDetectionConfig = {
      ...DEFAULT_DETECTION_CONFIG,
      minWidthMin: xAxisType === 'rf' ? 0.005 : 0.4,
      minDistanceMin: xAxisType === 'rf' ? 0.015 : 1.0,
    };

    const rawText = params.rawTextContent || JSON.stringify(rawPoints);
    const stored = writeImmutableFile('hptlc-dens', params.originalFilename || 'densitogram.csv', rawText);
    const processed = processChromatogramSignal(rawPoints, procConfig);
    const detected = detectChromatogramPeaks(processed.processedPoints, processed.baselinePoints, detConfig);
    const code = `DNS-${String(state.counters.hptlcDens++).padStart(4, '0')}`;
    const now = nowIso();

    const record: HPTLCDensitogramRecord = {
      id: makeId('hpdns'),
      userId: params.userId,
      code,
      title: String(params.title || code).trim().slice(0, 140),
      plateId: params.plateId,
      trackLabel: params.trackLabel || 'Track 1',
      sampleId: params.sampleId || '',
      standardId: params.standardId || '',
      role: params.role || (params.isSimulation ? 'simulation' : 'sample'),
      wavelengthNm: params.wavelengthNm ?? null,
      responseMode: params.responseMode || 'absorbance',
      originalFilename: sanitizeFilename(params.originalFilename || `${code}.csv`),
      sha256Hash: stored.sha256Hash,
      format: params.format,
      storagePath: stored.storagePath,
      xAxisType,
      rawPointCount: rawPoints.length,
      rawPoints,
      processedPoints: processed.processedPoints,
      baselinePoints: processed.baselinePoints,
      processingConfig: procConfig,
      detectionConfig: detConfig,
      peaks: detected.peaks,
      validationReport: params.validationReport || defaultValidationReport(rawPoints),
      isSimulation: params.isSimulation,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };

    state.hptlcDensitograms.unshift(record);
    appendAudit(state, {
      domain: 'hptlc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: params.isSimulation ? 'CREATE_HPTLC_DENS_SIM' : 'UPLOAD_HPTLC_DENSITOGRAM',
      entityType: 'hptlcDensitogram',
      entityId: record.id,
      summary: `Saved HPTLC densitogram ${code} (${record.peaks.length} peaks detected).`,
    });
    saveState(state);
    return record;
  },

  deleteHptlcDensitogram(id: string, actorUid: string, actorEmail: string, isAdminOverride: boolean): void {
    const state = loadState();
    const rec = state.hptlcDensitograms.find((d) => d.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC densitogram not found.');
    assertOwnerOrAdmin(rec.userId, actorUid, isAdminOverride);
    rec.isArchived = true;
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: 'ARCHIVE_HPTLC_DENSITOGRAM',
      entityType: 'hptlcDensitogram',
      entityId: rec.id,
      summary: `Archived HPTLC densitogram ${rec.code}.`,
    });
    saveState(state);
  },

  // ---------------------- HPTLC CRITERIA & SUITABILITY --------------------
  createHptlcCriterion(input: Partial<HPTLCSSTCriterion>, actorUid: string, actorEmail: string): HPTLCSSTCriterion {
    const state = loadState();
    if (!input.methodDocId || !input.parameter || !input.label || !input.category) {
      throw new Phase4ValidationError('Method, category, parameter, and label are required.');
    }
    const rec: HPTLCSSTCriterion = {
      id: makeId('hpcrit'),
      methodDocId: input.methodDocId,
      methodVersion: input.methodVersion || '1.0',
      category: input.category,
      parameter: input.parameter,
      label: input.label.trim(),
      operator: input.operator || 'lte',
      limitMin: input.limitMin ?? null,
      limitMax: input.limitMax ?? null,
      unit: input.unit || '',
      referenceSource: input.referenceSource || '',
      effectiveDate: input.effectiveDate || new Date().toISOString().slice(0, 10),
      approvalStatus: 'Draft',
    };
    state.hptlcCriteria.unshift(rec);
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: 'CREATE_HPTLC_CRITERION',
      entityType: 'hptlcCriterion',
      entityId: rec.id,
      summary: `Created draft HPTLC ${rec.category} criterion "${rec.label}".`,
    });
    saveState(state);
    return rec;
  },

  approveHptlcCriterion(id: string, actorUid: string, actorEmail: string): HPTLCSSTCriterion {
    const state = loadState();
    const rec = state.hptlcCriteria.find((c) => c.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC criterion not found.');
    rec.approvalStatus = 'Approved';
    rec.approvedBy = actorEmail;
    rec.approvedAt = nowIso();
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: 'APPROVE_HPTLC_CRITERION',
      entityType: 'hptlcCriterion',
      entityId: rec.id,
      summary: `Approved HPTLC criterion "${rec.label}".`,
    });
    saveState(state);
    return rec;
  },

  runHptlcSst(params: {
    userId: string;
    actorEmail: string;
    isAdminOverride: boolean;
    title: string;
    methodDocId: string;
    plateIds: string[];
    densitogramIds: string[];
    calibrationR2?: number | null;
    analysisType?: 'actual' | 'uploaded' | 'simulation';
  }): HPTLCSSTAnalysisRecord {
    const state = loadState();
    const method = state.hptlcMethods.find((m) => m.id === params.methodDocId);
    if (!method) throw new Phase4ValidationError('Select a valid HPTLC method.');
    const plates = (params.plateIds || [])
      .map((id) => state.hptlcPlates.find((p) => p.id === id))
      .filter((p): p is HPTLCPlateRecord => Boolean(p));
    const densitograms = (params.densitogramIds || [])
      .map((id) => state.hptlcDensitograms.find((d) => d.id === id))
      .filter((d): d is HPTLCDensitogramRecord => Boolean(d));
    if (plates.length === 0 && densitograms.length === 0) {
      throw new Phase4ValidationError('Select at least one HPTLC plate or densitogram.');
    }
    plates.forEach((p) => assertOwnerOrAdmin(p.userId, params.userId, params.isAdminOverride));
    densitograms.forEach((d) => assertOwnerOrAdmin(d.userId, params.userId, params.isAdminOverride));

    const criteria = state.hptlcCriteria.filter((c) => c.methodDocId === method.id);
    const evalRes = evaluateHPTLCSuitability({
      plates,
      densitograms,
      criteria,
      calibrationR2: params.calibrationR2 ?? null,
      requireApprovedCriteria: true,
    });
    const code = `HP-SST-${String(state.counters.hptlcSst++).padStart(4, '0')}`;
    const hasSim = plates.some((p) => p.isSimulation) || densitograms.some((d) => d.isSimulation);
    const now = nowIso();

    const record: HPTLCSSTAnalysisRecord = {
      id: makeId('hpsst'),
      userId: params.userId,
      code,
      title: String(params.title || `${method.methodId} Suitability`).trim(),
      methodDocId: method.id,
      methodCode: method.methodId,
      methodVersion: method.version,
      plateIds: plates.map((p) => p.id),
      densitogramIds: densitograms.map((d) => d.id),
      analysisType: hasSim ? 'simulation' : params.analysisType || 'uploaded',
      isLocked: false,
      criterionSnapshot: criteria,
      computedMetrics: evalRes.computedMetrics,
      results: evalRes.results,
      overallStatus: evalRes.overallStatus,
      reviewStatus: 'Pending Review',
      disclaimer:
        'HPTLC method-specific suitability record. Plate photographs alone NEVER confirm quantitative suitability or compound identity.',
      createdAt: now,
      updatedAt: now,
    };
    state.hptlcSstAnalyses.unshift(record);
    appendAudit(state, {
      domain: 'hptlc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: 'EVALUATE_HPTLC_SST',
      entityType: 'hptlcSst',
      entityId: record.id,
      summary: `Evaluated HPTLC suitability ${code} (${record.overallStatus}).`,
    });
    saveState(state);
    return record;
  },

  reviewHptlcSst(id: string, decision: ReviewStatus, notes: string, actorUid: string, actorEmail: string): HPTLCSSTAnalysisRecord {
    const state = loadState();
    const rec = state.hptlcSstAnalyses.find((s) => s.id === id);
    if (!rec) throw new Phase4NotFoundError('HPTLC suitability record not found.');
    rec.reviewStatus = decision;
    rec.reviewedBy = actorEmail;
    rec.reviewedAt = nowIso();
    rec.reviewNotes = notes || '';
    if (decision === 'Reviewed - Accepted') rec.isLocked = true;
    rec.updatedAt = nowIso();
    appendAudit(state, {
      domain: 'hptlc',
      actorUid,
      actorEmail,
      action: 'REVIEW_HPTLC_SST',
      entityType: 'hptlcSst',
      entityId: rec.id,
      summary: `Reviewed HPTLC suitability ${rec.code}: ${decision}.`,
    });
    saveState(state);
    return rec;
  },

  // ------------------------ HPTLC CALIBRATIONS ----------------------------
  saveHptlcCalibration(params: {
    userId: string;
    actorEmail: string;
    title: string;
    methodDocId?: string;
    analyteName: string;
    unit: string;
    responseBasis: 'peak_area' | 'peak_height';
    points: CalibrationPoint[];
    samples: Array<{
      sampleLabel: string;
      sampleResponse: number;
      dilutionFactor: number;
      expectedSpikedConc?: number | null;
    }>;
    isSimulation?: boolean;
  }): HPTLCCalibrationRecord {
    const state = loadState();
    const result = calculateCalibrationCurve({
      mode: 'external',
      regressionType: 'linear',
      points: params.points || [],
    });
    const sampleResults = (params.samples || []).map((s) =>
      quantifyUnknownSample({
        calibration: result,
        sampleLabel: s.sampleLabel || 'Sample',
        sampleResponse: Number(s.sampleResponse) || 0,
        dilutionFactor: Number(s.dilutionFactor) || 1,
        unit: params.unit || 'ng/band',
        expectedSpikedConc: s.expectedSpikedConc ?? null,
      })
    );
    const now = nowIso();
    const rec: HPTLCCalibrationRecord = {
      id: makeId('hpcal'),
      userId: params.userId,
      title: String(params.title || `${params.analyteName || 'Analyte'} HPTLC Calibration`).trim(),
      methodDocId: params.methodDocId,
      analyteName: params.analyteName || 'Analyte',
      unit: params.unit || 'ng/band',
      responseBasis: params.responseBasis || 'peak_area',
      points: params.points || [],
      result,
      samples: sampleResults,
      isSimulation: Boolean(params.isSimulation),
      createdAt: now,
      updatedAt: now,
    };
    state.hptlcCalibrations.unshift(rec);
    appendAudit(state, {
      domain: 'hptlc',
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: 'SAVE_HPTLC_CALIBRATION',
      entityType: 'hptlcCalibration',
      entityId: rec.id,
      summary: `Saved HPTLC calibration "${rec.title}" (${rec.result.equation}).`,
    });
    saveState(state);
    return rec;
  },

  // --------------------------- AI DAILY QUOTA -----------------------------
  checkAndIncrementAIUsage(userId: string, isPro: boolean): { allowed: boolean; used: number; limit: number } {
    const state = loadState();
    const today = new Date().toISOString().slice(0, 10);
    const limit = isPro ? state.settings.aiDailyLimitPro : state.settings.aiDailyLimitFree;
    const current = state.aiUsage[userId];
    const usedBefore = current && current.date === today ? current.count : 0;
    if (usedBefore >= limit) {
      return { allowed: false, used: usedBefore, limit };
    }
    state.aiUsage[userId] = { date: today, count: usedBefore + 1 };
    saveState(state);
    return { allowed: true, used: usedBefore + 1, limit };
  },
};

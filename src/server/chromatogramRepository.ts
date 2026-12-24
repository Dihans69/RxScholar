import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_CHROMATOGRAM_SETTINGS } from '../data/chromatogramSeedData';
import {
  DEFAULT_DETECTION_CONFIG,
  DEFAULT_PROCESSING_CONFIG,
  detectChromatogramPeaks,
  identifyPeaksAgainstStandards,
  integratePeakRegion,
  mergeAdjacentPeaks,
  processChromatogramSignal,
  recomputeAreaPercentages,
  splitPeakAtIndex,
} from '../lib/chromatogramEngine';
import { HplcSSTRepository } from './hplcSstRepository';
import type {
  ChromatogramAnalysisRecord,
  ChromatogramAuditLogEntry,
  ChromatogramBootstrapPayload,
  ChromatogramDashboardStats,
  ChromatogramMetadata,
  ChromatogramOriginalFileRef,
  ChromatogramPeakEditLog,
  ChromatogramReferenceStandard,
  ChromatogramReviewStatus,
  ChromatogramSSTTransferRecord,
  ChromatogramSettings,
  ChromatogramValidationReport,
  DetectedPeak,
  PeakDetectionConfig,
  SignalPoint,
  SignalProcessingConfig,
} from '../types/chromatogram';
import type { SSTInjectionRecord, SSTInstrumentConfig } from '../types/hplcSst';

interface ChromatogramDBShape {
  analyses: ChromatogramAnalysisRecord[];
  sstTransfers: ChromatogramSSTTransferRecord[];
  auditLogs: ChromatogramAuditLogEntry[];
  settings: ChromatogramSettings;
  aiUsageCount: Record<string, number>;
}

const DB_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DB_DIR, 'chromatogram-db.json');
const RAW_FILES_DIR = path.join(DB_DIR, 'chromatogram-files');

function ensureDirs(): void {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(RAW_FILES_DIR)) fs.mkdirSync(RAW_FILES_DIR, { recursive: true });
}

function defaultDb(): ChromatogramDBShape {
  return {
    analyses: [],
    sstTransfers: [],
    auditLogs: [],
    settings: structuredClone(DEFAULT_CHROMATOGRAM_SETTINGS),
    aiUsageCount: {},
  };
}

function readDb(): ChromatogramDBShape {
  try {
    if (!fs.existsSync(DB_FILE)) return defaultDb();
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ChromatogramDBShape>;
    return {
      analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
      sstTransfers: Array.isArray(parsed.sstTransfers) ? parsed.sstTransfers : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      settings: parsed.settings
        ? { ...DEFAULT_CHROMATOGRAM_SETTINGS, ...parsed.settings }
        : structuredClone(DEFAULT_CHROMATOGRAM_SETTINGS),
      aiUsageCount:
        parsed.aiUsageCount && typeof parsed.aiUsageCount === 'object'
          ? parsed.aiUsageCount
          : {},
    };
  } catch {
    return defaultDb();
  }
}

function writeDb(db: ChromatogramDBShape): void {
  ensureDirs();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function sanitizeFilename(name: string): string {
  return path
    .basename(String(name || 'chromatogram.csv'))
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 100);
}

function saveOriginalRawFile(id: string, filename: string, rawContent: string): {
  storagePath: string;
  sha256Hash: string;
  sizeBytes: number;
} {
  ensureDirs();
  const safeName = sanitizeFilename(filename);
  const storedName = `${id}_${safeName}`;
  const fullPath = path.join(RAW_FILES_DIR, storedName);
  const buffer = Buffer.from(rawContent || '', 'utf8');
  fs.writeFileSync(fullPath, buffer);
  const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    storagePath: `.data/chromatogram-files/${storedName}`,
    sha256Hash,
    sizeBytes: buffer.length,
  };
}

function appendAudit(
  db: ChromatogramDBShape,
  entry: Omit<ChromatogramAuditLogEntry, 'id' | 'timestamp'>
): void {
  db.auditLogs.unshift({
    id: makeId('caud'),
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.auditLogs.length > 1500) {
    db.auditLogs = db.auditLogs.slice(0, 1500);
  }
}

function stripHeavyPoints(record: ChromatogramAnalysisRecord): ChromatogramAnalysisRecord {
  return {
    ...record,
    rawPoints: undefined,
    processedPoints: undefined,
    baselinePoints: undefined,
  };
}

function computeStats(
  analyses: ChromatogramAnalysisRecord[],
  sstTransfers: ChromatogramSSTTransferRecord[]
): ChromatogramDashboardStats {
  const active = analyses.filter((a) => !a.isArchived);
  return {
    totalChromatograms: active.length,
    totalPeaksDetected: active.reduce((sum, a) => sum + (a.peaks?.length || 0), 0),
    awaitingReview: active.filter(
      (a) =>
        !a.isSimulation &&
        (a.reviewStatus === 'Automated - Unreviewed' ||
          a.reviewStatus === 'Pending Review' ||
          a.reviewStatus === 'Draft')
    ).length,
    completedAnalyses: active.filter((a) => a.reviewStatus === 'Reviewed - Accepted').length,
    sstTransfersCreated: sstTransfers.length,
    simulationCount: active.filter((a) => a.isSimulation).length,
  };
}

function buildPeakEditLog(params: {
  analysisId: string;
  peakId: string;
  action: ChromatogramPeakEditLog['action'];
  previousValue: unknown;
  newValue: unknown;
  reason: string;
  actorUid: string;
  actorEmail: string;
  processingVersion: number;
}): ChromatogramPeakEditLog {
  return {
    id: makeId('pedit'),
    analysisId: params.analysisId,
    peakId: params.peakId,
    action: params.action,
    previousValue: params.previousValue,
    newValue: params.newValue,
    reason: String(params.reason || 'Manual peak adjustment').trim().slice(0, 500),
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    timestamp: new Date().toISOString(),
    processingVersion: params.processingVersion,
  };
}

export class ChromatogramForbiddenError extends Error {
  status = 403;
}
export class ChromatogramNotFoundError extends Error {
  status = 404;
}
export class ChromatogramValidationError extends Error {
  status = 400;
}

export type PeakMutationAction =
  | {
      type: 'ADJUST_BOUNDARY';
      peakId: string;
      startIdx: number;
      endIdx: number;
      apexIdx?: number;
      customBaselinePoints?: Array<{ t: number; y: number }>;
      reason: string;
    }
  | {
      type: 'SPLIT';
      peakId: string;
      splitIdx: number;
      reason: string;
    }
  | {
      type: 'MERGE';
      peakIdA: string;
      peakIdB: string;
      reason: string;
    }
  | {
      type: 'ADD_MANUAL';
      startIdx: number;
      endIdx: number;
      label?: string;
      reason: string;
    }
  | {
      type: 'DELETE';
      peakId: string;
      reason: string;
    }
  | {
      type: 'UPDATE_META';
      peakId: string;
      label?: string;
      compoundName?: string;
      peakType?: DetectedPeak['peakType'];
      comments?: string;
      reviewStatus?: DetectedPeak['reviewStatus'];
      reason: string;
    }
  | {
      type: 'RESET_TO_AUTO';
      reason: string;
    };

export const ChromatogramRepository = {
  getSettings(): ChromatogramSettings {
    return readDb().settings;
  },

  updateSettings(
    patch: Partial<ChromatogramSettings>,
    actorUid: string,
    actorEmail: string
  ): ChromatogramSettings {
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
      summary: 'Updated Chromatogram Analyzer module settings.',
      metadata: { keys: Object.keys(patch) },
    });
    writeDb(db);
    return db.settings;
  },

  checkAndIncrementAIUsage(
    userId: string,
    isPro: boolean
  ): { allowed: boolean; used: number; limit: number } {
    const db = readDb();
    const limit = isPro ? db.settings.aiDailyLimitPro : db.settings.aiDailyLimitFree;
    const dayKey = new Date().toISOString().slice(0, 10);
    const key = `${userId}:${dayKey}`;
    const current = db.aiUsageCount[key] || 0;
    if (current >= limit) return { allowed: false, used: current, limit };
    db.aiUsageCount[key] = current + 1;
    writeDb(db);
    return { allowed: true, used: current + 1, limit };
  },

  getBootstrap(params: {
    userId?: string;
    isAuthenticated: boolean;
    canViewAll: boolean;
    canViewAuditLogs: boolean;
  }): ChromatogramBootstrapPayload {
    const db = readDb();
    const visible = !params.isAuthenticated
      ? []
      : params.canViewAll
      ? db.analyses.filter((a) => !a.isArchived)
      : db.analyses.filter(
          (a) => !a.isArchived && (a.userId === params.userId || a.isSimulation)
        );
    const visibleIds = new Set(visible.map((a) => a.id));
    const transfers = !params.isAuthenticated
      ? []
      : params.canViewAll
      ? db.sstTransfers
      : db.sstTransfers.filter((t) =>
          t.sourceChromatogramIds.some((sid) => visibleIds.has(sid))
        );

    return {
      analyses: visible.map(stripHeavyPoints),
      sstTransfers: transfers,
      auditLogs: params.canViewAuditLogs ? db.auditLogs.slice(0, 250) : [],
      settings: db.settings,
      stats: computeStats(visible, transfers),
    };
  },

  getAnalysisById(
    id: string,
    actorUid: string,
    canViewAll: boolean
  ): ChromatogramAnalysisRecord {
    const db = readDb();
    const rec = db.analyses.find((a) => a.id === id);
    if (!rec) throw new ChromatogramNotFoundError('Chromatogram analysis not found.');
    if (!rec.isSimulation && rec.userId !== actorUid && !canViewAll) {
      throw new ChromatogramForbiddenError('You do not have access to this chromatogram analysis.');
    }
    return rec;
  },

  createAnalysis(params: {
    userId: string;
    actorEmail: string;
    title: string;
    metadata: ChromatogramMetadata;
    rawPoints: SignalPoint[];
    validationReport: ChromatogramValidationReport;
    originalFileInfo: {
      originalFilename: string;
      mimeType: string;
      format: ChromatogramOriginalFileRef['format'];
      timeColumn: string;
      responseColumn: string;
      rawTextContent?: string;
    };
    processingConfig?: Partial<SignalProcessingConfig>;
    detectionConfig?: Partial<PeakDetectionConfig>;
    isSimulation?: boolean;
  }): ChromatogramAnalysisRecord {
    const db = readDb();
    if (!db.settings.enabled) {
      throw new ChromatogramForbiddenError('Chromatogram Analyzer is currently disabled by administrator.');
    }
    const isSimulation = Boolean(params.isSimulation || params.metadata.dataRole === 'simulation');
    if (isSimulation && !db.settings.allowEducationalSimulations) {
      throw new ChromatogramForbiddenError('Educational simulations are disabled by administrator settings.');
    }

    if (!Array.isArray(params.rawPoints) || params.rawPoints.length < 5) {
      throw new ChromatogramValidationError('At least 5 valid time-response data points are required.');
    }
    if (params.rawPoints.length > 250000) {
      throw new ChromatogramValidationError('Maximum supported chromatogram length is 250,000 points.');
    }

    const sanitizedPoints = params.rawPoints
      .filter((p) => Number.isFinite(p?.t) && Number.isFinite(p?.y))
      .map((p) => ({ t: Number(p.t), y: Number(p.y) }));
    if (sanitizedPoints.length < 5) {
      throw new ChromatogramValidationError('Signal contains fewer than 5 finite numeric points.');
    }

    const now = new Date().toISOString();
    const id = makeId('chr');
    const seq = String(db.analyses.length + 1).padStart(4, '0');
    const analysisCode = `${isSimulation ? 'CSIM' : 'CHR'}-${new Date().getFullYear()}-${seq}`;

    // Preserve raw uploaded file content separately
    const rawContent =
      params.originalFileInfo.rawTextContent ||
      JSON.stringify({ metadata: params.metadata, points: sanitizedPoints.slice(0, 50000) });
    const stored = isSimulation
      ? {
          storagePath: `simulation://${id}`,
          sha256Hash: crypto.createHash('sha256').update(rawContent).digest('hex'),
          sizeBytes: Buffer.byteLength(rawContent, 'utf8'),
        }
      : saveOriginalRawFile(id, params.originalFileInfo.originalFilename, rawContent);

    const originalFile: ChromatogramOriginalFileRef = {
      id: makeId('cfile'),
      originalFilename: sanitizeFilename(params.originalFileInfo.originalFilename),
      mimeType: params.originalFileInfo.mimeType || 'text/plain',
      sizeBytes: stored.sizeBytes,
      sha256Hash: stored.sha256Hash,
      uploadedAt: now,
      uploadedBy: params.actorEmail || params.userId,
      storageBackend: isSimulation ? 'embedded-simulation' : 'local-file-store',
      storagePath: stored.storagePath,
      format: params.originalFileInfo.format,
      timeColumn: params.originalFileInfo.timeColumn || 'time',
      responseColumn: params.originalFileInfo.responseColumn || 'response',
      originalTimeUnit: params.metadata.originalTimeUnit || 'min',
      responseUnit: params.metadata.responseUnit || 'mAU',
    };

    const processingConfig: SignalProcessingConfig = {
      ...structuredClone(DEFAULT_PROCESSING_CONFIG),
      ...(params.processingConfig || {}),
      baseline: {
        ...structuredClone(DEFAULT_PROCESSING_CONFIG.baseline),
        method: db.settings.defaultBaselineMethod,
        ...(params.processingConfig?.baseline || {}),
      },
    };
    const detectionConfig: PeakDetectionConfig = {
      ...structuredClone(DEFAULT_DETECTION_CONFIG),
      sensitivity: db.settings.defaultDetectionSensitivity,
      ...(params.detectionConfig || {}),
    };

    const processed = processChromatogramSignal(sanitizedPoints, processingConfig);
    const detected = detectChromatogramPeaks(
      processed.processedPoints,
      processed.baselinePoints,
      detectionConfig
    );

    const warnings: string[] = [];
    if (isSimulation) {
      warnings.push('EDUCATIONAL SIMULATION — Generated dataset for learning only. Do not use as actual laboratory QC data.');
    }
    if (params.validationReport.nonMonotonicCount > 0) {
      warnings.push(`Raw file contained ${params.validationReport.nonMonotonicCount} non-monotonic time step(s).`);
    }
    if (params.validationReport.duplicateTimes > 0) {
      warnings.push(`Raw file contained ${params.validationReport.duplicateTimes} duplicate retention time(s).`);
    }
    if (detected.peaks.some((p) => p.isOverlapping)) {
      warnings.push('One or more detected peaks overlap adjacent peaks; verify boundaries manually before SST transfer.');
    }

    const totalArea = detected.peaks.reduce((sum, p) => sum + p.peakArea, 0);

    const record: ChromatogramAnalysisRecord = {
      id,
      userId: params.userId,
      analysisCode,
      title: String(params.title || params.metadata.sampleName || 'Untitled Chromatogram').trim().slice(0, 160),
      metadata: params.metadata,
      originalFile,
      rawPointCount: sanitizedPoints.length,
      rawPoints: sanitizedPoints, // Immutable raw signal preserved separately
      processedPoints: processed.processedPoints,
      baselinePoints: processed.baselinePoints,
      currentProcessingVersion: 1,
      processingConfig,
      detectionConfig,
      processingVersions: [
        {
          version: 1,
          createdAt: now,
          createdBy: params.actorEmail || params.userId,
          note: 'Initial import & automated baseline/peak detection',
          processingConfig: structuredClone(processingConfig),
          detectionConfig: structuredClone(detectionConfig),
          noiseEstimate: detected.noiseEstimate,
          baselineNoiseHeight: detected.baselineNoiseHeight,
          peakCount: detected.peaks.length,
          totalArea,
          isAccepted: true,
        },
      ],
      noiseEstimate: detected.noiseEstimate,
      baselineNoiseHeight: detected.baselineNoiseHeight,
      automatedPeaks: structuredClone(detected.peaks),
      peaks: detected.peaks,
      peakEdits: [],
      identifications: [],
      validationReport: params.validationReport,
      reviewStatus: 'Automated - Unreviewed',
      isSimulation,
      isArchived: false,
      warnings,
      createdAt: now,
      updatedAt: now,
    };

    db.analyses.unshift(record);
    appendAudit(db, {
      actorUid: params.userId,
      actorEmail: params.actorEmail,
      action: isSimulation ? 'CREATE_SIMULATION' : 'UPLOAD_CHROMATOGRAM',
      entityType: 'upload',
      entityId: id,
      summary: `${isSimulation ? 'Created simulation' : 'Uploaded'} ${analysisCode} (${sanitizedPoints.length} pts, ${detected.peaks.length} peaks auto-detected).`,
      metadata: {
        filename: originalFile.originalFilename,
        sha256: originalFile.sha256Hash.slice(0, 16),
      },
    });
    writeDb(db);
    return record;
  },

  reprocessAnalysis(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    processingConfig: SignalProcessingConfig;
    detectionConfig: PeakDetectionConfig;
    note?: string;
    metadataPatch?: Partial<ChromatogramMetadata>;
  }): ChromatogramAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === params.id);
    if (idx === -1) throw new ChromatogramNotFoundError('Chromatogram analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== params.actorUid && !params.isAdminOverride) {
      throw new ChromatogramForbiddenError('Only the owner or an authorized reviewer can reprocess this chromatogram.');
    }
    if (!Array.isArray(existing.rawPoints) || existing.rawPoints.length < 5) {
      throw new ChromatogramValidationError('Immutable raw signal is missing; cannot reprocess.');
    }

    // ALWAYS re-derive from immutable rawPoints
    const processed = processChromatogramSignal(existing.rawPoints, params.processingConfig);
    const detected = detectChromatogramPeaks(
      processed.processedPoints,
      processed.baselinePoints,
      params.detectionConfig
    );

    const nextVersion = existing.currentProcessingVersion + 1;
    const now = new Date().toISOString();
    const totalArea = detected.peaks.reduce((sum, p) => sum + p.peakArea, 0);

    const updated: ChromatogramAnalysisRecord = {
      ...existing,
      metadata: params.metadataPatch ? { ...existing.metadata, ...params.metadataPatch } : existing.metadata,
      processedPoints: processed.processedPoints,
      baselinePoints: processed.baselinePoints,
      currentProcessingVersion: nextVersion,
      processingConfig: structuredClone(params.processingConfig),
      detectionConfig: structuredClone(params.detectionConfig),
      processingVersions: [
        ...existing.processingVersions,
        {
          version: nextVersion,
          createdAt: now,
          createdBy: params.actorEmail || params.actorUid,
          note: String(params.note || `Baseline: ${params.processingConfig.baseline.method}, Smoothing: ${params.processingConfig.smoothingMethod}`).slice(0, 240),
          processingConfig: structuredClone(params.processingConfig),
          detectionConfig: structuredClone(params.detectionConfig),
          noiseEstimate: detected.noiseEstimate,
          baselineNoiseHeight: detected.baselineNoiseHeight,
          peakCount: detected.peaks.length,
          totalArea,
          isAccepted: true,
        },
      ],
      noiseEstimate: detected.noiseEstimate,
      baselineNoiseHeight: detected.baselineNoiseHeight,
      automatedPeaks: structuredClone(detected.peaks),
      peaks: detected.peaks,
      reviewStatus: 'Automated - Unreviewed',
      updatedAt: now,
    };

    db.analyses[idx] = updated;
    appendAudit(db, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'REPROCESS_SIGNAL',
      entityType: 'processing',
      entityId: updated.id,
      summary: `Created processing v${nextVersion} for ${updated.analysisCode} (${params.processingConfig.baseline.method}, ${params.processingConfig.smoothingMethod}, ${detected.peaks.length} peaks).`,
    });
    writeDb(db);
    return updated;
  },

  mutatePeaks(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    mutation: PeakMutationAction;
  }): ChromatogramAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === params.id);
    if (idx === -1) throw new ChromatogramNotFoundError('Chromatogram analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== params.actorUid && !params.isAdminOverride) {
      throw new ChromatogramForbiddenError('Only the owner or an authorized reviewer can edit peaks.');
    }

    const processedPoints = existing.processedPoints || existing.rawPoints || [];
    const baselinePoints = existing.baselinePoints || processedPoints.map((p) => ({ t: p.t, y: 0 }));
    const m = params.mutation;
    let nextPeaks = structuredClone(existing.peaks);
    const editLogs: ChromatogramPeakEditLog[] = [];

    if (m.type === 'ADJUST_BOUNDARY') {
      const pIdx = nextPeaks.findIndex((p) => p.id === m.peakId);
      if (pIdx === -1) throw new ChromatogramNotFoundError('Peak not found.');
      const prev = nextPeaks[pIdx];
      const startIdx = Math.max(0, Math.min(processedPoints.length - 3, Math.round(m.startIdx)));
      const endIdx = Math.max(startIdx + 2, Math.min(processedPoints.length - 1, Math.round(m.endIdx)));
      let apexIdx = m.apexIdx !== undefined ? Math.round(m.apexIdx) : prev.apexIdx;
      if (apexIdx <= startIdx || apexIdx >= endIdx) {
        let maxY = -Infinity;
        apexIdx = startIdx + 1;
        for (let i = startIdx; i <= endIdx; i++) {
          const val = processedPoints[i].y - (baselinePoints[i]?.y ?? 0);
          if (val > maxY) {
            maxY = val;
            apexIdx = i;
          }
        }
      }
      const rebuilt = integratePeakRegion({
        id: prev.id,
        label: prev.label,
        processedPoints,
        baselinePoints,
        startIdx,
        apexIdx,
        endIdx,
        baselineNoiseHeight: existing.baselineNoiseHeight,
        source: 'manual',
        customBaselinePoints: m.customBaselinePoints,
        isOverlapping: prev.isOverlapping,
        existingPeak: prev,
      });
      rebuilt.isReviewed = true;
      nextPeaks[pIdx] = rebuilt;
      nextPeaks = recomputeAreaPercentages(nextPeaks);
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: prev.id,
          action: m.customBaselinePoints ? 'BASELINE_ADJUST' : 'BOUNDARY_ADJUST',
          previousValue: { startTimeMin: prev.startTimeMin, endTimeMin: prev.endTimeMin, peakArea: prev.peakArea },
          newValue: { startTimeMin: rebuilt.startTimeMin, endTimeMin: rebuilt.endTimeMin, peakArea: rebuilt.peakArea },
          reason: m.reason,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    } else if (m.type === 'SPLIT') {
      const prev = nextPeaks.find((p) => p.id === m.peakId);
      if (!prev) throw new ChromatogramNotFoundError('Peak to split not found.');
      nextPeaks = splitPeakAtIndex(
        nextPeaks,
        m.peakId,
        Math.round(m.splitIdx),
        processedPoints,
        baselinePoints,
        existing.baselineNoiseHeight
      );
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: m.peakId,
          action: 'SPLIT_PEAK',
          previousValue: { label: prev.label, area: prev.peakArea, start: prev.startTimeMin, end: prev.endTimeMin },
          newValue: { splitIdx: Math.round(m.splitIdx), newPeakCount: nextPeaks.length },
          reason: m.reason,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    } else if (m.type === 'MERGE') {
      nextPeaks = mergeAdjacentPeaks(
        nextPeaks,
        m.peakIdA,
        m.peakIdB,
        processedPoints,
        baselinePoints,
        existing.baselineNoiseHeight
      );
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: `${m.peakIdA}+${m.peakIdB}`,
          action: 'MERGE_PEAKS',
          previousValue: { peakIdA: m.peakIdA, peakIdB: m.peakIdB },
          newValue: { newPeakCount: nextPeaks.length },
          reason: m.reason,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    } else if (m.type === 'ADD_MANUAL') {
      const startIdx = Math.max(0, Math.min(processedPoints.length - 3, Math.round(m.startIdx)));
      const endIdx = Math.max(startIdx + 2, Math.min(processedPoints.length - 1, Math.round(m.endIdx)));
      let apexIdx = startIdx + 1;
      let maxY = -Infinity;
      for (let i = startIdx; i <= endIdx; i++) {
        const val = processedPoints[i].y - (baselinePoints[i]?.y ?? 0);
        if (val > maxY) {
          maxY = val;
          apexIdx = i;
        }
      }
      const id = makeId('mpk');
      const peak = integratePeakRegion({
        id,
        label: m.label?.trim() || `M${nextPeaks.length + 1}`,
        processedPoints,
        baselinePoints,
        startIdx,
        apexIdx,
        endIdx,
        baselineNoiseHeight: existing.baselineNoiseHeight,
        source: 'manual',
      });
      peak.isReviewed = true;
      nextPeaks.push(peak);
      nextPeaks.sort((a, b) => a.startIdx - b.startIdx);
      nextPeaks = recomputeAreaPercentages(nextPeaks);
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: id,
          action: 'ADD_MANUAL_PEAK',
          previousValue: null,
          newValue: { label: peak.label, tR: peak.retentionTimeMin, area: peak.peakArea },
          reason: m.reason,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    } else if (m.type === 'DELETE') {
      const target = nextPeaks.find((p) => p.id === m.peakId);
      if (!target) throw new ChromatogramNotFoundError('Peak not found.');
      nextPeaks = recomputeAreaPercentages(nextPeaks.filter((p) => p.id !== m.peakId));
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: m.peakId,
          action: 'DELETE_PEAK',
          previousValue: { label: target.label, tR: target.retentionTimeMin, area: target.peakArea },
          newValue: null,
          reason: m.reason,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    } else if (m.type === 'UPDATE_META') {
      const pIdx = nextPeaks.findIndex((p) => p.id === m.peakId);
      if (pIdx === -1) throw new ChromatogramNotFoundError('Peak not found.');
      const prev = nextPeaks[pIdx];
      const updatedPeak: DetectedPeak = {
        ...prev,
        label: m.label !== undefined ? m.label.trim().slice(0, 40) : prev.label,
        compoundName: m.compoundName !== undefined ? m.compoundName.trim().slice(0, 120) : prev.compoundName,
        peakType: m.peakType || prev.peakType,
        comments: m.comments !== undefined ? m.comments.trim().slice(0, 600) : prev.comments,
        reviewStatus: m.reviewStatus || prev.reviewStatus,
        isReviewed: m.reviewStatus === 'Approved' || m.reviewStatus === 'Rejected' ? true : prev.isReviewed,
      };
      nextPeaks[pIdx] = updatedPeak;
      const action: ChromatogramPeakEditLog['action'] =
        m.reviewStatus === 'Approved'
          ? 'REVIEW_APPROVE'
          : m.reviewStatus === 'Rejected'
          ? 'REVIEW_REJECT'
          : m.compoundName !== undefined || m.peakType !== undefined
          ? 'IDENTIFY'
          : 'COMMENT';
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: prev.id,
          action,
          previousValue: {
            label: prev.label,
            compoundName: prev.compoundName,
            peakType: prev.peakType,
            reviewStatus: prev.reviewStatus,
          },
          newValue: {
            label: updatedPeak.label,
            compoundName: updatedPeak.compoundName,
            peakType: updatedPeak.peakType,
            reviewStatus: updatedPeak.reviewStatus,
          },
          reason: m.reason,
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    } else if (m.type === 'RESET_TO_AUTO') {
      nextPeaks = structuredClone(existing.automatedPeaks);
      editLogs.push(
        buildPeakEditLog({
          analysisId: existing.id,
          peakId: 'ALL',
          action: 'BOUNDARY_ADJUST',
          previousValue: { peakCount: existing.peaks.length },
          newValue: { peakCount: nextPeaks.length, restoredFrom: 'automatedPeaks' },
          reason: m.reason || 'Reset all peaks to automated snapshot',
          actorUid: params.actorUid,
          actorEmail: params.actorEmail,
          processingVersion: existing.currentProcessingVersion,
        })
      );
    }

    const updated: ChromatogramAnalysisRecord = {
      ...existing,
      peaks: nextPeaks,
      peakEdits: [...editLogs, ...existing.peakEdits],
      updatedAt: new Date().toISOString(),
    };
    db.analyses[idx] = updated;
    appendAudit(db, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: `PEAK_${m.type}`,
      entityType: 'peak',
      entityId: updated.id,
      summary: `${m.type} on ${updated.analysisCode}: ${m.reason || 'Manual update'}`.slice(0, 220),
    });
    writeDb(db);
    return updated;
  },

  identifyPeaks(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    standards: ChromatogramReferenceStandard[];
    referencePeakRtMin?: number | null;
  }): ChromatogramAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === params.id);
    if (idx === -1) throw new ChromatogramNotFoundError('Chromatogram analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== params.actorUid && !params.isAdminOverride) {
      throw new ChromatogramForbiddenError('Permission denied.');
    }
    const identifications = identifyPeaksAgainstStandards(
      existing.peaks,
      params.standards,
      params.referencePeakRtMin
    );
    const updated: ChromatogramAnalysisRecord = {
      ...existing,
      identifications,
      updatedAt: new Date().toISOString(),
    };
    db.analyses[idx] = updated;
    appendAudit(db, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'IDENTIFY_PEAKS',
      entityType: 'comparison',
      entityId: updated.id,
      summary: `Compared ${updated.peaks.length} peaks in ${updated.analysisCode} against ${params.standards.length} reference standard(s).`,
    });
    writeDb(db);
    return updated;
  },

  reviewAnalysis(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    decision: ChromatogramReviewStatus;
    notes?: string;
  }): ChromatogramAnalysisRecord {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === params.id);
    if (idx === -1) throw new ChromatogramNotFoundError('Chromatogram analysis not found.');
    const existing = db.analyses[idx];
    const now = new Date().toISOString();
    const updated: ChromatogramAnalysisRecord = {
      ...existing,
      reviewStatus: params.decision,
      reviewedBy: params.actorEmail || params.actorUid,
      reviewedAt: now,
      updatedAt: now,
    };
    db.analyses[idx] = updated;
    appendAudit(db, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'REVIEW_ANALYSIS',
      entityType: 'analysis',
      entityId: updated.id,
      summary: `Marked ${updated.analysisCode} as "${params.decision}". ${params.notes ? `Note: ${params.notes}` : ''}`.trim(),
    });
    writeDb(db);
    return updated;
  },

  transferToSST(params: {
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    selections: Array<{ chromatogramId: string; peakId: string }>;
    targetMode: 'create' | 'append';
    targetSstAnalysisId?: string;
    newSstTitle?: string;
    productName?: string;
    analyteName?: string;
    methodId?: string;
    notes?: string;
  }): { transfer: ChromatogramSSTTransferRecord; sstAnalysis: any } {
    const db = readDb();
    if (!Array.isArray(params.selections) || params.selections.length === 0) {
      throw new ChromatogramValidationError('Select at least one chromatogram peak to transfer.');
    }

    const injections: SSTInjectionRecord[] = [];
    const sourceIds = new Set<string>();
    const missingFieldWarnings: string[] = [];
    let includedUnreviewed = false;
    let firstMeta: ChromatogramMetadata | null = null;
    let anySimulation = false;

    params.selections.forEach((sel, index) => {
      const chrom = db.analyses.find((a) => a.id === sel.chromatogramId);
      if (!chrom) throw new ChromatogramNotFoundError(`Chromatogram ${sel.chromatogramId} not found.`);
      if (!chrom.isSimulation && chrom.userId !== params.actorUid && !params.isAdminOverride) {
        throw new ChromatogramForbiddenError(`Access denied to ${chrom.analysisCode}.`);
      }
      const peak = chrom.peaks.find((p) => p.id === sel.peakId);
      if (!peak) throw new ChromatogramNotFoundError(`Peak ${sel.peakId} not found in ${chrom.analysisCode}.`);

      sourceIds.add(chrom.id);
      if (!firstMeta) firstMeta = chrom.metadata;
      if (chrom.isSimulation) anySimulation = true;
      if (!peak.isReviewed && chrom.reviewStatus !== 'Reviewed - Accepted') {
        includedUnreviewed = true;
      }

      const missing: string[] = [];
      if (peak.widthBaselineMin === null) missing.push('W (baseline width)');
      if (peak.widthHalfHeightMin === null) missing.push('W0.5 (half-height width)');
      if (peak.leadingEdge5PctMin === null || peak.width5PctMin === null) missing.push('W0.05 / f (tailing)');
      if (!chrom.metadata.holdUpTimeMin || chrom.metadata.holdUpTimeMin <= 0) missing.push('t0 (hold-up time)');
      if (missing.length > 0) {
        missingFieldWarnings.push(`${chrom.analysisCode} / ${peak.label}: missing ${missing.join(', ')}`);
      }

      injections.push({
        id: makeId('inj'),
        injectionNumber: index + 1,
        injectionType: chrom.metadata.dataRole === 'blank' ? 'Blank' : chrom.metadata.dataRole === 'sample' ? 'Sample' : 'SST Replicate',
        vialPosition: '',
        sampleName: `${chrom.metadata.sampleName || chrom.analysisCode} (${peak.label})`,
        injectionVolumeUl: null,
        expectedAnalyte: peak.compoundName || params.analyteName || peak.label,
        retentionTimeMin: Number(peak.retentionTimeMin.toFixed(6)),
        peakArea: Number(peak.peakArea.toFixed(6)),
        peakHeight: Number(peak.peakHeight.toFixed(6)),
        widthBaselineMin: peak.widthBaselineMin,
        widthHalfHeightMin: peak.widthHalfHeightMin,
        width5PctMin: peak.width5PctMin,
        leadingEdge5PctMin: peak.leadingEdge5PctMin,
        noiseHeight: chrom.baselineNoiseHeight > 0 ? chrom.baselineNoiseHeight : null,
        peakLabel: peak.label,
        status: 'Valid',
        notes: `Transferred from Phase 3 ${chrom.analysisCode} (v${chrom.currentProcessingVersion}, SHA256:${chrom.originalFile.sha256Hash.slice(0, 10)}, source:${peak.source}${peak.isReviewed ? ', reviewed' : ', UNREVIEWED'}).`,
      });
    });

    const provenanceNote = `Transferred from Chromatogram Analyzer (${Array.from(sourceIds).length} chromatogram(s), ${injections.length} peak(s)). Never auto-approved; requires manual SST evaluation & review.`;
    let sstAnalysis: any;

    if (params.targetMode === 'append' && params.targetSstAnalysisId) {
      const existingSst = HplcSSTRepository.getAnalysisById(params.targetSstAnalysisId);
      if (!existingSst) throw new ChromatogramNotFoundError('Target SST analysis not found.');
      const mergedInjections = [
        ...existingSst.injections,
        ...injections.map((inj, i) => ({
          ...inj,
          injectionNumber: existingSst.injections.length + i + 1,
        })),
      ];
      sstAnalysis = HplcSSTRepository.updateAnalysis(
        existingSst.id,
        {
          injections: mergedInjections,
          deviationsAndObservations: [existingSst.deviationsAndObservations, provenanceNote]
            .filter(Boolean)
            .join('\n'),
        },
        params.actorUid,
        params.actorEmail,
        params.isAdminOverride
      );
    } else {
      const meta = firstMeta as ChromatogramMetadata | null;
      const defaultInstrument: SSTInstrumentConfig = {
        manufacturer: '',
        model: '',
        instrumentId: meta?.instrumentId || 'TRANSFERRED-LC',
        detectorType: meta?.detectorType || 'UV',
        columnManufacturer: '',
        columnName: '',
        stationaryPhase: '',
        columnLengthMm: null,
        internalDiameterMm: null,
        particleSizeUm: null,
        mobilePhase: '',
        flowRateMlMin: null,
        columnTempC: null,
        detectionWavelengthNm: null,
        injectionVolumeUl: null,
        runTimeMin: null,
        elutionMode: 'isocratic',
        diluent: '',
        holdUpTimeMin: meta?.holdUpTimeMin ?? null,
      };
      const transferProvHash = crypto
        .createHash('sha256')
        .update(JSON.stringify({ sourceIds: Array.from(sourceIds), count: injections.length }))
        .digest('hex');
      sstAnalysis = HplcSSTRepository.createAnalysis(params.actorUid, params.actorEmail, {
        title:
          params.newSstTitle?.trim() ||
          `SST Transfer — ${params.analyteName || meta?.sampleName || 'Chromatogram Peaks'}`,
        productName: params.productName?.trim() || '',
        analyteName: params.analyteName?.trim() || '',
        methodId: params.methodId?.trim() || meta?.methodId || 'CUSTOM',
        analysisType: anySimulation ? 'simulation' : 'uploaded',
        instrumentConfig: defaultInstrument,
        injections,
        provenance: [
          {
            originalFilename: `phase3_transfer_${Array.from(sourceIds).join('_').slice(0, 60)}.json`,
            importedAt: new Date().toISOString(),
            source: anySimulation ? 'simulation' : 'connector',
            dataFormat: 'phase3-chromatogram-transfer',
            importedBy: params.actorEmail || params.actorUid,
            sha256Hash: transferProvHash,
            rowCount: injections.length,
            immutableRawSnapshot: {
              sourceChromatogramIds: Array.from(sourceIds),
              note: provenanceNote,
            },
          },
        ],
        deviationsAndObservations: [params.notes || '', includedUnreviewed ? 'WARNING: Includes unreviewed peaks from Chromatogram Analyzer.' : '']
          .filter(Boolean)
          .join('\n'),
      });
    }

    const transfer: ChromatogramSSTTransferRecord = {
      id: makeId('cxfer'),
      createdAt: new Date().toISOString(),
      transferredBy: params.actorEmail || params.actorUid,
      targetSstAnalysisId: sstAnalysis.id,
      targetSstAnalysisCode: sstAnalysis.analysisCode,
      sourceChromatogramIds: Array.from(sourceIds),
      transferredInjectionCount: injections.length,
      includedUnreviewed,
      missingFieldWarnings,
      notes: String(params.notes || ''),
    };

    db.sstTransfers.unshift(transfer);
    appendAudit(db, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'SST_TRANSFER',
      entityType: 'sst-transfer',
      entityId: transfer.id,
      summary: `Transferred ${injections.length} peak(s) to Phase 2 SST ${sstAnalysis.analysisCode}${includedUnreviewed ? ' (includes unreviewed peaks)' : ''}.`,
    });
    writeDb(db);
    return { transfer, sstAnalysis };
  },

  deleteOrArchiveAnalysis(params: {
    id: string;
    actorUid: string;
    actorEmail: string;
    isAdminOverride: boolean;
    hardDelete?: boolean;
  }): void {
    const db = readDb();
    const idx = db.analyses.findIndex((a) => a.id === params.id);
    if (idx === -1) throw new ChromatogramNotFoundError('Chromatogram analysis not found.');
    const existing = db.analyses[idx];
    if (existing.userId !== params.actorUid && !params.isAdminOverride) {
      throw new ChromatogramForbiddenError('Only the owner or an administrator can remove this analysis.');
    }
    if (params.hardDelete && params.isAdminOverride) {
      db.analyses.splice(idx, 1);
    } else {
      db.analyses[idx] = { ...existing, isArchived: true, updatedAt: new Date().toISOString() };
    }
    appendAudit(db, {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.hardDelete && params.isAdminOverride ? 'DELETE_ANALYSIS' : 'ARCHIVE_ANALYSIS',
      entityType: 'analysis',
      entityId: existing.id,
      summary: `${params.hardDelete && params.isAdminOverride ? 'Deleted' : 'Archived'} chromatogram ${existing.analysisCode}.`,
    });
    writeDb(db);
  },
};

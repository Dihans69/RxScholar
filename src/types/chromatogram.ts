/**
 * RXScholar – Phase 3: Advanced Chromatogram Analyzer & Peak Integration Engine Types
 * Designed for deterministic signal processing, raw-data immutability, versioned
 * peak integration & manual edits, standard comparisons, and direct Phase 2 HPLC SST transfer.
 */

export type ChromatogramSectionId =
  | 'overview'
  | 'new-analysis'
  | 'upload'
  | 'viewer'
  | 'peak-detection'
  | 'peak-integration'
  | 'manual-integration'
  | 'peak-identification'
  | 'baseline'
  | 'signal-processing'
  | 'comparison'
  | 'overlay'
  | 'peak-parameters'
  | 'sst-transfer'
  | 'history'
  | 'reports'
  | 'learning';

export type ChromatogramDataRole = 'standard' | 'sample' | 'blank' | 'qc' | 'simulation';
export type ChromatogramTimeUnit = 'min' | 's';
export type ChromatogramReviewStatus =
  | 'Draft'
  | 'Automated - Unreviewed'
  | 'Pending Review'
  | 'Reviewed - Accepted'
  | 'Reviewed - Returned'
  | 'Rejected';

export type BaselineMethod =
  | 'straight-line'
  | 'local'
  | 'polynomial'
  | 'rolling-minimum'
  | 'asls'
  | 'manual';

export type SmoothingMethod = 'none' | 'moving-average' | 'savitzky-golay';
export type NormalizationMethod = 'none' | 'max-peak' | 'min-max' | 'percent-height';
export type DetectionSensitivity = 'low' | 'medium' | 'high' | 'custom';
export type PeakMatchLabel =
  | 'Possible match'
  | 'Outside selected tolerance'
  | 'Unidentified peak'
  | 'Manual review required';

export interface SignalPoint {
  t: number; // Always stored internally in minutes
  y: number; // Detector response
}

export interface ChromatogramMetadata {
  sampleName: string;
  dataRole: ChromatogramDataRole;
  detectorType: string;
  signalChannel: string;
  instrumentId: string;
  methodId: string;
  injectionId: string;
  acquisitionDate: string;
  dataSource: string; // e.g., 'CSV Upload', 'XLSX Upload', 'Educational Simulation'
  originalTimeUnit: ChromatogramTimeUnit;
  responseUnit: string;
  holdUpTimeMin: number | null; // Optional t0 — never fabricated
  concentrationUgMl?: number | null;
  referenceStandardBatch?: string;
  referenceStandardPurityPct?: number | null;
  notes?: string;
}

export interface ChromatogramValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  rowIndices?: number[];
  count?: number;
}

export interface ChromatogramValidationReport {
  isValid: boolean;
  totalRows: number;
  validPoints: number;
  missingValues: number;
  invalidNumbers: number;
  duplicateTimes: number;
  nonMonotonicCount: number;
  abnormalGaps: number;
  medianStep: number | null;
  minTime: number | null;
  maxTime: number | null;
  minResponse: number | null;
  maxResponse: number | null;
  issues: ChromatogramValidationIssue[];
}

export interface ChromatogramOriginalFileRef {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  uploadedAt: string;
  uploadedBy: string;
  storageBackend: 'local-file-store' | 'firebase-storage' | 'embedded-simulation';
  storagePath: string;
  format: 'csv' | 'xlsx' | 'txt' | 'json' | 'simulation';
  timeColumn: string;
  responseColumn: string;
  originalTimeUnit: ChromatogramTimeUnit;
  responseUnit: string;
}

export interface BaselineConfig {
  method: BaselineMethod;
  polynomialDegree: number; // 1..4
  rollingWindow: number; // points
  aslsLambda: number; // smoothness parameter e.g. 1e4..1e7
  aslsP: number; // asymmetry parameter e.g. 0.001..0.1
  manualAnchors: Array<{ t: number; y: number }>;
}

export interface SignalProcessingConfig {
  smoothingMethod: SmoothingMethod;
  smoothingWindow: number; // odd integer >= 3
  polyOrder: number; // 2 or 3 for Savitzky-Golay
  normalization: NormalizationMethod;
  baseline: BaselineConfig;
}

export interface PeakDetectionConfig {
  sensitivity: DetectionSensitivity;
  minHeight: number | null; // null = auto from noise
  minArea: number;
  minProminence: number | null; // null = auto from noise
  minWidthMin: number;
  minDistanceMin: number;
  noiseThresholdMultiplier: number; // SNR threshold
  rtWindowMin: number | null;
  rtWindowMax: number | null;
  enableOverlapSeparation: boolean;
}

export interface DetectedPeak {
  id: string;
  label: string;
  compoundName: string;
  peakType: 'Analyte' | 'Impurity' | 'Unknown' | 'Solvent' | 'Reference';
  source: 'automated' | 'manual' | 'split' | 'merged';
  isReviewed: boolean;
  reviewStatus: 'Pending' | 'Approved' | 'Rejected';
  startIdx: number;
  apexIdx: number;
  endIdx: number;
  startTimeMin: number;
  retentionTimeMin: number; // tR at apex
  endTimeMin: number;
  apexResponse: number; // Raw/processed signal at apex
  baselineAtApex: number;
  peakHeight: number; // H = apexResponse - baselineAtApex
  peakArea: number; // Trapezoidal integration above baseline
  areaPercent: number; // Relative % of integrated area
  // Strictly separated width conventions — NEVER substituted for each other
  widthBaselineMin: number | null; // W (tangent or baseline intercept when cleanly resolved)
  widthHalfHeightMin: number | null; // W0.5
  width5PctMin: number | null; // W0.05
  leadingEdge5PctMin: number | null; // f at 5% peak height
  trailingEdge5PctMin: number | null; // b at 5% peak height
  baselinePoints: Array<{ t: number; y: number }>;
  isOverlapping: boolean;
  isAsymmetric: boolean;
  uncertainMeasurements: string[]; // Flags instead of inventing numbers
  signalToNoise: number | null;
  prominence: number;
  comments: string;
}

export interface PeakParameterCalculation {
  peakId: string;
  peakLabel: string;
  parameterKey:
    | 'retention_time'
    | 'peak_height'
    | 'peak_area'
    | 'plates_baseline'
    | 'plates_half_height'
    | 'resolution_baseline'
    | 'resolution_half_height'
    | 'tailing_factor'
    | 'retention_factor'
    | 'selectivity'
    | 'signal_to_noise';
  parameterName: string;
  available: boolean;
  value: number | null;
  formattedValue: string;
  unit: string;
  convention: string;
  formula: string;
  inputsSummary: string;
  substitutedExpression: string;
  warnings: string[];
  status: 'CALCULATED' | 'MISSING DATA' | 'UNCERTAIN' | 'INVALID';
}

export interface ChromatogramProcessingVersion {
  version: number;
  createdAt: string;
  createdBy: string;
  note: string;
  processingConfig: SignalProcessingConfig;
  detectionConfig: PeakDetectionConfig;
  noiseEstimate: number;
  baselineNoiseHeight: number;
  peakCount: number;
  totalArea: number;
  isAccepted: boolean;
}

export interface ChromatogramPeakEditLog {
  id: string;
  analysisId: string;
  peakId: string;
  action:
    | 'BOUNDARY_ADJUST'
    | 'BASELINE_ADJUST'
    | 'SPLIT_PEAK'
    | 'MERGE_PEAKS'
    | 'IDENTIFY'
    | 'REVIEW_APPROVE'
    | 'REVIEW_REJECT'
    | 'ADD_MANUAL_PEAK'
    | 'DELETE_PEAK'
    | 'COMMENT';
  previousValue: unknown;
  newValue: unknown;
  reason: string;
  actorUid: string;
  actorEmail: string;
  timestamp: string;
  processingVersion: number;
}

export interface ChromatogramPeakIdentification {
  peakId: string;
  peakLabel: string;
  observedRtMin: number;
  observedArea: number;
  observedHeight: number;
  observedWidthMin: number | null;
  expectedStandardName: string;
  expectedRtMin: number | null;
  toleranceMin: number;
  rtDeltaMin: number | null;
  relativeRt: number | null;
  matchLabel: PeakMatchLabel;
  notes: string;
}

export interface ChromatogramReferenceStandard {
  id: string;
  name: string;
  batch: string;
  expectedRtMin: number;
  rtToleranceMin: number;
  concentrationUgMl: number | null;
  purityPercent: number | null;
  sourceChromatogramId?: string;
}

export interface ChromatogramSSTTransferRecord {
  id: string;
  createdAt: string;
  transferredBy: string;
  targetSstAnalysisId: string;
  targetSstAnalysisCode: string;
  sourceChromatogramIds: string[];
  transferredInjectionCount: number;
  includedUnreviewed: boolean;
  missingFieldWarnings: string[];
  notes: string;
}

export interface ChromatogramAuditLogEntry {
  id: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType:
    | 'analysis'
    | 'upload'
    | 'processing'
    | 'peak'
    | 'comparison'
    | 'sst-transfer'
    | 'report'
    | 'settings';
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface ChromatogramAnalysisRecord {
  id: string;
  userId: string;
  analysisCode: string;
  title: string;
  metadata: ChromatogramMetadata;
  originalFile: ChromatogramOriginalFileRef;
  // Raw points are preserved separately on server & never mutated
  rawPointCount: number;
  rawPoints?: SignalPoint[]; // Optional on list response, hydrated on detail fetch
  processedPoints?: SignalPoint[];
  baselinePoints?: SignalPoint[];
  currentProcessingVersion: number;
  processingConfig: SignalProcessingConfig;
  detectionConfig: PeakDetectionConfig;
  processingVersions: ChromatogramProcessingVersion[];
  noiseEstimate: number;
  baselineNoiseHeight: number;
  automatedPeaks: DetectedPeak[]; // Immutable snapshot from last auto-detection
  peaks: DetectedPeak[]; // Active working peaks (auto + manual edits)
  peakEdits: ChromatogramPeakEditLog[];
  identifications: ChromatogramPeakIdentification[];
  validationReport: ChromatogramValidationReport;
  reviewStatus: ChromatogramReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  isSimulation: boolean;
  isArchived: boolean;
  warnings: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChromatogramSettings {
  enabled: boolean;
  maxFileSizeMb: number;
  supportedExtensions: string[];
  defaultTimeUnit: ChromatogramTimeUnit;
  defaultDetectionSensitivity: DetectionSensitivity;
  defaultBaselineMethod: BaselineMethod;
  allowEducationalSimulations: boolean;
  allowRawAiDataTransmission: boolean;
  aiEnabled: boolean;
  aiDailyLimitFree: number;
  aiDailyLimitPro: number;
  aiSystemPromptOverride?: string;
  reportFooterDisclaimer: string;
  updatedAt: string;
}

export interface ChromatogramDashboardStats {
  totalChromatograms: number;
  totalPeaksDetected: number;
  awaitingReview: number;
  completedAnalyses: number;
  sstTransfersCreated: number;
  simulationCount: number;
}

export interface ChromatogramBootstrapPayload {
  analyses: ChromatogramAnalysisRecord[];
  sstTransfers: ChromatogramSSTTransferRecord[];
  auditLogs: ChromatogramAuditLogEntry[];
  settings: ChromatogramSettings;
  stats: ChromatogramDashboardStats;
}

export type ChromatogramAITaskType =
  | 'explain_pattern'
  | 'explain_parameters'
  | 'integration_issues'
  | 'baseline_issues'
  | 'troubleshooting'
  | 'compare_std_sample'
  | 'peak_overlap'
  | 'summary'
  | 'sst_explanation';

export interface ChromatogramAIResponse {
  answer: string;
  keyObservations: string[];
  limitations: string[];
  source: 'gemini' | 'structured-reference';
  disclaimer: string;
  model?: string;
}

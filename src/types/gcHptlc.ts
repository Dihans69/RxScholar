/**
 * RXScholar – Phase 4: Advanced GC & HPTLC Analysis, Chromatography & SST Types
 * Separate, technique-specific data structures reusing Phase 1 formatting, Phase 2 SST
 * evaluation conventions, and Phase 3 signal/peak processing primitives.
 */

import type {
  ChromatogramMetadata,
  ChromatogramValidationReport,
  DetectedPeak,
  PeakDetectionConfig,
  SignalPoint,
  SignalProcessingConfig,
} from './chromatogram';

// ---------------------------------------------------------------------------
// Shared Navigation, Status & Criteria Types
// ---------------------------------------------------------------------------

export type Phase4SectionId =
  | 'overview'
  | 'gc-analysis'
  | 'gc-methods'
  | 'gc-injections'
  | 'gc-viewer'
  | 'gc-sst'
  | 'hptlc-analysis'
  | 'hptlc-methods'
  | 'hptlc-plate-viewer'
  | 'hptlc-densitometry'
  | 'hptlc-sst'
  | 'comparison'
  | 'data-management'
  | 'history'
  | 'reports'
  | 'learning'
  | 'troubleshooting';

export type ApprovalStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Archived';
export type SuiteEvalStatus =
  | 'PASS'
  | 'FAIL'
  | 'NOT EVALUATED'
  | 'INSUFFICIENT DATA'
  | 'MANUAL REVIEW'
  | 'PENDING APPROVAL';

export type ReviewStatus =
  | 'Not Submitted'
  | 'Pending Review'
  | 'Reviewed - Accepted'
  | 'Reviewed - Returned'
  | 'Rejected';

export type CriterionOperator = 'gte' | 'lte' | 'gt' | 'lt' | 'between' | 'eq';

export interface CalibrationPoint {
  id: string;
  levelLabel: string;
  concentration: number;
  unit: string;
  response: number; // peak area or height (or ratio for internal standard)
  internalStdResponse?: number | null;
  internalStdConc?: number | null;
  included: boolean;
}

export interface CalibrationResult {
  mode: 'external' | 'internal';
  regressionType: 'linear' | 'weighted-1x' | 'weighted-1x2' | 'single-point';
  equation: string;
  slope: number | null;
  intercept: number | null;
  correlationR: number | null;
  rSquared: number | null;
  minConc: number | null;
  maxConc: number | null;
  pointCount: number;
  residuals: Array<{
    pointId: string;
    levelLabel: string;
    x: number;
    observedY: number;
    predictedY: number;
    residual: number;
    percentError: number | null;
    backCalcConc: number | null;
  }>;
  warnings: string[];
  calculationSteps: string[];
}

export interface QuantitativeSampleResult {
  sampleLabel: string;
  sampleResponse: number;
  internalStdResponse?: number | null;
  internalStdConc?: number | null;
  dilutionFactor: number;
  rawCalculatedConc: number | null;
  dilutionCorrectedConc: number | null;
  unit: string;
  responseFactor: number | null;
  withinCalibrationRange: boolean;
  recoveryPercent: number | null; // only when theoretical/spiked conc supplied
  warnings: string[];
  calculationSteps: string[];
}

export interface Phase4AuditLogEntry {
  id: string;
  domain: 'gc' | 'hptlc' | 'settings';
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Gas Chromatography (GC) Types
// ---------------------------------------------------------------------------

export type GCDetectorType = 'FID' | 'TCD' | 'ECD' | 'NPD' | 'GC-MS' | 'Other';
export type GCInjectionMode = 'split' | 'splitless' | 'on-column' | 'headspace' | 'manual';
export type GCColumnType = 'capillary' | 'packed';
export type GCCarrierGas = 'Helium' | 'Nitrogen' | 'Hydrogen' | 'Argon' | 'Other';

export interface GCOvenRampStep {
  id: string;
  rateCPerMin: number;
  targetTempC: number;
  holdTimeMin: number;
}

export interface GCMethodRecord {
  id: string;
  methodId: string;
  methodName: string;
  version: string;
  purpose: string;
  sampleType: string;
  instrumentManufacturer: string;
  instrumentModel: string;
  instrumentId: string;
  detectorType: GCDetectorType;
  columnManufacturer: string;
  columnId: string;
  columnType: GCColumnType;
  stationaryPhase: string;
  columnLengthM: number | null;
  internalDiameterMm: number | null;
  filmThicknessUm: number | null;
  carrierGas: GCCarrierGas;
  carrierMode: 'constant-flow' | 'constant-pressure';
  carrierFlowMlMin: number | null;
  carrierPressurePsi: number | null;
  injectorTempC: number | null;
  detectorTempC: number | null;
  initialOvenTempC: number | null;
  initialHoldMin: number | null;
  temperatureProgram: GCOvenRampStep[];
  injectionMode: GCInjectionMode;
  injectionVolumeUl: number | null;
  splitRatio: string; // e.g. '20:1'
  runTimeMin: number | null;
  solventDelayMin: number | null;
  dataAcquisitionHz: number | null;
  referenceSource: string;
  notes: string;
  isEducationalExample: boolean;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type GCInjectionRole =
  | 'Blank'
  | 'Standard'
  | 'Replicate Standard'
  | 'Sample'
  | 'Replicate Sample'
  | 'Bracketing Standard'
  | 'Control Sample'
  | 'Wash'
  | 'Equilibration';

export interface GCInjectionRow {
  id: string;
  order: number;
  role: GCInjectionRole;
  sampleId: string;
  vialPosition: string;
  injectionVolumeUl: number | null;
  methodId: string;
  linkedChromatogramId?: string;
  notes: string;
}

export interface GCInjectionSequenceRecord {
  id: string;
  userId: string;
  name: string;
  methodDocId: string;
  methodCode: string;
  injections: GCInjectionRow[];
  createdAt: string;
  updatedAt: string;
}

export interface GCChromatogramRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  methodDocId?: string;
  methodCode: string;
  gcMetadata: {
    detectorType: GCDetectorType;
    carrierGas: GCCarrierGas;
    columnSummary: string;
    ovenProgramSummary: string;
    injectionMode: GCInjectionMode;
    splitRatio: string;
    injectorTempC: number | null;
    detectorTempC: number | null;
    injectionId: string;
    sampleId: string;
  };
  baseMetadata: ChromatogramMetadata;
  originalFilename: string;
  sha256Hash: string;
  format: 'csv' | 'xlsx' | 'txt' | 'json' | 'simulation';
  storagePath: string;
  rawPointCount: number;
  rawPoints?: SignalPoint[];
  processedPoints?: SignalPoint[];
  baselinePoints?: SignalPoint[];
  processingConfig: SignalProcessingConfig;
  detectionConfig: PeakDetectionConfig;
  processingVersion: number;
  noiseEstimate: number;
  baselineNoiseHeight: number;
  peaks: DetectedPeak[];
  validationReport: ChromatogramValidationReport;
  isSimulation: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GCSSTCriterion {
  id: string;
  methodDocId: string;
  methodVersion: string;
  parameter:
    | 'retention_time'
    | 'rt_rsd_pct'
    | 'area_rsd_pct'
    | 'height_rsd_pct'
    | 'resolution_baseline'
    | 'resolution_half_height'
    | 'plates_baseline'
    | 'plates_half_height'
    | 'tailing_factor'
    | 'signal_to_noise'
    | 'relative_retention';
  label: string;
  convention: string;
  operator: CriterionOperator;
  limitMin: number | null;
  limitMax: number | null;
  unit: string;
  requiredReplicates: number | null;
  referenceSource: string;
  effectiveDate: string;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
}

export interface GCSSTResultItem {
  criterionId: string;
  parameter: string;
  label: string;
  convention: string;
  observedValue: number | null;
  formattedValue: string;
  limitText: string;
  unit: string;
  replicateCount: number;
  status: SuiteEvalStatus;
  reason: string;
}

export interface GCSSTAnalysisRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  methodDocId: string;
  methodCode: string;
  methodVersion: string;
  chromatogramIds: string[];
  analytePeakLabel: string;
  analysisType: 'actual' | 'uploaded' | 'simulation';
  isLocked: boolean;
  criterionSnapshot: GCSSTCriterion[];
  computedMetrics: Record<string, number | null>;
  results: GCSSTResultItem[];
  overallStatus: SuiteEvalStatus;
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  disclaimer: string;
  createdAt: string;
  updatedAt: string;
}

export interface GCCalibrationRecord {
  id: string;
  userId: string;
  title: string;
  methodDocId?: string;
  analyteName: string;
  unit: string;
  mode: 'external' | 'internal';
  regressionType: CalibrationResult['regressionType'];
  points: CalibrationPoint[];
  result: CalibrationResult;
  samples: QuantitativeSampleResult[];
  isSimulation: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// High-Performance Thin-Layer Chromatography (HPTLC) Types
// ---------------------------------------------------------------------------

export type HPTLCVisualizationMode = 'UV-254' | 'UV-366' | 'Visible' | 'Derivatized';
export type HPTLCSpotSource = 'user-marked' | 'auto-detected' | 'ai-suggested' | 'manually-confirmed';

export interface HPTLCMethodRecord {
  id: string;
  methodId: string;
  methodName: string;
  version: string;
  sampleType: string;
  stationaryPhase: string;
  plateManufacturer: string;
  plateType: string;
  plateDimensionsMm: string; // e.g. '200 x 100 mm'
  mobilePhaseComposition: string;
  chamberType: string;
  chamberSaturationMin: number | null;
  developmentDistanceMm: number | null;
  applicationVolumeUl: number | null;
  bandWidthMm: number | null;
  applicationPositionMm: number | null;
  dryingConditions: string;
  derivatizationReagent: string;
  detectionWavelengthNm: number | null;
  scanningMode: 'absorbance' | 'fluorescence' | 'visible' | 'reflectance';
  scanningSpeedMmS: number | null;
  densitometerConfig: string;
  referenceStandard: string;
  analysisWavelengthNm: number | null;
  referenceSource: string;
  notes: string;
  isEducationalExample: boolean;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HPTLCTrack {
  id: string;
  trackNumber: number;
  label: string;
  role: 'standard' | 'sample' | 'blank' | 'qc' | 'simulation';
  xPercent: number; // Normalized 0..100 horizontal position on plate image
  sampleName: string;
  applicationVolumeUl: number | null;
  notes: string;
}

export interface HPTLCSpot {
  id: string;
  trackId: string;
  label: string;
  yPercent: number; // Normalized 0..100 vertical center from top of image
  radiusPercent: number;
  compoundGuess: string;
  source: HPTLCSpotSource;
  colorHint: string;
  // Explicit migration distances (cm) computed from origin/front or directly entered
  distanceFromOriginCm: number | null;
  solventFrontDistanceCm: number | null;
  rfValue: number | null;
  rfStatus: 'CALCULATED' | 'INVALID' | 'MISSING DATA';
  rfWarning: string;
  notes: string;
}

export interface HPTLCPlateRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  methodDocId?: string;
  methodCode: string;
  visualizationMode: HPTLCVisualizationMode;
  originalFilename: string;
  mimeType: string;
  sha256Hash: string;
  storagePath: string;
  // Original image preserved separately; visual adjustments stored non-destructively
  imageDataUrl?: string; // Hydrated on detail fetch / capped size
  viewSettings: {
    rotationDeg: number;
    brightness: number; // 100 = neutral
    contrast: number; // 100 = neutral
    crop: { x: number; y: number; w: number; h: number } | null;
  };
  originLineYPercent: number | null; // 0..100 from top (larger Y is bottom)
  solventFrontYPercent: number | null; // 0..100 from top (smaller Y is top)
  physicalDevelopmentDistanceCm: number | null; // e.g. 8.0 cm
  tracks: HPTLCTrack[];
  spots: HPTLCSpot[];
  isSimulation: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HPTLCDensitogramRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  plateId?: string;
  trackLabel: string;
  sampleId: string;
  standardId: string;
  role: 'standard' | 'sample' | 'blank' | 'qc' | 'simulation';
  wavelengthNm: number | null;
  responseMode: 'absorbance' | 'reflectance' | 'fluorescence';
  originalFilename: string;
  sha256Hash: string;
  format: 'csv' | 'xlsx' | 'txt' | 'json' | 'simulation';
  storagePath: string;
  xAxisType: 'rf' | 'distance-mm';
  rawPointCount: number;
  rawPoints?: SignalPoint[]; // t stores Rf or migration distance (mm)
  processedPoints?: SignalPoint[];
  baselinePoints?: SignalPoint[];
  processingConfig: SignalProcessingConfig;
  detectionConfig: PeakDetectionConfig;
  peaks: DetectedPeak[];
  validationReport: ChromatogramValidationReport;
  isSimulation: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type HPTLCSuitabilityCategory =
  | 'instrument'
  | 'plate-development'
  | 'method-suitability'
  | 'calibration';

export interface HPTLCSSTCriterion {
  id: string;
  methodDocId: string;
  methodVersion: string;
  category: HPTLCSuitabilityCategory;
  parameter:
    | 'rf_repeatability_sd'
    | 'rf_range_check'
    | 'band_uniformity_cv'
    | 'peak_area_rsd_pct'
    | 'peak_resolution'
    | 'calibration_r2'
    | 'spot_position_delta';
  label: string;
  operator: CriterionOperator;
  limitMin: number | null;
  limitMax: number | null;
  unit: string;
  referenceSource: string;
  effectiveDate: string;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
}

export interface HPTLCSSTAnalysisRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  methodDocId: string;
  methodCode: string;
  methodVersion: string;
  plateIds: string[];
  densitogramIds: string[];
  analysisType: 'actual' | 'uploaded' | 'simulation';
  isLocked: boolean;
  criterionSnapshot: HPTLCSSTCriterion[];
  computedMetrics: Record<string, number | null>;
  results: Array<GCSSTResultItem & { category: HPTLCSuitabilityCategory }>;
  overallStatus: SuiteEvalStatus;
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  disclaimer: string;
  createdAt: string;
  updatedAt: string;
}

export interface HPTLCCalibrationRecord {
  id: string;
  userId: string;
  title: string;
  methodDocId?: string;
  analyteName: string;
  unit: string;
  responseBasis: 'peak_area' | 'peak_height';
  points: CalibrationPoint[];
  result: CalibrationResult;
  samples: QuantitativeSampleResult[];
  isSimulation: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Settings, Bootstrap & AI Types
// ---------------------------------------------------------------------------

export interface Phase4Settings {
  gcEnabled: boolean;
  hptlcEnabled: boolean;
  allowEducationalExamples: boolean;
  supportedChromFormats: string[];
  supportedImageFormats: string[];
  maxFileSizeMb: number;
  defaultGcBaselineMethod: SignalProcessingConfig['baseline']['method'];
  defaultHptlcBaselineMethod: SignalProcessingConfig['baseline']['method'];
  aiEnabled: boolean;
  aiDailyLimitFree: number;
  aiDailyLimitPro: number;
  aiSystemPromptGc: string;
  aiSystemPromptHptlc: string;
  reportDisclaimer: string;
  updatedAt: string;
}

export interface Phase4DashboardStats {
  gcMethodsCount: number;
  gcSequencesCount: number;
  gcChromatogramsCount: number;
  gcSstCount: number;
  gcCalibrationsCount: number;
  hptlcMethodsCount: number;
  hptlcPlatesCount: number;
  hptlcDensitogramsCount: number;
  hptlcSstCount: number;
  hptlcCalibrationsCount: number;
  simulationCount: number;
}

export interface Phase4BootstrapPayload {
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
  stats: Phase4DashboardStats;
}

export type Phase4AITaskType =
  | 'gc_method_interpretation'
  | 'gc_carrier_column'
  | 'gc_peak_shape'
  | 'gc_troubleshooting'
  | 'gc_sst_explanation'
  | 'gc_calibration'
  | 'hptlc_plate_education'
  | 'hptlc_rf_explanation'
  | 'hptlc_mobile_phase'
  | 'hptlc_densitogram'
  | 'hptlc_troubleshooting'
  | 'hptlc_quantitation';

export interface Phase4AIResponse {
  answer: string;
  evidenceSummary: string[];
  limitations: string[];
  source: 'gemini' | 'structured-reference';
  model?: string;
  disclaimer: string;
}

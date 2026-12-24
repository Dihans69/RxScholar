/**
 * RXScholar – Phase 2: Advanced HPLC System Suitability Testing (SST) Types
 * Designed for deterministic QC calculation, method-specific criteria versioning,
 * strict provenance separation (actual / uploaded / educational simulation),
 * and full auditability.
 */

export type SSTSectionId =
  | 'overview'
  | 'new-analysis'
  | 'methods'
  | 'injections'
  | 'calculator'
  | 'parameters'
  | 'criteria'
  | 'evaluation'
  | 'history'
  | 'reports'
  | 'troubleshooting'
  | 'learning';

export type SSTAnalysisType = 'actual' | 'uploaded' | 'simulation';

export type SSTOverallStatus = 'PASS' | 'FAIL' | 'INCOMPLETE' | 'PENDING REVIEW';

export type SSTReviewStatus = 'Not Submitted' | 'Pending Review' | 'Reviewed - Accepted' | 'Reviewed - Returned' | 'Rejected';

export type SSTParameterStatus =
  | 'PASS'
  | 'FAIL'
  | 'NOT EVALUATED'
  | 'INSUFFICIENT DATA'
  | 'MANUAL REVIEW';

export type SSTApprovalStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Superseded' | 'Archived';

export type SSTWidthConvention = 'baseline' | 'half-height';
export type SSTTailingConvention = 'usp-5pct';
export type SSTComparisonOperator = '<' | '<=' | '>' | '>=' | 'range' | 'custom';
export type SSTCriterionSourceType = 'method-specific' | 'pharmacopoeial' | 'validated-procedure' | 'educational-example';

export type SSTParameterKey =
  | 'area_rsd'
  | 'rt_rsd'
  | 'height_rsd'
  | 'resolution'
  | 'plates'
  | 'tailing_factor'
  | 'retention_factor'
  | 'selectivity'
  | 'rt_diff'
  | 'relative_retention'
  | 'area_ratio'
  | 'height_ratio'
  | 'plate_height'
  | 'signal_to_noise';

export interface SSTInstrumentConfig {
  id?: string;
  label?: string;
  manufacturer: string;
  model: string;
  instrumentId: string;
  detectorType: string;
  columnManufacturer: string;
  columnName: string;
  stationaryPhase: string;
  columnLengthMm: number | null;
  internalDiameterMm: number | null;
  particleSizeUm: number | null;
  mobilePhase: string;
  flowRateMlMin: number | null;
  columnTempC: number | null;
  detectionWavelengthNm: number | null;
  injectionVolumeUl: number | null;
  runTimeMin: number | null;
  elutionMode: 'isocratic' | 'gradient';
  diluent: string;
  holdUpTimeMin: number | null; // t0, optional — never fabricated if missing
}

export interface SSTStandardPreparation {
  referenceStandardName: string;
  batchOrLot: string;
  purityPercent: number | null; // Never silently assumed to be 100%
  weightMg: number | null;
  finalVolumeMl: number | null;
  dilutionFactor: number | null; // >= 1
  calculatedConcUgMl: number | null; // Potency-corrected concentration (µg/mL)
  calculatedConcMgMl: number | null;
  solventOrDiluent: string;
  preparationDate: string;
  expiryOrValidity: string;
  validationErrors: string[];
}

export type SSTInjectionType =
  | 'Blank'
  | 'Standard'
  | 'SST Replicate'
  | 'Sample'
  | 'Bracketing Standard'
  | 'System Wash'
  | 'Equilibration';

export interface SSTDatasetProvenance {
  originalFilename: string;
  importedAt: string;
  source: 'manual' | 'csv' | 'xlsx' | 'json' | 'simulation' | 'connector';
  dataFormat: string;
  importedBy: string;
  sha256Hash: string;
  rowCount: number;
  immutableRawSnapshot: unknown; // Preserves original uploaded records untouched
}

export interface SSTInjectionRecord {
  id: string;
  injectionNumber: number;
  injectionType: SSTInjectionType;
  vialPosition: string;
  sampleName: string;
  injectionVolumeUl: number | null;
  expectedAnalyte: string;
  // Measurements (null means not provided / not measured — never inferred)
  retentionTimeMin: number | null;
  peakArea: number | null;
  peakHeight: number | null;
  widthBaselineMin: number | null; // W (tangent baseline width)
  widthHalfHeightMin: number | null; // W0.5
  width5PctMin: number | null; // W0.05
  leadingEdge5PctMin: number | null; // f at 5% peak height
  noiseHeight: number | null; // Optional baseline noise for S/N
  peakLabel?: string; // e.g. 'Analyte', 'Peak 1', 'Peak 2'
  status: 'Valid' | 'Missing Peak' | 'Excluded' | 'Pending';
  notes: string;
}

export interface SSTAcceptanceCriterion {
  id: string;
  methodId: string;
  methodVersion: string;
  parameterKey: SSTParameterKey;
  parameterName: string;
  operator: SSTComparisonOperator;
  limitValue: number | null;
  limitMin?: number | null;
  limitMax?: number | null;
  customRuleDescription?: string;
  unit: string;
  convention: string; // e.g. 'sample-sd', 'baseline', 'half-height', 'usp-5pct'
  requiredInjectionsOrPeaks?: number;
  sourceType: SSTCriterionSourceType;
  sourceReference: string;
  effectiveDate: string;
  approvalStatus: SSTApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  required: boolean;
  version: number;
}

export interface SSTMethodRecord {
  id: string;
  methodId: string;
  version: string;
  title: string;
  productName: string;
  analyteName: string;
  description: string;
  sourceType: SSTCriterionSourceType;
  sourceReference: string;
  requiredReplicateCount: number | null; // Method-configured; null means not enforced globally
  preferredResolutionConvention: SSTWidthConvention;
  preferredPlatesConvention: SSTWidthConvention;
  approvalStatus: SSTApprovalStatus;
  isSimulationOnly: boolean;
  instrumentConfig: SSTInstrumentConfig;
  criteria: SSTAcceptanceCriterion[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface SSTParameterCalculation {
  parameterKey: SSTParameterKey;
  parameterName: string;
  available: boolean;
  value: number | null;
  formattedValue: string;
  unit: string;
  convention: string;
  formula: string;
  substitutedExpression: string;
  steps: string[];
  inputsSummary: string;
  dataSource: SSTAnalysisType | 'calculated';
  unavailableReason?: string;
}

export interface SSTEvaluationItem {
  parameterKey: SSTParameterKey;
  parameterName: string;
  calculatedValue: number | null;
  formattedResult: string;
  unit: string;
  convention: string;
  requiredCriterionText: string;
  criterionId: string | null;
  criterionApprovalStatus: SSTApprovalStatus | 'Missing';
  criterionSourceType: SSTCriterionSourceType | 'None';
  status: SSTParameterStatus;
  explanation: string;
  dataSource: string;
}

export interface SSTEvaluationSummary {
  overallTechnicalStatus: SSTOverallStatus;
  reviewStatus: SSTReviewStatus;
  items: SSTEvaluationItem[];
  warnings: string[];
  evaluatedAt: string;
  methodId: string;
  methodVersion: string;
  releaseNotice: string;
}

export interface SSTReviewEntry {
  id: string;
  analysisId: string;
  reviewerUid: string;
  reviewerEmail: string;
  decision: SSTReviewStatus;
  comments: string;
  createdAt: string;
}

export interface SSTAuditLogEntry {
  id: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: 'method' | 'criteria' | 'analysis' | 'injection' | 'review' | 'report' | 'settings';
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface SSTAnalysisRecord {
  id: string;
  userId: string;
  analysisCode: string;
  title: string;
  productName: string;
  analyteName: string;
  methodId: string;
  methodVersion: string;
  methodTitle: string;
  analysisDate: string;
  analyst: string;
  instrumentId: string;
  laboratoryName: string;
  analysisType: SSTAnalysisType; // strictly separates actual / uploaded / simulation
  isLocked: boolean; // true once Completed/Approved so records cannot be silently overwritten
  instrumentConfig: SSTInstrumentConfig;
  standardPrep: SSTStandardPreparation;
  requiredReplicateCount: number | null;
  resolutionConvention: SSTWidthConvention;
  platesConvention: SSTWidthConvention;
  injections: SSTInjectionRecord[];
  provenance: SSTDatasetProvenance[];
  criteriaSnapshot: SSTAcceptanceCriterion[];
  calculations: SSTParameterCalculation[];
  evaluation: SSTEvaluationSummary | null;
  reviewStatus: SSTReviewStatus;
  reviews: SSTReviewEntry[];
  deviationsAndObservations: string;
  references: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SSTSettings {
  aiEnabled: boolean;
  aiDailyLimitFree: number;
  aiDailyLimitPro: number;
  requireApprovedCriteriaForControlledAnalysis: boolean;
  allowEducationalSimulations: boolean;
  reportFooterDisclaimer: string;
  aiSystemPromptOverride?: string;
  updatedAt: string;
}

export interface SSTBootstrapPayload {
  methods: SSTMethodRecord[];
  analyses: SSTAnalysisRecord[];
  savedInstruments: SSTInstrumentConfig[];
  auditLogs: SSTAuditLogEntry[];
  settings: SSTSettings;
  stats: {
    totalAnalyses: number;
    passedAnalyses: number;
    failedAnalyses: number;
    pendingReviews: number;
    draftMethods: number;
    simulatedCount: number;
    actualAndUploadedCount: number;
  };
}

export interface SSTTroubleshootingItem {
  id: string;
  problem: string;
  category: 'Precision' | 'Retention' | 'Resolution' | 'Peak Shape' | 'Baseline' | 'Pressure' | 'Hardware';
  symptoms: string[];
  potentialCauses: string[];
  diagnosticChecks: string[];
  investigationSequence: string[];
  correctiveActions: string[];
  preventiveActions: string[];
  references: string[];
}

export type SSTAITaskType =
  | 'rsd_calculation'
  | 'explain_failure'
  | 'compare_analyses'
  | 'missing_parameters'
  | 'draft_report'
  | 'simple_explanation'
  | 'troubleshooting'
  | 'viva_questions';

export interface SSTAIResponse {
  answer: string;
  formulasUsed: string[];
  citations: string[];
  source: 'gemini' | 'structured-reference';
  disclaimer: string;
  model?: string;
}

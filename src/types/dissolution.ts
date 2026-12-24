/**
 * RXScholar – Phase 5: Advanced Dissolution Testing & Drug Release Profile Analyzer Types
 * Reuses Phase 1 formatting, Phase 2 status conventions, and Phase 3/4 import validation types.
 */

export type DissolutionSectionId =
  | 'overview'
  | 'new-experiment'
  | 'apparatus-library'
  | 'methods'
  | 'sampling'
  | 'data-import'
  | 'calculator'
  | 'sink-condition'
  | 'profiles'
  | 'comparison'
  | 'f2-calculator'
  | 'acceptance'
  | 'method-development'
  | 'kinetics'
  | 'ivrt-ivpt'
  | 'troubleshooting'
  | 'reports'
  | 'academy'
  | 'history';

export type USPApparatusId =
  | 'USP-1'
  | 'USP-2'
  | 'USP-3'
  | 'USP-4'
  | 'USP-5'
  | 'USP-6'
  | 'USP-7';

export type DosageFormType =
  | 'Immediate-release tablets'
  | 'Immediate-release capsules'
  | 'Extended-release tablets'
  | 'Delayed-release tablets'
  | 'Enteric-coated tablets'
  | 'Modified-release capsules'
  | 'Orally disintegrating tablets'
  | 'Suspensions'
  | 'Other';

export type DissolutionApprovalStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Archived';

export type DissolutionEvalStatus =
  | 'PASS'
  | 'FAIL'
  | 'NOT EVALUATED'
  | 'INSUFFICIENT DATA'
  | 'MANUAL REVIEW'
  | 'PENDING APPROVAL';

export type DissolutionReviewStatus =
  | 'Not Submitted'
  | 'Pending Review'
  | 'Reviewed - Accepted'
  | 'Reviewed - Returned'
  | 'Rejected';

export type VolumeUnit = 'mL' | 'L';
export type MassUnit = 'mg' | 'g' | 'mcg' | 'ug';
export type ConcUnit = 'mg/L' | 'mg/mL' | 'mcg/mL' | 'ug/mL' | 'g/L';

export type SamplingProtocolType =
  | 'constant-volume-full-replacement'
  | 'partial-replacement'
  | 'no-replacement'
  | 'variable-volume-general';

export interface DissolutionMediumConfig {
  id: string;
  name: string;
  category:
    | 'Water'
    | 'HCl'
    | 'Phosphate Buffer'
    | 'Acetate Buffer'
    | 'Simulated Gastric Fluid'
    | 'Simulated Intestinal Fluid'
    | 'Surfactant Medium'
    | 'Custom';
  composition: string;
  pH: number | null;
  volumeMl: number;
  temperatureC: number | null;
  preparationMethod: string;
  mediumBatch: string;
  preparationDate: string;
  referenceSource: string;
  stageNumber?: number;
  stageStartMin?: number;
  stageEndMin?: number | null;
}

export interface DissolutionSamplingPoint {
  id: string;
  order: number;
  plannedTimeMin: number;
  actualTimeMin: number | null;
  sampleVolumeMl: number;
  replacementVolumeMl: number;
  replacementMedium: string;
  stageNumber: number;
  status: 'Planned' | 'Collected' | 'Delayed' | 'Missed';
  deviationNote: string;
  notes: string;
}

export interface DissolutionVesselMeasurement {
  id: string;
  vesselNumber: number; // 1..N
  unitNumber: number;
  sampleId: string;
  timeMin: number;
  actualTimeMin?: number | null;
  stageNumber?: number;
  absorbance?: number | null;
  concentration: number | null;
  concentrationUnit: ConcUnit;
  dilutionFactor: number;
  sampleVolumeMl: number;
  replacementVolumeMl: number;
  mediumVolumeMl: number;
  calibrationRef: string;
  analyticalMethodRef: string;
  isMissing?: boolean;
  notes?: string;
}

export interface DissolutionCalculatedPoint {
  vesselNumber: number;
  timeMin: number;
  concentrationMgPerL: number | null;
  amountUncorrectedMg: number | null;
  cumulativeWithdrawnMg: number | null;
  cumulativeAmountMg: number | null;
  percentReleased: number | null;
  protocolApplied: SamplingProtocolType;
  warnings: string[];
}

export interface DissolutionTimePointStats {
  timeMin: number;
  n: number;
  meanPct: number | null;
  sampleSdPct: number | null;
  popSdPct: number | null;
  sePct: number | null;
  variancePct: number | null;
  rsdPct: number | null;
  minPct: number | null;
  maxPct: number | null;
  missingCount: number;
}

export interface DissolutionMethodRecord {
  id: string;
  methodCode: string;
  name: string;
  version: string;
  dosageForm: DosageFormType;
  apparatusId: USPApparatusId;
  rpmOrFlowValue: number | null;
  rpmOrFlowUnit: 'rpm' | 'mL/min' | 'dpm';
  temperatureC: number | null;
  mediumSummary: string;
  mediumVolumeMl: number;
  samplingProtocol: SamplingProtocolType;
  analyticalMethod: 'UV-Visible' | 'HPLC' | 'Validated Method' | 'Other';
  filtrationInfo: string;
  referenceSource: string;
  notes: string;
  isEducationalExample: boolean;
  approvalStatus: DissolutionApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DissolutionRawUploadRef {
  id: string;
  originalFilename: string;
  format: 'csv' | 'xlsx' | 'txt' | 'json' | 'manual' | 'simulation';
  sha256Hash: string;
  storagePath: string;
  rowCount: number;
  uploadedAt: string;
}

export interface DissolutionExperimentRecord {
  id: string;
  userId: string;
  code: string;
  experimentName: string;
  experimentId: string;
  productName: string;
  productCode: string;
  dosageForm: DosageFormType;
  strengthLabel: string;
  labelClaimMg: number;
  batchNumber: string;
  manufacturingDate: string;
  expiryDate: string;
  experimentDate: string;
  analyst: string;
  reviewer: string;
  purpose: string;
  referenceMethod: string;
  methodDocId?: string;
  apparatus: {
    type: USPApparatusId;
    manufacturer: string;
    model: string;
    instrumentId: string;
    numberOfUnits: number;
    speedOrFlow: number | null;
    speedOrFlowUnit: 'rpm' | 'mL/min' | 'dpm';
    temperatureC: number | null;
    samplingPosition: string;
    sinkConditionStatus: 'Verified' | 'Not Verified' | 'Non-Sink' | 'Unknown';
  };
  media: DissolutionMediumConfig[];
  samplingProtocol: SamplingProtocolType;
  samplingSchedule: DissolutionSamplingPoint[];
  measurements: DissolutionVesselMeasurement[];
  rawUploads: DissolutionRawUploadRef[];
  calculatedPoints: DissolutionCalculatedPoint[];
  timePointStats: DissolutionTimePointStats[];
  dissolutionEfficiency: {
    valuePercent: number | null;
    intervalStartMin: number | null;
    intervalEndMin: number | null;
    referenceMaxPercent: number;
    warning: string;
  } | null;
  analyticalSource: 'UV-Visible' | 'HPLC' | 'Validated Method' | 'Other';
  calibrationRef: string;
  isSimulation: boolean;
  isArchived: boolean;
  reviewStatus: DissolutionReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SinkConditionInput {
  doseValue: number;
  doseUnit: MassUnit;
  solubilityValue: number;
  solubilityUnit: ConcUnit;
  mediumVolumeValue: number;
  mediumVolumeUnit: VolumeUnit;
  temperatureC: number | null;
  mediumPH: number | null;
  mediumName: string;
  solubilitySource: string;
}

export interface SinkConditionResult {
  doseMg: number;
  solubilityMgPerL: number;
  requiredVolumeL: number | null;
  actualVolumeL: number;
  sinkRatio: number | null; // actualVolume / requiredVolume (typical >= 3.0)
  status: 'SINK MET (≥3×)' | 'BORDERLINE (1×–3×)' | 'NON-SINK (<1×)' | 'INVALID DATA';
  interpretation: string;
  warnings: string[];
  formulaSteps: string[];
}

export interface SimilarityF2RuleConfig {
  guidanceLabel: string;
  minCommonPoints: number;
  maxPointsAbove85: number;
  maxRsdFirstPointPct: number;
  maxRsdOtherPointsPct: number;
  minUnitsPerBatch: number;
}

export interface SimilarityF2Result {
  eligible: boolean;
  f2Value: number | null;
  commonPoints: Array<{
    timeMin: number;
    refMeanPct: number;
    testMeanPct: number;
    diff: number;
    sqDiff: number;
    included: boolean;
    note?: string;
  }>;
  sumSqDiff: number | null;
  meanSqDiff: number | null;
  statusMessage: string;
  warnings: string[];
  rejectionReasons: string[];
  calculationSteps: string[];
  interpretation: string;
  disclaimer: string;
}

export interface DissolutionAcceptanceCriterion {
  id: string;
  methodDocId: string;
  methodVersion: string;
  productName: string;
  qValuePercent: number;
  samplingTimeMin: number;
  stage1Units: number; // e.g., 6
  stage2Units: number; // e.g., 12 cumulative
  stage3Units: number; // e.g., 24 cumulative
  stageRulesLabel: string;
  enableStagedEvaluation: boolean;
  s1IndividualMinOffset: number; // e.g., +5 means Q+5%
  s2AvgMinOffset: number; // e.g., 0 means >= Q
  s2IndividualFloorOffset: number; // e.g., -15 means >= Q-15%
  s3AvgMinOffset: number;
  s3MaxBelow15Count: number;
  s3IndividualFloorOffset: number;
  referenceSource: string;
  pharmacopoeiaRef: string;
  effectiveDate: string;
  approvalStatus: DissolutionApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
}

export interface DissolutionEvaluationRecord {
  id: string;
  userId: string;
  experimentId: string;
  experimentCode: string;
  criterionId: string;
  criterionSnapshot: DissolutionAcceptanceCriterion;
  stageEvaluated: 'S1' | 'S2' | 'S3' | 'None';
  unitValuesPct: number[];
  meanPct: number | null;
  overallStatus: DissolutionEvalStatus;
  findings: string[];
  reviewStatus: DissolutionReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  disclaimer: string;
  createdAt: string;
}

export type KineticModelType =
  | 'zero-order'
  | 'first-order'
  | 'higuchi'
  | 'korsmeyer-peppas'
  | 'hixson-crowell';

export interface KineticModelResult {
  model: KineticModelType;
  label: string;
  equation: string;
  rateConstantLabel: string;
  rateConstant: number | null;
  intercept: number | null;
  exponentN?: number | null;
  rSquared: number | null;
  correlationR: number | null;
  pointCount: number;
  suitable: boolean;
  warnings: string[];
  interpretation: string;
  points: Array<{
    timeMin: number;
    x: number;
    observedY: number;
    predictedY: number;
    residual: number;
  }>;
}

export interface DissolutionKineticRecord {
  id: string;
  userId: string;
  experimentId: string;
  experimentCode: string;
  title: string;
  geometry: 'slab-thin-film' | 'cylinder' | 'sphere' | 'matrix-unspecified';
  kpMaxFraction: number;
  models: KineticModelResult[];
  isSimulation: boolean;
  createdAt: string;
}

export interface IVRTIVPTStudyRecord {
  id: string;
  userId: string;
  studyType: 'IVRT' | 'IVPT';
  code: string;
  title: string;
  formulationName: string;
  membraneType: string;
  receptorMedium: string;
  diffusionAreaCm2: number;
  receptorVolumeMl: number;
  temperatureC: number;
  samplingScheduleNotes: string;
  membraneIntegrityCheck: string;
  points: Array<{
    timeHr: number;
    cumulativeAmountMcg: number;
    cumulativePerAreaMcgCm2: number;
  }>;
  fluxMcgCm2Hr: number | null;
  lagTimeHr: number | null;
  rSquared: number | null;
  notes: string;
  isSimulation: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DissolutionSettings {
  moduleEnabled: boolean;
  allowEducationalExamples: boolean;
  supportedFormats: string[];
  maxFileSizeMb: number;
  extraDosageForms: string[];
  defaultF2Rules: SimilarityF2RuleConfig;
  aiEnabled: boolean;
  aiDailyLimitFree: number;
  aiDailyLimitPro: number;
  aiSystemPromptOverride: string;
  reportDisclaimer: string;
  updatedAt: string;
}

export interface DissolutionAuditLogEntry {
  id: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export interface DissolutionDashboardStats {
  experimentsCount: number;
  methodsCount: number;
  criteriaCount: number;
  evaluationsCount: number;
  kineticAnalysesCount: number;
  ivrtStudiesCount: number;
  ivptStudiesCount: number;
  simulationCount: number;
}

export interface DissolutionBootstrapPayload {
  experiments: DissolutionExperimentRecord[];
  methods: DissolutionMethodRecord[];
  criteria: DissolutionAcceptanceCriterion[];
  evaluations: DissolutionEvaluationRecord[];
  kinetics: DissolutionKineticRecord[];
  ivrtStudies: IVRTIVPTStudyRecord[];
  ivptStudies: IVRTIVPTStudyRecord[];
  auditLogs: DissolutionAuditLogEntry[];
  settings: DissolutionSettings;
  stats: DissolutionDashboardStats;
}

export type DissolutionAITaskType =
  | 'explain_concepts'
  | 'apparatus_selection'
  | 'sampling_correction'
  | 'interpret_profile'
  | 'explain_f2'
  | 'explain_sink'
  | 'compare_profiles'
  | 'explain_kinetics'
  | 'troubleshooting'
  | 'summarize_report'
  | 'practice_problems';

export interface DissolutionAIResponse {
  answer: string;
  observations: string[];
  limitations: string[];
  source: 'gemini' | 'structured-reference';
  model?: string;
  disclaimer: string;
}

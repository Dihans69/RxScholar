/**
 * RXScholar – Phases 6 to 15 Unified Advanced Pharma Lab Type System
 * Preserves and links to Phases 1–5 (Analysis, HPLC SST, Chromatogram, GC/HPTLC, Dissolution).
 */

export type PharmaSuitePhaseId =
  | 'overview'
  | 'phase6-formulation'
  | 'phase7-preformulation'
  | 'phase8-stability'
  | 'phase9-validation'
  | 'phase10-qc'
  | 'phase11-qa-gmp'
  | 'phase12-manufacturing'
  | 'phase13-nanotech'
  | 'phase14-pk'
  | 'phase15-research'
  | 'unified-ai';

export type DataProvenance =
  | 'lab-entered'
  | 'uploaded'
  | 'literature'
  | 'simulation'
  | 'ai-interpretation';

export type SuiteApprovalStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Approved'
  | 'Returned'
  | 'Archived';

// --- Phase 6: Formulation Development & QbD ---
export interface FormulationIngredient {
  id: string;
  name: string;
  role: 'API' | 'Diluent/Filler' | 'Binder' | 'Disintegrant' | 'Lubricant' | 'Glidant' | 'Polymer/Release Modifier' | 'Coating' | 'Surfactant/Wetting Agent' | 'Solvent/Vehicle' | 'Preservative' | 'Buffer' | 'Stabilizer' | 'Lipid' | 'Other';
  quantityPerUnitMg: number;
  overagePercent: number;
  notes?: string;
}

export interface FmeaRiskRow {
  id: string;
  factor: string; // CMA or CPP
  affectedCqa: string;
  failureMode: string;
  severity: number; // 1–10
  occurrence: number; // 1–10
  detection: number; // 1–10
  rpn: number;
  mitigation: string;
}

export interface DoERunRow {
  id: string;
  runLabel: string;
  x1: number; // coded -1..+1
  x2: number; // coded -1..+1
  x3?: number;
  response: number | null;
}

export interface FormulationProjectRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  dosageForm: string;
  apiName: string;
  targetStrengthMg: number;
  targetBatchUnits: number;
  processLossPercent: number;
  version: string;
  ingredients: FormulationIngredient[];
  qtppSummary: string;
  cqas: string[];
  cmas: string[];
  cpps: string[];
  ishikawa: {
    Material: string[];
    Method: string[];
    Machine: string[];
    Measurement: string[];
    Environment: string[];
    Manpower: string[];
  };
  fmea: FmeaRiskRow[];
  controlStrategy: string;
  compatibilityNotes: string;
  doeDesignType: 'full-factorial' | 'fractional-factorial' | 'ccd' | 'box-behnken' | 'screening';
  doeFactor1Name: string;
  doeFactor2Name: string;
  doeResponseName: string;
  doeRuns: DoERunRow[];
  observations: string;
  provenance: DataProvenance;
  approvalStatus: SuiteApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 7: Preformulation & Drug Characterization ---
export interface PreformulationStudyRecord {
  id: string;
  userId: string;
  code: string;
  drugName: string;
  lotNumber: string;
  solubilityMgMl: number | null;
  solubilityMedium: string;
  solubilityTempC: number | null;
  pKa: number | null;
  ionType: 'weak-acid' | 'weak-base' | 'neutral' | 'amphoteric';
  logP: number | null;
  meltingPointC: number | null;
  hygroscopicityClass: string;
  bulkDensityGml: number | null;
  tappedDensityGml: number | null;
  hausnerRatio: number | null;
  carrIndexPct: number | null;
  angleOfReposeDeg: number | null;
  d10Um: number | null;
  d50Um: number | null;
  d90Um: number | null;
  crystallinityPct: number | null;
  polymorphNotes: string;
  compatibilitySummary: string;
  instrumentObservations: Record<string, string>; // FTIR, DSC, TGA, XRD, etc.
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 8: Stability Testing Center ---
export interface StabilityTimePoint {
  month: number;
  assayPct: number | null;
  impurityPct: number | null;
  dissolutionPct: number | null;
  waterPct: number | null;
  appearance: string;
  notes: string;
}

export interface StabilityStudyRecord {
  id: string;
  userId: string;
  code: string;
  productName: string;
  dosageForm: string;
  batchNumber: string;
  packaging: string;
  studyType: 'Long-Term' | 'Accelerated' | 'Intermediate' | 'Photostability' | 'Stress Testing';
  climaticZone: string;
  storageCondition: string;
  temperatureC: number;
  relativeHumidityPct: number | null;
  guidelineRef: string;
  specLowerAssayPct: number;
  specUpperAssayPct: number;
  startDate: string;
  plannedEndDate: string;
  timePoints: StabilityTimePoint[];
  provenance: DataProvenance;
  approvalStatus: SuiteApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 9: Analytical Method Development & Validation ---
export interface AnalyticalValidationRecord {
  id: string;
  userId: string;
  code: string;
  methodCode: string;
  methodTitle: string;
  technique: 'HPLC' | 'GC' | 'HPTLC' | 'UV-Visible' | 'FTIR' | 'Dissolution' | 'Other';
  version: string;
  atpSummary: string;
  columnOrOptics: string;
  mobilePhaseOrConditions: string;
  flowOrWavelength: string;
  specificityNotes: string;
  linearityPoints: Array<{ conc: number; response: number }>;
  accuracyRecoveriesPct: number[];
  repeatabilityValues: number[];
  intermediatePrecisionValues: number[];
  robustnessNotes: string;
  acceptanceCriteriaRef: string;
  linkedPhase2To5Id?: string;
  provenance: DataProvenance;
  approvalStatus: SuiteApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 10: Quality Control (QC) Laboratory ---
export interface QcTestRecord {
  id: string;
  userId: string;
  code: string;
  stage: 'Raw Material' | 'In-Process QC' | 'Finished Product' | 'Packaging Material' | 'Stability Sample';
  productName: string;
  dosageForm: string;
  batchNumber: string;
  testParameter: string;
  specRef: string;
  specMin: number | null;
  specMax: number | null;
  unit: string;
  measuredValue: number | null;
  originalMeasuredValue: number | null; // Never overwritten for OOS integrity
  status: 'CONFORMS' | 'OOS' | 'OOT' | 'PENDING' | 'INVALIDATED-BY-QA';
  deviationNotes: string;
  oosInvestigation: {
    phase1Checklist: string;
    rootCause: string;
    retestAuthorized: boolean;
    retestValues: string;
    capaRef: string;
  };
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 11: Quality Assurance (QA) & GMP Center ---
export interface QaRecord {
  id: string;
  userId: string;
  code: string;
  recordType: 'SOP' | 'Deviation' | 'CAPA' | 'Change Control' | 'Internal Audit' | 'Vendor Qualification' | 'Training' | 'Batch Record Review';
  title: string;
  version: string;
  jurisdiction: 'WHO GMP' | 'Indian Schedule M' | 'US FDA cGMP' | 'EU GMP' | 'ICH Q7' | 'ICH Q8' | 'ICH Q9' | 'ICH Q10' | 'ICH Q12' | 'ICH Q13' | 'Internal SOP';
  department: string;
  summary: string;
  actionPlan: string;
  dueDate: string;
  reviewDate: string;
  approvalStatus: SuiteApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 12: Manufacturing & Scale-Up Simulator ---
export interface ManufacturingStudyRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  dosageForm: 'Tablet' | 'Capsule' | 'Liquid' | 'Semisolid' | 'Sterile';
  labBatchUnits: number;
  targetCommercialUnits: number;
  equipmentName: string;
  equipmentCapacityKg: number;
  unitMassMg: number;
  labSpeedRpm: number;
  labDiameterM: number;
  commercialDiameterM: number;
  cppNotes: string;
  cqaNotes: string;
  simulationParams: {
    mixingTimeMin: number;
    granulationBinderPct: number;
    dryingTempC: number;
    compressionForceKN: number;
    coatingSprayRateGmin: number;
  };
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 13: Drug Delivery & Nanotechnology Lab ---
export interface NanoFormulationRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  systemType:
    | 'Liposome'
    | 'Niosome'
    | 'Polymeric Nanoparticle'
    | 'Solid Lipid Nanoparticle (SLN)'
    | 'Nanostructured Lipid Carrier (NLC)'
    | 'Nanocrystal'
    | 'Micelle'
    | 'Microsphere'
    | 'Hydrogel'
    | 'Dendrimer'
    | 'Transdermal System'
    | 'Targeted / Stimuli-Responsive';
  drugName: string;
  carrierMaterial: string;
  surfactantStabilizer: string;
  solvent: string;
  preparationMethod: string;
  totalDrugAddedMg: number | null;
  freeDrugMg: number | null;
  totalCarrierMassMg: number | null;
  theoreticalTotalMassMg: number | null;
  recoveredMassMg: number | null;
  particleSizeNm: number | null;
  pdi: number | null;
  zetaPotentialMv: number | null;
  releasePoints: Array<{ timeMin: number; percentReleased: number }>;
  hypothesisNotes: string;
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 14: Biopharmaceutics & Pharmacokinetics Lab ---
export interface PkStudyRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  studyKind: 'NCA' | 'Compartmental' | 'Bioequivalence' | 'IVIVC' | 'PBPK';
  drugName: string;
  doseMg: number;
  route: 'Oral' | 'IV Bolus' | 'IV Infusion' | 'Transdermal' | 'Other';
  points: Array<{ timeHr: number; concNgMl: number }>;
  testAucValues?: number[];
  refAucValues?: number[];
  dissolutionPctPairs?: Array<{ pctDissolved: number; pctAbsorbed: number }>;
  assumptions: string;
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 15: Integrated Research & Publication Studio ---
export interface PharmaResearchProjectRecord {
  id: string;
  userId: string;
  code: string;
  title: string;
  researchArea: string;
  researchQuestion: string;
  hypothesis: string;
  studyDesign: string;
  currentStep: number; // 1..18
  literatureCitations: Array<{ title: string; source: string; identifier: string; year: string }>;
  linkedRecords: {
    formulationIds: string[];
    preformulationIds: string[];
    stabilityIds: string[];
    validationIds: string[];
    qcIds: string[];
    qaIds: string[];
    manufacturingIds: string[];
    nanoIds: string[];
    pkIds: string[];
  };
  observations: string;
  conclusions: string;
  manuscriptType: 'Research Article' | 'Review Article' | 'Systematic Review' | 'Thesis' | 'Synopsis' | 'Research Proposal' | 'Case Report' | 'Experimental Report';
  humanReviewStatus: 'Pending Human Review' | 'Reviewed - Ready' | 'Needs Revision';
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

export interface PharmaSuiteAuditLog {
  id: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  phase: string;
  action: string;
  entityId: string;
  summary: string;
}

export interface PharmaSuiteSettings {
  enabledPhases: Record<string, boolean>;
  allowEducationalExamples: boolean;
  maxFileSizeMb: number;
  aiEnabled: boolean;
  aiDailyLimitFree: number;
  aiDailyLimitPro: number;
  aiSystemPromptOverride: string;
  complianceDisclaimer: string;
  updatedAt: string;
}

export interface PharmaSuiteBootstrapPayload {
  formulationProjects: FormulationProjectRecord[];
  preformulationStudies: PreformulationStudyRecord[];
  stabilityStudies: StabilityStudyRecord[];
  validationStudies: AnalyticalValidationRecord[];
  qcTests: QcTestRecord[];
  qaRecords: QaRecord[];
  manufacturingStudies: ManufacturingStudyRecord[];
  nanoFormulations: NanoFormulationRecord[];
  pkStudies: PkStudyRecord[];
  researchProjects: PharmaResearchProjectRecord[];
  auditLogs: PharmaSuiteAuditLog[];
  settings: PharmaSuiteSettings;
  counts: Record<string, number>;
}

export interface PharmaSuiteAIResponse {
  answer: string;
  keyPoints: string[];
  limitations: string[];
  source: 'gemini' | 'structured-reference';
  model?: string;
  disclaimer: string;
}

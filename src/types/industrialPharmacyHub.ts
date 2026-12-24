export type IndustrialLearningLevel = 'Basic' | 'Intermediate' | 'Advanced';

export type IndustrialAudience =
  | 'D.Pharm'
  | 'B.Pharm'
  | 'M.Pharm'
  | 'PhD'
  | 'GPAT / NIPER'
  | 'Industry Professional';

export type IndustrialEditorialStatus =
  | 'Draft'
  | 'Under review'
  | 'Approved'
  | 'Published'
  | 'Archived';

export type IndustrialQARecordStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under review'
  | 'Returned for correction'
  | 'Approved'
  | 'Rejected'
  | 'Archived';

export type IndustrialHubSectionId =
  | 'dashboard'
  | 'academy'
  | 'manufacturing'
  | 'equipment-lab'
  | 'formulation-scaleup'
  | 'gmp-regulatory'
  | 'qa-workspace'
  | 'qc-lab'
  | 'validation'
  | 'packaging'
  | 'calculators'
  | 'plant-simulator'
  | 'case-studies'
  | 'research-library'
  | 'assessments';

export interface IndustrialLevelContent {
  summary: string;
  definition: string;
  scientificPrinciple: string;
  keyConcepts: string[];
  practicalNotes: string[];
  examTips: string[];
}

export interface IndustrialTopicRecord {
  id: string;
  slug: string;
  title: string;
  category:
    | 'Fundamentals'
    | 'Dosage Form Manufacturing'
    | 'Industrial Processes'
    | 'Scale-Up & QbD'
    | 'GMP & Compliance'
    | 'Quality Control'
    | 'Validation'
    | 'Packaging'
    | 'Utilities & Plant Design';
  audience: IndustrialAudience[];
  syllabusTags: string[];
  materials: string[];
  equipmentIds: string[];
  equipmentNames: string[];
  stepByStepProcess: string[];
  cpps: string[];
  cqas: string[];
  advantages: string[];
  disadvantages: string[];
  applications: string[];
  commonProblems: string[];
  troubleshootingTips: string[];
  references: Array<{ title: string; authority: string; url?: string; note?: string }>;
  levels: Record<IndustrialLearningLevel, IndustrialLevelContent>;
  editorialStatus: IndustrialEditorialStatus;
  updatedAt: string;
  createdBy?: string;
}

export interface ManufacturingWorkflowStep {
  stepNumber: number;
  title: string;
  unitOperation: string;
  purpose: string;
  materialsAndInputs: string[];
  equipmentNames: string[];
  linkedEquipment3DId?: string;
  keyParameters: Array<{ name: string; guidance: string; isProcessDependent: boolean }>;
  ipqcChecks: string[];
  risksAndDefects: string[];
  mitigationNotes: string[];
}

export interface ManufacturingWorkflow {
  id: string;
  dosageForm: 'Tablets' | 'Capsules' | 'Liquids' | 'Semisolids' | 'Sterile';
  routeName: string;
  shortDescription: string;
  cleanroomGuidance: string;
  educationalNotice: string;
  steps: ManufacturingWorkflowStep[];
}

export interface ExcipientRoleEntry {
  id: string;
  name: string;
  category:
    | 'Diluent / Filler'
    | 'Binder'
    | 'Disintegrant'
    | 'Lubricant'
    | 'Glidant'
    | 'Anti-adherent'
    | 'Coating Polymer'
    | 'Surfactant / Wetting Agent'
    | 'Preservative'
    | 'Buffer / pH Modifier'
    | 'Antioxidant'
    | 'Suspending / Viscosity Agent'
    | 'Emulsifier'
    | 'Solvent / Vehicle'
    | 'Ointment / Cream Base';
  typicalFunction: string;
  dosageForms: string[];
  compatibilityNotes: string;
  processingWatchouts: string;
  concentrationGuidanceNote: string;
}

export interface FormulationIngredient {
  id: string;
  name: string;
  isApi: boolean;
  role: string;
  amountPerUnitMg: number;
  overagePercent?: number;
  compatibilityNote?: string;
  functionJustification?: string;
}

export interface FormulationVersionSnapshot {
  version: number;
  savedAt: string;
  note: string;
  ingredients: FormulationIngredient[];
  totalUnitWeightMg: number;
  targetBatchSizeUnits: number;
}

export interface FormulationRecord {
  id: string;
  ownerUid: string;
  title: string;
  dosageForm: 'Tablet' | 'Capsule' | 'Oral Liquid' | 'Semisolid' | 'Sterile Vial';
  route: string;
  targetBatchSizeUnits: number;
  ingredients: FormulationIngredient[];
  cqaNotes: string[];
  cppNotes: string[];
  stabilityNotes: string;
  version: number;
  versionHistory: FormulationVersionSnapshot[];
  isEducationalDraft: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FormulationTroubleshootingEntry {
  id: string;
  dosageForm: 'Tablets' | 'Capsules' | 'Liquids' | 'Semisolids' | 'Coating';
  defect: string;
  visualSign: string;
  probableCauses: string[];
  diagnosticChecks: string[];
  correctiveActions: string[];
  relatedCpps: string[];
  relatedEquipment: string[];
}

export interface GmpDomainResource {
  id: string;
  domain:
    | 'Quality Management System'
    | 'Personnel & Training'
    | 'Premises & Facilities'
    | 'Equipment & Calibration'
    | 'Sanitation & Hygiene'
    | 'Documentation & Good Documentation Practices'
    | 'Production Controls'
    | 'Quality Control'
    | 'Contract Manufacturing'
    | 'Self-Inspection & Audits'
    | 'Complaints & Recalls'
    | 'Deviation Management'
    | 'CAPA'
    | 'Change Control'
    | 'Data Integrity (ALCOA+)'
    | 'Quality Risk Management (QRM)'
    | 'Validation & Qualification'
    | 'Stability Program';
  framework: 'WHO GMP' | 'Indian Schedule M (Revised)' | 'US FDA cGMP' | 'EU GMP' | 'ICH Quality Guidelines';
  sourceAuthority: string;
  documentTitle: string;
  revisionOrDateNote: string;
  summary: string;
  officialUrl: string;
  checklistItems: string[];
  exercisePrompt: string;
}

export type QARecordType =
  | 'SOP'
  | 'BMR / BPR Review'
  | 'Deviation'
  | 'CAPA'
  | 'Change Control'
  | 'Risk Assessment'
  | 'Internal Audit'
  | 'Supplier Qualification'
  | 'PQR'
  | 'Customer Complaint'
  | 'Product Recall'
  | 'Training Record';

export interface QARecordVersion {
  version: number;
  status: IndustrialQARecordStatus;
  updatedAt: string;
  updatedBy: string;
  comment: string;
  contentSummary: string;
}

export interface IndustrialQARecord {
  id: string;
  ownerUid: string;
  ownerEmail?: string;
  recordNumber: string;
  recordType: QARecordType;
  title: string;
  department: string;
  status: IndustrialQARecordStatus;
  severity?: 'Minor' | 'Major' | 'Critical' | 'Informational';
  description: string;
  rootCauseOrAssessment: string;
  proposedActionPlan: string;
  dueDate?: string;
  reviewerComment?: string;
  isEducationalDraft: boolean;
  version: number;
  versionHistory: QARecordVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface QCTechniqueRecord {
  id: string;
  name: string;
  shortName: string;
  category: 'Spectroscopy' | 'Chromatography' | 'Physical & Dissolution' | 'Electrochemical & Titrimetric' | 'Microbiological';
  principle: string;
  typicalApplications: string[];
  samplePrepHighlights: string[];
  keySystemSuitabilityOrChecks: string[];
  commonArtifactsOrErrors: string[];
  linkedCalculatorId?: string;
  references: Array<{ title: string; authority: string; url?: string }>;
}

export interface ValidationTemplateRecord {
  id: string;
  docType:
    | 'Validation Master Plan (VMP)'
    | 'Validation Protocol'
    | 'Validation Report'
    | 'URS'
    | 'Design Qualification (DQ)'
    | 'Installation Qualification (IQ)'
    | 'Operational Qualification (OQ)'
    | 'Performance Qualification (PQ)'
    | 'Cleaning Validation Protocol'
    | 'Analytical Method Validation (AMV)';
  title: string;
  lifecycleStage: string;
  scopeNote: string;
  sections: Array<{ heading: string; promptText: string }>;
}

export interface IndustrialValidationDoc {
  id: string;
  ownerUid: string;
  templateId: string;
  docType: ValidationTemplateRecord['docType'];
  title: string;
  equipmentOrProduct: string;
  status: IndustrialQARecordStatus;
  sections: Array<{ heading: string; content: string }>;
  isEducationalDraft: true;
  createdAt: string;
  updatedAt: string;
}

export interface PackagingResourceRecord {
  id: string;
  level: 'Primary' | 'Secondary' | 'Tertiary' | 'Closure & Security' | 'Serialization & Labeling' | 'Testing & CCIT';
  title: string;
  materials: string[];
  barrierProperties: string;
  typicalDosageForms: string[];
  regulatoryAndSerializationNotes: string;
  commonDefects: string[];
  leakOrIntegrityTests: string[];
}

export interface PlantZoneNode {
  id: string;
  name: string;
  group: 'Warehouse' | 'Production' | 'Support' | 'Quality' | 'Utilities';
  cleanroomGradeNote: string;
  pressureRelationNote: string;
  hvacNotes: string;
  materialFlowNext: string[];
  personnelFlowNote: string;
  contaminationRisks: string[];
  gridCol: number;
  gridRow: number;
  colSpan?: number;
}

export interface IndustrialCaseStudy {
  id: string;
  title: string;
  domain: 'Tablet Defects' | 'Cleaning Validation' | 'Sterility & HVAC' | 'Data Integrity' | 'Dissolution OOS' | 'Scale-Up Failure';
  difficulty: IndustrialLearningLevel;
  isSimulatedEducationalCase: true;
  scenarioBrief: string;
  observedData: string[];
  investigationPrompts: string[];
  expertAnalysis: string;
  rootCauseSummary: string;
  capaPlan: string[];
  gmpReferences: string[];
}

export interface IndustrialAssessmentQuestion {
  id: string;
  type: 'mcq' | 'multi-select' | 'true-false' | 'fill-blank' | 'equipment-id' | 'process-sequence' | 'viva';
  topic: string;
  difficulty: IndustrialLearningLevel;
  examTags: string[];
  question: string;
  options?: string[];
  correctAnswer: string | string[];
  explanation: string;
  reference: string;
}

export interface IndustrialCalcInput {
  calculatorId: string;
  inputs: Record<string, any>;
  saveToHistory?: boolean;
  label?: string;
}

export interface IndustrialCalcStep {
  label: string;
  formula: string;
  substitution: string;
  result: string;
}

export interface IndustrialCalcResult {
  calculatorId: string;
  calculatorTitle: string;
  primaryLabel: string;
  primaryValue: number | string;
  primaryUnit: string;
  secondaryMetrics: Array<{ label: string; value: number | string; unit?: string }>;
  steps: IndustrialCalcStep[];
  assumptions: string[];
  warnings: string[];
  chartData?: Array<Record<string, number | string>>;
  computedAt: string;
}

export interface IndustrialCalcHistoryRecord {
  id: string;
  ownerUid: string;
  calculatorId: string;
  label: string;
  inputs: Record<string, any>;
  result: IndustrialCalcResult;
  createdAt: string;
}

export interface IndustrialAssessmentAttempt {
  id: string;
  ownerUid: string;
  topicFilter: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  weakTopics: string[];
  completedAt: string;
}

export interface IndustrialCertificateRecord {
  id: string;
  ownerUid: string;
  recipientName: string;
  programTitle: string;
  topicsCompleted: number;
  averageQuizScore: number;
  issuedAt: string;
  disclaimer: string;
  isGovernmentRecognized: false;
}

export interface IndustrialUserProgress {
  ownerUid: string;
  completedTopicIds: string[];
  bookmarkedIds: string[];
  recentlyViewed: Array<{ id: string; title: string; section: IndustrialHubSectionId; viewedAt: string }>;
  completedWorkflowIds: string[];
  gmpChecklistChecked: Record<string, boolean>;
  caseStudiesRevealed: string[];
  quizAttempts: IndustrialAssessmentAttempt[];
  certificates: IndustrialCertificateRecord[];
  updatedAt: string;
}

export type IndustrialAITaskType =
  | 'concept_explanation'
  | 'manufacturing_workflow'
  | 'formula_walkthrough'
  | 'equipment_guide'
  | 'formulation_critique'
  | 'troubleshooting'
  | 'sop_draft'
  | 'qa_record_draft'
  | 'gmp_interpretation'
  | 'validation_outline'
  | 'qc_method_guide'
  | 'packaging_guidance'
  | 'case_study_coach'
  | 'exam_viva_tutor';

export interface IndustrialAIResponse {
  jobId: string;
  taskType: IndustrialAITaskType;
  model: string;
  answerMarkdown: string;
  factsAndPrinciples: string[];
  assumptionsAndDependencies: string[];
  hypothesesToVerify: string[];
  suggestedReferences: string[];
  verificationDisclaimer: string;
  createdAt: string;
}

export interface IndustrialHubSettings {
  aiEnabled: boolean;
  aiDailyQuotaFree: number;
  aiDailyQuotaPro: number;
  requireEditorialApproval: boolean;
  allowUserCertificates: boolean;
  certificateMinTopics: number;
  certificateMinScorePercent: number;
  enabledSections: Record<IndustrialHubSectionId, boolean>;
  disclaimerBannerText: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface IndustrialAdminAuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt: string;
}

export interface IndustrialBootstrapPayload {
  topics: IndustrialTopicRecord[];
  workflows: ManufacturingWorkflow[];
  excipients: ExcipientRoleEntry[];
  troubleshooting: FormulationTroubleshootingEntry[];
  gmpResources: GmpDomainResource[];
  qcTechniques: QCTechniqueRecord[];
  validationTemplates: ValidationTemplateRecord[];
  packagingResources: PackagingResourceRecord[];
  plantZones: PlantZoneNode[];
  caseStudies: IndustrialCaseStudy[];
  assessments: IndustrialAssessmentQuestion[];
  sops: Array<{ id: string; sopNumber: string; title: string; category: string; version: string; summary: string; sections: Array<{ heading: string; content: string }> }>;
  settings: IndustrialHubSettings;
  userProgress?: IndustrialUserProgress;
  counts: Record<string, number>;
}

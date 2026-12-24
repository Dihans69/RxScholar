/**
 * RxScholar — Advanced Pharmacovigilance Center TypeScript Definitions
 * Strictly separates genuine user-submitted reports from educational simulations,
 * de-identified analytics from patient identity fields, and AI-assisted drafts from
 * qualified human-approved safety assessments.
 */

export type PVUserRole =
  | 'public_reporter'
  | 'healthcare_professional'
  | 'pv_reviewer'
  | 'medical_reviewer'
  | 'pv_admin'
  | 'super_admin';

export type PVReporterCategory =
  | 'Healthcare professional'
  | 'Pharmacist'
  | 'Physician'
  | 'Nurse'
  | 'Dentist'
  | 'Patient / Consumer'
  | 'Caregiver'
  | 'Pharmaceutical company representative'
  | 'Authorized pharmacovigilance officer'
  | 'Other permitted reporter';

export type PVReportPathway =
  | 'adr_hcp'
  | 'adr_patient'
  | 'adverse_event'
  | 'vaccine_aefi'
  | 'pregnancy_lactation'
  | 'paediatric'
  | 'geriatric'
  | 'medication_error'
  | 'product_quality'
  | 'lack_of_efficacy';

export type PVLanguage = 'en' | 'hi' | 'bn';

export type PVSeriousnessCriterion =
  | 'death'
  | 'life_threatening'
  | 'hospitalization'
  | 'disability_incapacity'
  | 'congenital_anomaly'
  | 'other_medically_important';

export type PVSeverityLevel = 'mild' | 'moderate' | 'severe' | 'not_assessed';

export type PVOutcome =
  | 'recovered'
  | 'recovering'
  | 'not_recovered'
  | 'recovered_with_sequelae'
  | 'fatal'
  | 'unknown';

export type PVDechallengeRechallenge = 'yes' | 'no' | 'not_applicable' | 'unknown';

export type PVCaseStatus =
  | 'Draft'
  | 'Received'
  | 'Awaiting Validation'
  | 'Incomplete'
  | 'Duplicate Under Review'
  | 'Validated'
  | 'Medical Review'
  | 'Assessment Pending'
  | 'Follow-up Required'
  | 'Quality Review'
  | 'Closed'
  | 'Archived';

export type PVWHOUMCCategory =
  | 'Certain'
  | 'Probable / Likely'
  | 'Possible'
  | 'Unlikely'
  | 'Conditional / Unclassified'
  | 'Unassessable / Unclassifiable';

export type PVSignalStatus =
  | 'New potential signal'
  | 'Under investigation'
  | 'Validated for further assessment'
  | 'Not supported'
  | 'Known risk'
  | 'Closed';

export type PVAlertPriority = 'Critical' | 'High' | 'Moderate' | 'Informational';

export type PVMedicationErrorType =
  | 'Prescribing error'
  | 'Dispensing error'
  | 'Administration error'
  | 'Wrong dose'
  | 'Wrong medicine'
  | 'Wrong route'
  | 'Wrong patient'
  | 'Near miss'
  | 'Prevented error';

export interface PVSuspectedProduct {
  id: string;
  classification: 'suspected' | 'concomitant' | 'interacting';
  brandName?: string;
  genericName: string;
  activeIngredient?: string;
  strength?: string;
  dosageForm?: string;
  dose?: string;
  route?: string;
  frequency?: string;
  indication?: string;
  startDate?: string;
  stopDate?: string;
  batchNumber?: string;
  manufacturer?: string;
  expiryDate?: string;
  /** AEFI specific */
  doseNumber?: string;
  administrationSite?: string;
}

export interface PVReactionItem {
  id: string;
  verbatimTerm: string;
  reactionTerm: string;
  onsetDate?: string;
  endDate?: string;
  durationText?: string;
  clinicalFindings?: string;
  laboratoryFindings?: string;
  treatmentProvided?: string;
  outcome: PVOutcome;
  dechallenge: PVDechallengeRechallenge;
  rechallenge: PVDechallengeRechallenge;
}

export interface PVAttachmentRecord {
  id: string;
  reportId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category:
    | 'laboratory_report'
    | 'clinical_note'
    | 'discharge_summary'
    | 'prescription'
    | 'product_defect_photo'
    | 'other';
  storagePath: string;
  uploadedBy: string;
  uploadedAt: string;
  accessRestricted: true;
}

export interface PVPatientInfo {
  /** Pseudonymous / coded identifier — avoid full legal names in general views */
  codedIdentifier: string;
  initials?: string;
  ageYears?: number | null;
  ageGroup?:
    | 'neonate'
    | 'infant'
    | 'child'
    | 'adolescent'
    | 'adult'
    | 'elderly'
    | 'unknown';
  dateOfBirth?: string;
  sex?: 'male' | 'female' | 'intersex' | 'other' | 'unknown' | 'prefer_not_to_say';
  weightKg?: number | null;
  medicalHistory?: string;
  pregnancyStatus?: 'not_applicable' | 'pregnant' | 'not_pregnant' | 'unknown';
  lactationStatus?: 'not_applicable' | 'lactating' | 'not_lactating' | 'unknown';
  comorbidities?: string;
}

export interface PVReporterInfo {
  nameOrIdentifier: string;
  category: PVReporterCategory;
  institution?: string;
  department?: string;
  contactEmail?: string;
  contactPhone?: string;
  country: string;
  state?: string;
  reportingDate: string;
  isContactProvided: boolean;
}

export interface PVReportSpecialDetails {
  /** Vaccine AEFI */
  vaccineName?: string;
  vaccineLotNumber?: string;
  vaccineDoseNumber?: string;
  /** Pregnancy / Lactation */
  gestationalWeekAtExposure?: number | null;
  maternalOutcome?: string;
  fetalOutcome?: string;
  infantOutcome?: string;
  /** Medication Error */
  errorType?: PVMedicationErrorType;
  errorStage?: string;
  reachedPatient?: boolean;
  /** Product Quality */
  packagingIssue?: string;
  storageConditions?: string;
  defectDescription?: string;
  /** Lack of Efficacy */
  confoundingFactors?: string;
  prescribedDuration?: string;
}

export interface PVReportRecord {
  id: string;
  /** Strictly internal RxScholar reference ID — NEVER an official PvPI number */
  internalCaseId: string;
  ownerUid: string;
  ownerEmail?: string;
  isInitial: boolean;
  parentCaseId?: string;
  pathway: PVReportPathway;
  language: PVLanguage;
  reporterCategory: PVReporterCategory;
  status: PVCaseStatus;
  patient: PVPatientInfo;
  products: PVSuspectedProduct[];
  concomitantMedicines: PVSuspectedProduct[];
  reactions: PVReactionItem[];
  reporter: PVReporterInfo;
  seriousnessCriteria: PVSeriousnessCriterion[];
  isSerious: boolean;
  severity: PVSeverityLevel;
  overallOutcome: PVOutcome;
  narrative: string;
  specialDetails?: PVReportSpecialDetails;
  attachments: PVAttachmentRecord[];
  consentAcknowledged: boolean;
  privacyNoticeAccepted: boolean;
  isEducationalSimulation: boolean;
  regulatorySubmissionStatus: 'not_submitted_to_regulator';
  regulatorySubmissionNote: string;
  receiptId?: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
}

export interface PVReportReceipt {
  receiptId: string;
  reportId: string;
  internalCaseId: string;
  ownerUid: string;
  pathway: PVReportPathway;
  submittedAt: string;
  isSerious: boolean;
  seriousnessCriteria: PVSeriousnessCriterion[];
  severity: PVSeverityLevel;
  productCount: number;
  reactionCount: number;
  regulatoryNotice: string;
  emergencyGuidance?: string;
}

export interface PVValidationResult {
  caseId: string;
  isValidMinimumICSR: boolean;
  status: 'valid' | 'incomplete' | 'potential_duplicate' | 'requires_manual_review';
  minimumElements: {
    identifiablePatient: boolean;
    identifiableReporter: boolean;
    suspectedProduct: boolean;
    suspectedReaction: boolean;
  };
  missingFields: string[];
  pvpiChecklistMissing: string[];
  warnings: string[];
  validatedAt: string;
  validatedBy: string;
}

export interface PVDuplicateCandidate {
  id: string;
  caseId: string;
  candidateCaseId: string;
  candidateInternalCaseId: string;
  similarityScore: number;
  matchedFields: string[];
  status: 'pending_review' | 'confirmed_duplicate' | 'not_duplicate' | 'linked' | 'merged';
  reviewedBy?: string;
  reviewedAt?: string;
  resolutionNote?: string;
  createdAt: string;
}

export interface PVFollowUpRecord {
  id: string;
  caseId: string;
  internalCaseId: string;
  versionNumber: number;
  requestedInformation: string;
  reason: string;
  requestDate: string;
  dueDate?: string;
  assignedReviewer?: string;
  responseStatus: 'requested' | 'in_progress' | 'received' | 'overdue' | 'closed';
  responseText?: string;
  responseReceivedDate?: string;
  attachments: PVAttachmentRecord[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PVCodeAssignment {
  id: string;
  caseId: string;
  targetType: 'reaction' | 'drug';
  targetId: string;
  verbatimText: string;
  terminologySystem:
    | 'RxScholar Basic Classification (Unlicensed)'
    | 'ATC / INN'
    | 'MedDRA (Licensed Integration Required)'
    | 'WHO-ART (Authorized Integration Required)';
  terminologyVersion: string;
  codedCode: string;
  codedTerm: string;
  hierarchyPath: string[];
  assignedBy: string;
  assignedAt: string;
  isLicenseVerified: boolean;
}

export interface PVWHOUMCAssessment {
  method: 'WHO-UMC';
  category: PVWHOUMCCategory;
  prompts: {
    temporalRelationship: string;
    alternativeExplanations: string;
    dechallengeResponse: string;
    rechallengeResponse: string;
    biologicalPlausibility: string;
    knownReactionInfo: string;
    clinicalEvidence: string;
    documentationCompleteness: string;
  };
}

export interface PVNaranjoAssessment {
  method: 'Naranjo (Educational/Optional)';
  responses: Record<number, 'yes' | 'no' | 'unknown'>;
  itemScores: Record<number, number>;
  totalScore: number;
  interpretation: 'Definite (≥9)' | 'Probable (5-8)' | 'Possible (1-4)' | 'Doubtful (≤0)';
}

export interface PVCaseAssessmentRecord {
  id: string;
  caseId: string;
  method: 'WHO-UMC' | 'Naranjo (Educational/Optional)';
  whoUmc?: PVWHOUMCAssessment;
  naranjo?: PVNaranjoAssessment;
  finalCategory: string;
  justification: string;
  evidenceReviewed: string;
  reviewerComments?: string;
  assessorUid: string;
  assessorEmail: string;
  approvalStatus: 'draft' | 'pending_medical_review' | 'approved' | 'rejected';
  approvedByUid?: string;
  approvedByEmail?: string;
  approvedAt?: string;
  aiAssisted: boolean;
  requiresHumanVerification: boolean;
  versionNumber: number;
  createdAt: string;
}

export interface PVCaseVersionSnapshot {
  versionNumber: number;
  changedBy: string;
  changedAt: string;
  changeReason: string;
  status: PVCaseStatus;
  snapshotSummary: string;
}

export interface PVCaseAuditLog {
  id: string;
  caseId: string;
  internalCaseId: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  details: string;
  sensitiveAccess?: boolean;
  timestamp: string;
}

export interface PVCaseRecord {
  id: string;
  reportId: string;
  internalCaseId: string;
  ownerUid: string;
  isInitial: boolean;
  parentCaseId?: string;
  linkedCaseIds: string[];
  mergedIntoCaseId?: string;
  receiptDate: string;
  source: string;
  pathway: PVReportPathway;
  reporterCategory: PVReporterCategory;
  status: PVCaseStatus;
  priority: 'urgent' | 'high' | 'routine';
  patientCodedId: string;
  suspectedDrugs: string[];
  reactionTerms: string[];
  isSerious: boolean;
  seriousnessCriteria: PVSeriousnessCriterion[];
  severity: PVSeverityLevel;
  overallOutcome: PVOutcome;
  assignedReviewerUid?: string;
  assignedReviewerEmail?: string;
  medicalReviewStatus: 'pending' | 'in_review' | 'approved' | 'clarification_needed';
  causalityStatus: 'pending' | 'drafted' | 'approved';
  latestWhoUmcCategory?: PVWHOUMCCategory;
  narrative: string;
  narrativeAiAssisted: boolean;
  isEducationalSimulation: boolean;
  validation?: PVValidationResult;
  duplicateFlagsCount: number;
  followUpCount: number;
  codingCount: number;
  assessmentCount: number;
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PVSignalStatisticsInput {
  datasetSource: string;
  timeWindow: string;
  inclusionCriteria: string;
  exclusionCriteria: string;
  missingDataNote: string;
  drugName: string;
  eventTerm: string;
  /** 2x2 contingency table: a = drug+event, b = drug+other, c = other+event, d = other+other */
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface PVSignalStatisticsResult {
  input: PVSignalStatisticsInput;
  totalReportsN: number;
  continuityCorrectionApplied: boolean;
  prr: { estimate: number; ciLow: number; ciHigh: number; numerator: number; denominator: number };
  ror: { estimate: number; ciLow: number; ciHigh: number; numerator: number; denominator: number };
  chiSquareYates: number;
  fisherExactTwoSidedP: number;
  informationComponent: { ic: number; ic025: number; ic975: number; expected: number };
  ebgmStatus: string;
  screeningCriteriaMet: boolean;
  limitations: string[];
  computedAt: string;
}

export interface PVSafetySignalRecord {
  id: string;
  drugName: string;
  eventTerm: string;
  status: PVSignalStatus;
  statistics: PVSignalStatisticsResult;
  workflowStep: number;
  reviewNotes: string;
  confoundingAssessment: string;
  clinicalPlausibility: string;
  literatureSummary: string;
  decisionRationale?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PVSafetyAlertRecord {
  id: string;
  title: string;
  productName: string;
  description: string;
  source: string;
  sourceUrl: string;
  issuingAuthority: string;
  publicationDate: string;
  jurisdiction: string;
  reviewDate?: string;
  alertStatus: 'draft' | 'published' | 'under_review' | 'archived';
  priority: PVAlertPriority;
  category:
    | 'New safety information'
    | 'Drug label update'
    | 'Regulatory warning'
    | 'Contraindication update'
    | 'Recall notice'
    | 'Drug interaction'
    | 'Risk minimization';
  audience: string[];
  approvedBy?: string;
  approvedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PVDrugSafetyProfile {
  drugName: string;
  genericName: string;
  activeIngredients: string[];
  drugClass?: string;
  jurisdiction: string;
  sources: Array<{
    name: string;
    url: string;
    publicationDate?: string;
    retrievedAt: string;
    limitation: string;
  }>;
  knownAdverseReactions: string[];
  seriousSafetyConcerns: string[];
  boxedWarnings: string[];
  contraindications: string[];
  interactionsSummary: string[];
  regulatoryCommunications: Array<{
    title: string;
    authority: string;
    date: string;
    url: string;
  }>;
  internalAggregateStats: {
    realCaseCount: number;
    educationalSimulationCount: number;
    seriousCount: number;
    nonSeriousCount: number;
    disclaimer: string;
  };
  disclaimer: string;
}

export interface PVNotificationRecord {
  id: string;
  recipientUid?: string;
  targetRole?: string;
  severity: 'urgent' | 'high' | 'info';
  title: string;
  message: string;
  relatedCaseId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface PVSettingsConfig {
  id: 'global';
  enabledPathways: PVReportPathway[];
  enabledLanguages: PVLanguage[];
  mandatoryPatientFields: string[];
  mandatoryHcpFields: string[];
  maxAttachmentSizeMb: number;
  allowedAttachmentMimeTypes: string[];
  consentText: string;
  privacyNoticeText: string;
  emergencyGuidanceText: string;
  duplicateSimilarityThreshold: number;
  signalPrrThreshold: number;
  signalMinCaseCount: number;
  aiAssistantEnabled: boolean;
  aiDeidentifyByDefault: boolean;
  aiRequireHumanApproval: boolean;
  meddraLicenseStatus: 'unlicensed_basic_mode' | 'licensed_configured';
  meddraVersionLabel: string;
  e2bR3ExportEnabled: boolean;
  retentionPolicyYears: number;
  retentionNote: string;
  pvpiOfficialReferences: Array<{
    title: string;
    url: string;
    description: string;
    lastVerifiedNote: string;
  }>;
  pvpiContactNotice: string;
  updatedBy: string;
  updatedAt: string;
}

export interface PVTerminologyEntry {
  id: string;
  system: 'RxScholar Basic Classification (Unlicensed)' | 'ATC / INN';
  code: string;
  term: string;
  hierarchy: string[];
  synonyms: string[];
  version: string;
  isLicenseVerified: boolean;
}

export interface PVRegulatoryDocumentRecord {
  id: string;
  docType:
    | 'ICSR Narrative'
    | 'Case Assessment Report'
    | 'Signal Evaluation Report'
    | 'Drug Safety Summary'
    | 'Risk Management Plan'
    | 'PSUR / PBRER Draft'
    | 'Safety Communication Draft'
    | 'PV SOP Template'
    | 'Literature Review Report';
  title: string;
  drugName?: string;
  reportingPeriod?: string;
  standardReference:
    | 'ICH E2A'
    | 'ICH E2B(R3)'
    | 'ICH E2C(R2)'
    | 'ICH E2D'
    | 'ICH E2E'
    | 'WHO-UMC'
    | 'PvPI Guidance';
  version: string;
  content: string;
  status: 'draft' | 'in_review' | 'approved';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PVAIJobRecord {
  id: string;
  userId: string;
  taskType:
    | 'extract_case'
    | 'summarize_case'
    | 'missing_fields'
    | 'suggest_coding'
    | 'draft_narrative'
    | 'summarize_literature'
    | 'signal_draft'
    | 'training_case'
    | 'educational_mcq'
    | 'chat';
  caseId?: string;
  deidentifiedPayloadUsed: boolean;
  modelUsed: string;
  success: boolean;
  aiAssisted: true;
  requiresHumanVerification: true;
  errorMessage?: string;
  durationMs: number;
  createdAt: string;
}

export interface PVAdminAuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  section: string;
  details: string;
  timestamp: string;
}

export interface PVAnalyticsSummary {
  totalReports: number;
  realReports: number;
  simulationReports: number;
  awaitingReview: number;
  validatedCases: number;
  requiringFollowUp: number;
  seriousCases: number;
  nonSeriousCases: number;
  awaitingCausality: number;
  completedAssessments: number;
  signalsUnderReview: number;
  publishedAlerts: number;
  bySeriousness: Array<{ name: string; count: number }>;
  byStatus: Array<{ name: string; count: number }>;
  byPathway: Array<{ name: string; count: number }>;
  byReporterCategory: Array<{ name: string; count: number }>;
  byAgeGroup: Array<{ name: string; count: number }>;
  bySex: Array<{ name: string; count: number }>;
  bySuspectedDrug: Array<{ name: string; count: number }>;
  byReactionCategory: Array<{ name: string; count: number }>;
  overTime: Array<{ month: string; count: number }>;
  missingDataCounts: {
    missingAgeGroup: number;
    missingSex: number;
    missingOutcome: number;
    missingOnsetDate: number;
  };
  limitationsNote: string;
}

export interface PVE2BR3ValidationResult {
  caseId: string;
  internalCaseId: string;
  schemaVersion: 'ICH E2B(R3) Readiness Structure (Not Regulator-Certified)';
  isReadyForDraftExport: boolean;
  validationErrors: string[];
  validationWarnings: string[];
  mappedPayload: Record<string, unknown>;
  xmlPreview: string;
  disclaimer: string;
}

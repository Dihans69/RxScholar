export type ClinicalSpecialty =
  | 'Cardiology'
  | 'Infectious Disease'
  | 'Endocrinology'
  | 'Anticoagulation'
  | 'Pulmonology'
  | 'Psychiatry & Toxicology'
  | 'Renal & Electrolytes'
  | 'Pediatrics';

export type CaseDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type CaseStage = 'chart' | 'diagnosis' | 'intervention' | 'debrief';

export interface PatientVital {
  label: string;
  value: string;
  unit?: string;
  flag?: 'high' | 'low' | 'critical' | 'normal';
  referenceRange?: string;
}

export interface PatientLab {
  name: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag?: 'high' | 'low' | 'critical' | 'normal';
  panel: string;
}

export interface CurrentMedication {
  name: string;
  dose: string;
  route: string;
  frequency: string;
  indication: string;
  note?: string;
}

export interface WorkupOption {
  id: string;
  label: string;
  category: 'Lab' | 'Imaging' | 'History' | 'Physical';
  yieldType: 'essential' | 'helpful' | 'unnecessary';
  resultText: string;
  clinicalTakeaway: string;
}

export interface DiagnosisOption {
  id: string;
  label: string;
  isCorrect: boolean;
  rationale: string;
}

export interface DrpOption {
  id: string;
  category:
    | 'Drug-Drug Interaction'
    | 'Improper Dose'
    | 'Untreated Indication'
    | 'Adverse Drug Reaction'
    | 'Contraindication / Precaution'
    | 'Inappropriate Therapy'
    | 'Non-Adherence'
    | 'Monitoring Needed';
  statement: string;
  isCorrect: boolean;
  rationale: string;
}

export interface InterventionOption {
  id: string;
  actionType: 'Start' | 'Discontinue' | 'Adjust Dose' | 'Hold' | 'Substitute' | 'Supportive';
  order: string;
  classification: 'optimal' | 'acceptable' | 'suboptimal' | 'harmful';
  rationale: string;
  safetyAlert?: string;
}

export interface MonitoringOption {
  id: string;
  parameter: string;
  timeframe: string;
  isRequired: boolean;
  rationale: string;
}

export interface CounselingOption {
  id: string;
  point: string;
  isEssential: boolean;
  rationale: string;
}

export interface CaseCalculatorPreset {
  type: 'cockcroft-gault' | 'curb-65' | 'pediatric-dose';
  title: string;
  description: string;
  defaults: Record<string, number | string>;
}

export interface ClinicalCaseScenario {
  id: string;
  code: string;
  title: string;
  specialty: ClinicalSpecialty;
  difficulty: CaseDifficulty;
  estimatedMinutes: number;
  setting: string;
  chiefComplaint: string;
  hpi: string;
  patient: {
    initials: string;
    ageDisplay: string;
    sex: 'Male' | 'Female';
    weightKg: number;
    heightCm: number;
    allergies: Array<{ substance: string; reaction: string; severity: 'Severe' | 'Moderate' | 'Mild' | 'NKDA' }>;
    pastMedicalHistory: string[];
    socialHistory: string;
    renalBaseline: string;
    hepaticBaseline: string;
  };
  vitals: PatientVital[];
  baselineLabs: PatientLab[];
  physicalExam: string[];
  medications: CurrentMedication[];
  workupOptions: WorkupOption[];
  diagnosisOptions: DiagnosisOption[];
  drpOptions: DrpOption[];
  interventionOptions: InterventionOption[];
  monitoringOptions: MonitoringOption[];
  counselingOptions: CounselingOption[];
  calculator?: CaseCalculatorPreset;
  pharmacologyPearls: string[];
  guidelineReferences: string[];
  crossLinks: Array<{ label: string; tab: string; note: string }>;
}

export interface CaseSubmissionDraft {
  orderedWorkupIds: string[];
  selectedDiagnosisId: string | null;
  selectedDrpIds: string[];
  selectedInterventionIds: string[];
  selectedMonitoringIds: string[];
  selectedCounselingIds: string[];
  clinicalNote: string;
}

export interface CaseScoreBreakdown {
  diagnosisScore: number; // 0-30
  drpScore: number; // 0-20
  interventionScore: number; // 0-30
  monitoringCounselingScore: number; // 0-20
  workupEfficiencyNote: string;
  totalScore: number; // 0-100
  gradeLabel: 'Mastery' | 'Proficient' | 'Developing' | 'Needs Review';
  harmfulAlerts: Array<{ order: string; alert: string }>;
  missedEssentialInterventions: string[];
  missedDrps: string[];
  missedMonitoring: string[];
  missedCounseling: string[];
}

export interface ClinicalCaseAttemptRecord {
  id: string;
  userId: string;
  caseId: string;
  caseTitle: string;
  specialty: ClinicalSpecialty;
  difficulty: CaseDifficulty;
  selectedDiagnosisId: string;
  selectedDrpIds: string[];
  selectedInterventionIds: string[];
  selectedMonitoringIds: string[];
  selectedCounselingIds: string[];
  orderedWorkupIds: string[];
  clinicalNote: string;
  score: CaseScoreBreakdown;
  completedAt: string;
  durationSeconds: number;
}

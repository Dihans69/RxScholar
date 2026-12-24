export type PharmaLabStatus = 'Draft' | 'Review' | 'Published' | 'Archived';
export type PharmaLabLevel = 'Basic' | 'Intermediate' | 'Advanced';

export type PharmaLabSectionId =
  | 'dashboard'
  | 'analysis'
  | 'instruments'
  | 'calculators'
  | 'chromatography'
  | 'characterization'
  | 'formulation'
  | 'experiments'
  | 'notebook'
  | 'data-analysis'
  | 'ai-assistant'
  | 'hplc-sst'
  | 'chromatogram-analyzer'
  | 'gc-hptlc-center'
  | 'dissolution-center'
  | 'pharma-suite';

export interface PharmaLabCategory {
  id: string;
  title: string;
  description: string;
  sectionId: PharmaLabSectionId;
  itemCount: number;
  order: number;
  status: PharmaLabStatus;
  membershipTier: 'free' | 'pro';
}

export interface PharmaLabLevelContent {
  summary: string;
  keyTakeaways: string[];
  studyFocus: string;
}

export interface PharmaLabTopic {
  id: string;
  title: string;
  group: 'Classical Analysis' | 'Instrumental Analysis';
  categoryId: string;
  definition: string;
  principle: string;
  instrumentation: string;
  workingMechanism: string;
  procedure: string[];
  applications: string[];
  advantages: string[];
  limitations: string[];
  calculations: string[];
  interpretation: string;
  commonErrors: string[];
  troubleshooting: string[];
  references: string[];
  levels: Record<PharmaLabLevel, PharmaLabLevelContent>;
  relatedInstrumentIds: string[];
  relatedCalculatorIds: string[];
  status: PharmaLabStatus;
  membershipTier: 'free' | 'pro';
  tags: string[];
  updatedAt?: string;
}

export interface PharmaLabInstrumentComponent {
  name: string;
  function: string;
  specifications?: string;
}

export interface PharmaLabInstrumentRecord {
  id: string;
  name: string;
  abbreviation: string;
  category: string;
  linked3dEquipmentId?: string;
  linkedLabKbId?: string;
  imageUrl?: string;
  has3DModel: boolean;
  principle: string;
  components: PharmaLabInstrumentComponent[];
  workingProcedure: string[];
  applications: string[];
  calibrationConcepts: string[];
  maintenance: string[];
  troubleshooting: Array<{ symptom: string; cause: string; action: string }>;
  safetyPrecautions: string[];
  references: string[];
  status: PharmaLabStatus;
  membershipTier: 'free' | 'pro';
}

export type PharmaCalcCategory =
  | 'concentration'
  | 'analytical'
  | 'dissolution'
  | 'formulation'
  | 'unit-conversion';

export type PharmaCalcFieldType = 'number' | 'select' | 'text' | 'textarea';

export interface PharmaCalcFieldDef {
  key: string;
  label: string;
  type: PharmaCalcFieldType;
  unit?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string | number;
  helperText?: string;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: string;
}

export interface PharmaCalcDefinition {
  id: string;
  category: PharmaCalcCategory;
  title: string;
  shortDescription: string;
  formulaDisplay: string;
  roundingRule: string;
  significantFigures: number;
  fields: PharmaCalcFieldDef[];
  exampleInputs: Record<string, string | number>;
  enabled?: boolean;
  membershipTier?: 'free' | 'pro';
}

export interface PharmaCalcStep {
  stepNumber: number;
  label: string;
  expression: string;
  result: string;
}

export interface PharmaCalcOutputMetric {
  label: string;
  value: string | number;
  unit?: string;
  status?: 'normal' | 'pass' | 'fail' | 'warning';
}

export interface PharmaCalcResult {
  calculatorId: string;
  calculatorTitle: string;
  category: PharmaCalcCategory;
  timestamp: string;
  inputs: Record<string, string | number>;
  formulaUsed: string;
  steps: PharmaCalcStep[];
  primaryLabel: string;
  primaryValue: number | null;
  primaryFormatted: string;
  primaryUnit: string;
  significantFigures: number;
  roundingRule: string;
  secondaryMetrics: PharmaCalcOutputMetric[];
  interpretation: string;
  warnings: string[];
  profilePoints?: Array<{ time: number; rawPercent: number; cumulativePercent: number }>;
}

export interface PharmaCalcHistoryEntry {
  id: string;
  userId: string;
  calculatorId: string;
  calculatorTitle: string;
  category: PharmaCalcCategory;
  label: string;
  inputs: Record<string, string | number>;
  primaryFormatted: string;
  primaryUnit: string;
  formulaUsed: string;
  interpretation: string;
  steps: PharmaCalcStep[];
  secondaryMetrics: PharmaCalcOutputMetric[];
  createdAt: string;
}

export interface PharmaNotebookAttachment {
  id: string;
  name: string;
  type: string;
  sizeBytes: number;
  note?: string;
}

export interface PharmaNotebookRevision {
  version: number;
  editedAt: string;
  editedBy: string;
  changeSummary: string;
  snapshot: {
    title: string;
    aim: string;
    materials: string[];
    procedure: string;
    observations: string;
    calculationsSummary: string;
    conclusion: string;
    status: 'Draft' | 'Completed' | 'Reviewed';
  };
}

export interface PharmaNotebookEntry {
  id: string;
  userId: string;
  authorName: string;
  experimentCode: string;
  title: string;
  aim: string;
  materials: string[];
  procedure: string;
  observations: string; // Strictly user-entered laboratory observations
  aiExplanation?: string; // Clearly separated AI-generated explanation
  calculationsSummary: string;
  linkedCalculationIds: string[];
  attachments: PharmaNotebookAttachment[];
  conclusion: string;
  status: 'Draft' | 'Completed' | 'Reviewed';
  createdAt: string;
  updatedAt: string;
  originalRecordSnapshot: PharmaNotebookRevision['snapshot'];
  editHistory: PharmaNotebookRevision[];
  tags: string[];
}

export interface PharmaUserProgress {
  userId: string;
  completedTopicIds: string[];
  bookmarkedTopicIds: string[];
  bookmarkedInstrumentIds: string[];
  recentlyAccessedTools: Array<{ id: string; title: string; section: PharmaLabSectionId; accessedAt: string }>;
  updatedAt: string;
}

export interface PharmaLabSettings {
  aiEnabled: boolean;
  aiDailyLimitFree: number;
  aiDailyLimitPro: number;
  aiSystemNotice: string;
  defaultLearningLevel: PharmaLabLevel;
  disabledCalculatorIds: string[];
  enabledSections: PharmaLabSectionId[];
  proOnlySections: PharmaLabSectionId[];
  phase2SstReserved: boolean;
  updatedAt: string;
}

export interface PharmaLabBootstrapPayload {
  categories: PharmaLabCategory[];
  topics: PharmaLabTopic[];
  instruments: PharmaLabInstrumentRecord[];
  calculators: PharmaCalcDefinition[];
  settings: PharmaLabSettings;
  history: PharmaCalcHistoryEntry[];
  notebook: PharmaNotebookEntry[];
  progress: PharmaUserProgress;
}

export type PharmaLabAITaskType =
  | 'concept_explanation'
  | 'calculation_walkthrough'
  | 'troubleshooting'
  | 'experiment_design'
  | 'data_interpretation'
  | 'instrument_guide';

export interface PharmaLabAIResponse {
  answer: string;
  keyPoints: string[];
  citations: string[];
  source: 'gemini' | 'structured-reference';
  disclaimer: string;
  model?: string;
}

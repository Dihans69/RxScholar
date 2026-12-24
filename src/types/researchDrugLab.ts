/**
 * RxScholar — Advanced Research Lab & Complete Drug Lab TypeScript Definitions
 * Strictly separates verified experimental/literature records, computed descriptors,
 * planned vs observed experiments, and illustrative educational mathematical simulations.
 */

export type ResearchLabProjectType =
  | 'Experimental Pharmacy Research'
  | 'Drug Formulation Study'
  | 'Pharmacology Research'
  | 'Medicinal Chemistry Research'
  | 'Computational Drug Design'
  | 'Analytical Method Development'
  | 'Nanotechnology Research'
  | 'Clinical Pharmacy Research'
  | 'Systematic Literature Review'
  | 'Academic Thesis Research'
  | 'PhD Dissertation Project'
  | 'Bioinformatics Research';

export type ResearchDataSourceId =
  | 'pubmed'
  | 'europe_pmc'
  | 'crossref'
  | 'openalex'
  | 'clinicaltrials'
  | 'semantic_scholar'
  | 'pubchem'
  | 'uniprot'
  | 'pdb'
  | 'chembl'
  | 'alphafold'
  | 'openfda'
  | 'dailymed';

export interface ScientificProvenance {
  sourceName: string;
  sourceId?: string;
  sourceUrl?: string;
  retrievedAt: string;
  dataOrigin: 'Verified Source' | 'Calculated' | 'Experimental' | 'Illustrative Simulation' | 'AI Synthesis';
  disclaimer?: string;
}

export interface LiveLiteratureRecord {
  id: string;
  source: ResearchDataSourceId;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  openAlexId?: string;
  nctId?: string;
  title: string;
  authors: string[];
  journal: string;
  publicationYear?: number;
  publicationDate?: string;
  abstract: string;
  citationCount?: number;
  isOpenAccess?: boolean;
  pdfUrl?: string;
  sourceUrl: string;
  studyType?: string;
  meshTerms?: string[];
  clinicalPhase?: string;
  recruitmentStatus?: string;
  provenance: ScientificProvenance;
}

export interface SavedLiteratureCollection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  projectId?: string;
  paperIds: string[];
  papers: LiveLiteratureRecord[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ResearchGapReportItem {
  id: string;
  gapStatement: string;
  category:
    | 'Methodological Gap'
    | 'Mechanistic Gap'
    | 'Formulation & Delivery Gap'
    | 'Translational / Clinical Gap'
    | 'Population & Safety Gap'
    | 'Analytical Validation Gap';
  supportingPaperIds: string[];
  supportingCitations: string[];
  confidenceNote: string;
  proposedStudyDirection: string;
  evidenceClassification: 'Verified Source Finding' | 'AI Gap Inference';
}

export interface ResearchQuestionRecord {
  id: string;
  userId: string;
  projectId?: string;
  framework: 'PICO' | 'FINER' | 'SPIDER' | 'Hypothesis-Driven';
  topic: string;
  researchQuestion: string;
  nullHypothesis: string;
  alternativeHypothesis: string;
  variables: {
    independent: string[];
    dependent: string[];
    confounding: string[];
  };
  feasibilityCheck: {
    scoreOutOf10: number;
    timeEstimateWeeks: number;
    requiredEquipment: string[];
    keyRisks: string[];
    ethicalConsiderations: string[];
  };
  status: 'draft' | 'validated' | 'active';
  createdAt: string;
}

export type DoEDesignMethod =
  | 'Full Factorial'
  | 'Fractional Factorial'
  | 'Box-Behnken'
  | 'Central Composite'
  | 'Mixture Design'
  | 'Screening Design';

export interface DoEFactorSpec {
  id: string;
  name: string;
  unit: string;
  lowLevel: number;
  centerLevel: number;
  highLevel: number;
}

export interface DoEResponseSpec {
  id: string;
  name: string;
  unit: string;
  targetGoal: 'maximize' | 'minimize' | 'target' | 'in_range';
  targetValue?: number;
}

export interface DoERunRow {
  runOrder: number;
  stdOrder: number;
  block: number;
  factorValues: Record<string, number>;
  codedValues: Record<string, number>;
  /** Strictly null until user records actual laboratory observation */
  observedResponses: Record<string, number | null>;
  runStatus: 'planned' | 'completed' | 'excluded';
  notes?: string;
  recordedAt?: string;
}

export interface DoEExperimentDesign {
  id: string;
  userId: string;
  projectId?: string;
  title: string;
  method: DoEDesignMethod;
  factors: DoEFactorSpec[];
  responses: DoEResponseSpec[];
  runs: DoERunRow[];
  createdAt: string;
  updatedAt: string;
}

export type FormulationTypeCategory =
  | 'Tablets'
  | 'Capsules'
  | 'Liquids & Solutions'
  | 'Suspensions'
  | 'Emulsions'
  | 'Topicals & Creams'
  | 'Gels'
  | 'Ointments'
  | 'Injectables & Parenterals'
  | 'Liposomes'
  | 'Nanoparticles'
  | 'SLNs (Solid Lipid Nanoparticles)'
  | 'NLCs (Nanostructured Lipid Carriers)'
  | 'Microspheres'
  | 'Sustained Release Formulations'
  | 'Targeted Drug Delivery'
  | 'Transdermal Patches'
  | 'Ophthalmics'
  | 'Inhalation Formulations';

export interface FormulationExcipientRow {
  id: string;
  name: string;
  functionRole: string;
  percentW: number;
  mgPerUnit?: number;
  grade?: string;
  compatibilityNote?: string;
}

export interface FormulationBatchRecord {
  id: string;
  userId: string;
  projectId?: string;
  batchCode: string;
  title: string;
  dosageForm: FormulationTypeCategory;
  apiName: string;
  apiDoseMg: number;
  apiPubChemCid?: number;
  preformulationProfile: {
    bcsClass?: 'Class I' | 'Class II' | 'Class III' | 'Class IV';
    solubilityMgMl?: string;
    pka?: string;
    logP?: string;
    meltingPointC?: string;
    stabilityNotes?: string;
  };
  excipients: FormulationExcipientRow[];
  manufacturingMethod: string;
  processParameters: Record<string, string>;
  /** Strictly user-entered observed lab characterization */
  observedEvaluations: {
    drugContentPct?: number;
    entrapmentEfficiencyPct?: number;
    particleSizeNm?: number;
    pdi?: number;
    zetaPotentialMv?: number;
    hardnessKgCm2?: number;
    friabilityPct?: number;
    disintegrationMin?: number;
    dissolutionT80Min?: number;
    ph?: number;
    viscosityCps?: number;
    observedAt?: string;
  };
  stabilityCondition?: string;
  dataOrigin: 'User Lab Batch' | 'Template Draft';
  createdAt: string;
  updatedAt: string;
}

export type AnalyticalInstrumentType =
  | 'UV-Vis Spectrophotometry'
  | 'HPLC'
  | 'UPLC'
  | 'LC-MS'
  | 'GC'
  | 'GC-MS'
  | 'FTIR'
  | 'DSC'
  | 'XRD / PXRD'
  | 'NMR'
  | 'DLS (Dynamic Light Scattering)'
  | 'SEM / TEM';

export interface AnalyticalMethodRecord {
  id: string;
  userId: string;
  projectId?: string;
  title: string;
  analyteName: string;
  instrument: AnalyticalInstrumentType;
  stationaryPhaseOrCell?: string;
  mobilePhaseOrMedium?: string;
  wavelengthOrMass?: string;
  flowRate?: string;
  runTimeMin?: number;
  ichQ2Parameters: {
    specificityCriterion: string;
    linearityRange: string;
    r2Observed?: number;
    accuracyRecoveryPctObserved?: number;
    precisionRsdPctObserved?: number;
    lodValue?: string;
    loqValue?: string;
    robustnessNotes: string;
  };
  calibrationPoints: Array<{ concentration: number; response: number }>;
  systemSuitability: {
    theoreticalPlates?: number;
    tailingFactor?: number;
    retentionTimeMin?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ParsedDatasetSummary {
  datasetId: string;
  userId: string;
  projectId?: string;
  fileName: string;
  fileFormat: 'csv' | 'tsv' | 'json' | 'xlsx';
  rowCount: number;
  columnCount: number;
  columns: Array<{
    name: string;
    inferredType: 'numeric' | 'categorical' | 'date';
    missingCount: number;
    uniqueCount: number;
    mean?: number;
    median?: number;
    sd?: number;
    min?: number;
    max?: number;
    q1?: number;
    q3?: number;
    iqr?: number;
    skewness?: number;
    outlierIndices?: number[];
  }>;
  previewRows: Array<Record<string, string | number | null>>;
  allRows: Array<Record<string, string | number | null>>;
  createdAt: string;
}

export interface StatisticalTestResult {
  testType:
    | 't-test'
    | 'paired-t-test'
    | 'anova'
    | 'non-parametric-mann-whitney'
    | 'chi-square'
    | 'correlation'
    | 'regression'
    | 'dissolution-f1-f2'
    | 'stability-shelf-life'
    | 'dose-response-4pl';
  title: string;
  sampleSize: number;
  statisticLabel: string;
  statisticValue: number;
  pValue?: number;
  effectSizeLabel?: string;
  effectSizeValue?: number;
  secondaryMetrics: Record<string, string | number>;
  interpretation: string;
  assumptionsNote: string;
  chartSeries?: Array<Record<string, number | string>>;
  computedAt: string;
}

export interface DigitalNotebookEntryV2 {
  id: string;
  userId: string;
  projectId?: string;
  experimentCode: string;
  title: string;
  status: 'Draft' | 'In Review' | 'Signed & Locked';
  aim: string;
  hypothesis?: string;
  protocolSteps: string[];
  materials: Array<{ name: string; lotNumber: string; supplier?: string; quantity: string }>;
  observations: string;
  measurements: Array<{ parameter: string; value: string; unit: string; timestamp?: string }>;
  conclusions: string;
  tags: string[];
  attachments: Array<{ id: string; name: string; url?: string; mimeType: string; sizeBytes: number }>;
  versionNumber: number;
  versions: Array<{
    versionNumber: number;
    editedBy: string;
    editedAt: string;
    changeNote: string;
    snapshotSummary: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchLabProjectV2 {
  id: string;
  userId: string;
  title: string;
  researchType: ResearchLabProjectType;
  objective: string;
  diseaseOrTarget?: string;
  methodologySummary: string;
  status: 'planning' | 'active' | 'analysis' | 'completed' | 'archived';
  linkedPaperIds: string[];
  linkedCompoundCids: number[];
  linkedProteinIds: string[];
  linkedFormulationIds: string[];
  linkedDoEIds: string[];
  linkedDatasetIds: string[];
  linkedNotebookIds: string[];
  createdAt: string;
  updatedAt: string;
}

// ====================================================
// MODULE 2: DRUG LAB & COMPUTATIONAL DISCOVERY TYPES
// ====================================================

export interface DrugCompoundProfile {
  id: string;
  pubchemCid?: number;
  chemblId?: string;
  name: string;
  synonyms: string[];
  iupacName?: string;
  smiles: string;
  canonicalSmiles?: string;
  inchiKey?: string;
  molecularFormula: string;
  /** Strictly separated calculated vs experimental descriptors */
  calculatedDescriptors: {
    molecularWeight: number;
    xlogP?: number;
    tpsa?: number;
    hbd?: number;
    hba?: number;
    rotatableBonds?: number;
    heavyAtomCount?: number;
    formalCharge?: number;
    lipinskiViolations: number;
    veberCompliant: boolean;
    qedEstimate?: number;
  };
  experimentalMetadata: {
    drugBankOrFdaStatus?: string;
    mechanismOfAction?: string;
    indications?: string[];
    pharmacokineticsText?: string;
    adverseEffectsText?: string;
    boxedWarning?: string;
    clinicalMaxPhase?: number;
    bioactivityAssays?: Array<{
      assayChemblId?: string;
      targetName: string;
      standardType: string;
      standardValue: string;
      standardUnits: string;
      documentChemblId?: string;
    }>;
  };
  provenance: ScientificProvenance[];
  fetchedAt: string;
}

export interface ProteinTargetRecord {
  id: string;
  uniprotAccession?: string;
  pdbIds: string[];
  alphaFoldId?: string;
  geneName?: string;
  proteinName: string;
  organism: string;
  sequenceLength?: number;
  fastaSequence?: string;
  functionSummary: string;
  subcellularLocation?: string;
  pathways: string[];
  diseaseAssociations: string[];
  activeSiteResidues: Array<{ position: string; description: string }>;
  resolutionAngstrom?: number;
  experimentalMethod?: string;
  pdbDownloadUrl?: string;
  alphaFoldCifUrl?: string;
  provenance: ScientificProvenance;
}

export type DrugDiscoveryStageNumber =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17;

export interface DrugDiscoveryPipelineStage {
  stageNumber: DrugDiscoveryStageNumber;
  title: string;
  phaseCategory: 'Discovery' | 'Preclinical' | 'Clinical & Regulatory';
  status: 'pending' | 'in_progress' | 'completed';
  deliverableSummary: string;
  notes: string;
  verifiedArtifactsCount: number;
  updatedAt?: string;
}

export interface DrugDiscoveryPipelineProject {
  id: string;
  userId: string;
  title: string;
  therapeuticArea: string;
  targetName: string;
  uniprotAccession?: string;
  pdbId?: string;
  leadCompoundName?: string;
  leadSmiles?: string;
  currentStage: DrugDiscoveryStageNumber;
  stages: DrugDiscoveryPipelineStage[];
  createdAt: string;
  updatedAt: string;
}

export type ComputationalJobType =
  | 'docking'
  | 'admet'
  | 'protein_analysis'
  | 'statistical_analysis'
  | 'literature_batch'
  | 'export_bundle';

export type ComputationalJobStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'configuration_required';

export interface ComputationalJobRecord {
  id: string;
  userId: string;
  projectId?: string;
  jobType: ComputationalJobType;
  title: string;
  status: ComputationalJobStatus;
  progressPct: number;
  inputSummary: Record<string, unknown>;
  resultPayload?: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
  setupInstructions?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  updatedAt: string;
}

export interface PKPDParametersInput {
  route: 'iv_bolus' | 'oral_first_order';
  doseMg: number;
  bioavailabilityF: number;
  vdL: number;
  clearanceLPerHr: number;
  kaPerHr: number;
  tauHr: number;
  dosesCount: number;
  emaxPct: number;
  ec50MgPerL: number;
  hillCoefficient: number;
  durationHr: number;
}

export interface PKPDDataPoint {
  timeHr: number;
  plasmaConcMgL: number;
  pdEffectPct: number;
}

export interface PKPDSimulationResult {
  parameters: PKPDParametersInput;
  metrics: {
    kePerHr: number;
    halfLifeHr: number;
    cmaxMgL: number;
    tmaxHr: number;
    auc0ToTauMgHrL: number;
    cssAvgMgL: number;
    peakPdEffectPct: number;
  };
  series: PKPDDataPoint[];
  disclaimer: string;
}

// ====================================================
// SHARED AI & ADMIN CONFIGURATION TYPES
// ====================================================

export type SharedLabAIMode =
  | 'Research Planner'
  | 'Literature Analyst'
  | 'Medicinal Chemist'
  | 'Formulation Scientist'
  | 'Bioinformatics Assistant'
  | 'Data & Statistics Assistant'
  | 'Scientific Writing Assistant';

export interface ResearchDrugLabPromptConfig {
  id: string;
  mode: SharedLabAIMode;
  title: string;
  systemInstruction: string;
  temperatureNote: string;
  isActive: boolean;
  updatedAt: string;
}

export interface ResearchDrugLabDataSourceConfig {
  sourceId: ResearchDataSourceId;
  displayName: string;
  category: 'Literature' | 'Chemistry' | 'Biology & Structures' | 'Clinical & Regulatory';
  baseUrl: string;
  isEnabled: boolean;
  requiresApiKey: boolean;
  hasApiKeyConfigured: boolean;
  rateLimitPerMinute: number;
  attributionNotice: string;
}

export interface ResearchDrugLabAdminSettings {
  id: 'global';
  researchLabEnabled: boolean;
  drugLabEnabled: boolean;
  aiAssistantEnabled: boolean;
  dockingExecutionEnabled: boolean;
  admetExecutionEnabled: boolean;
  pkpdSimulatorEnabled: boolean;
  dailyAiLimitFree: number;
  dailyAiLimitPro: number;
  dailyComputeLimitFree: number;
  dailyComputeLimitPro: number;
  maxUploadSizeMb: number;
  enabledResearchTypes: ResearchLabProjectType[];
  dockingSetupMessage: string;
  admetSetupMessage: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ResearchDrugLabAuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  section: string;
  details: string;
  timestamp: string;
}

export interface ResearchDrugLabAnalyticsSummary {
  totalProjects: number;
  totalNotebooks: number;
  totalFormulations: number;
  totalDatasets: number;
  totalPipelines: number;
  totalJobs: number;
  jobsByStatus: Record<string, number>;
  aiRequestsCount: number;
  recentErrorsCount: number;
}

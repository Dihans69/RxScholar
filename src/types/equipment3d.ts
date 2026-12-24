export type EquipmentCategory =
  | 'pharmaceutics'
  | 'analysis'
  | 'microbiology'
  | 'pharmacology'
  | 'pharmacognosy'
  | 'industrial'
  | 'packaging'
  | 'cleanroom'
  | 'biotech'
  | 'qc-testing'
  | 'nanotech'
  | 'engineering'
  | 'general-lab'
  | 'research';

export type EquipmentLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Industrial';

export type AccessTier = 'free' | 'premium' | 'research';

export type VisualizationMode =
  | 'normal'
  | 'exploded'
  | 'xray'
  | 'cutaway'
  | 'thermal'
  | 'flow'
  | 'working-principle'
  | 'working_principle'
  | 'disassembly'
  | 'assembly'
  | 'label'
  | 'isolated'
  | 'material'
  | 'follow-process';

export type LearningMode =
  | 'learn'
  | 'identification'
  | 'practical'
  | 'assembly'
  | 'principle'
  | 'exam'
  | 'revision';

export type Lab3DNavSection =
  | 'library'
  | 'viewer'
  | 'exploded'
  | 'internal'
  | 'principle'
  | 'inspector'
  | 'materials'
  | 'practical'
  | 'comparison'
  | 'quizzes'
  | 'progress'
  | 'recent';

export type ExternalModelFormat = 'procedural' | 'glb' | 'gltf' | 'obj' | 'stl' | 'fbx';

export type MaterialCategory =
  | 'metal'
  | 'glass'
  | 'polymer'
  | 'elastomer'
  | 'ceramic'
  | 'electronic'
  | 'composite';

export type ComponentKinematicType =
  | 'fixed'
  | 'static'
  | 'rotating'
  | 'reciprocating'
  | 'sliding'
  | 'vibrating'
  | 'fluid-contact'
  | 'temperature-controlled'
  | 'optical';

export type ComponentOperationalStatus =
  | 'active'
  | 'structural'
  | 'moving'
  | 'heating'
  | 'cooling'
  | 'measuring'
  | 'control'
  | 'safety';

export interface EquipmentComponent3D {
  id: string;
  nodeName?: string; // Exact 3D mesh node name for GLB/glTF mapping
  name: string;
  whatIsIt?: string; // Simple definition for smart inspector
  function: string;
  material: string;
  materialType?: MaterialCategory;
  isPharmaContact?: boolean; // Contact with active API/formulation
  materialVerified?: boolean; // True = documented compendially; False = varies by model
  whyMaterial?: string; // Wear resistance, corrosion, cleanability, biocompatibility
  principle?: string;
  workingPrinciple?: string; // How it performs its function
  whyPresent?: string; // Why is this part present in this equipment
  whatHappensWithoutIt?: string; // Conceptual failure consequence
  movementType?: ComponentKinematicType;
  status?: ComponentOperationalStatus;
  importance: string;
  commonProblems: string;
  cleaning: string;
  maintenance: string;
  safety: string;
  relatedComponents: string[];
  relatedEquipment?: string[];
  processStep?: string; // Specific process stage this component operates in
  references?: string[];
  materialId?: string;
  kinematicDescription?: string;
  explodedOffset: [number, number, number]; // Vector for exploded view
  cameraPreset?: [number, number, number];
  color?: string;
  metalness?: number;
  roughness?: number;
  isInternal?: boolean;
}

export interface ProcessFlowStep {
  stepIndex: number;
  componentId: string;
  title: string;
  description: string;
  materialStateTransformation: string;
  criticalParameters?: string;
  cameraFocusOffset?: [number, number, number];
}

export interface ProcessFlowConfig {
  flowTitle: string;
  description: string;
  substanceName: string;
  steps: ProcessFlowStep[];
}

export interface MaterialRecord {
  id: string;
  name: string;
  type: MaterialCategory;
  typicalPharmaUse: string;
  physicalProperties: string;
  chemicalResistance: string;
  corrosionResistance: string;
  temperatureResistance: string;
  cleanability: string;
  pharmaContactCompliance: string; // USP Class VI, FDA 21 CFR 177, etc.
  advantages: string[];
  limitations: string[];
  commonEquipment: string[];
  references: string[];
}

export interface EquipmentCompletenessChecklist {
  name: boolean;
  definition: boolean;
  purpose: boolean;
  principle: boolean;
  applications: boolean;
  components: boolean;
  materials: boolean;
  componentFunctions: boolean;
  workingProcess: boolean;
  importantParameters: boolean;
  safety: boolean;
  cleaning: boolean;
  maintenance: boolean;
  troubleshooting: boolean;
  references: boolean;
  features3D: {
    normal: boolean;
    hoverInspector: boolean;
    componentInspector: boolean;
    explodedView: boolean;
    componentIsolation: boolean;
    labels: boolean;
    internalView: boolean;
    cutaway: boolean;
    flow: boolean;
    thermal: boolean;
    workingAnimation: boolean;
    followProcess: boolean;
    materialView: boolean;
    assembly: boolean;
    disassembly: boolean;
  };
}

export interface ThermalZone {
  name: string;
  componentId?: string;
  tempCelsius: number;
  description: string;
  color: string;
}

export interface FlowPathPoint {
  x: number;
  y: number;
  z: number;
}

export interface FlowSimulationConfig {
  type: 'air' | 'liquid' | 'powder' | 'granules' | 'solvent' | 'gas';
  particleColor: string;
  particleSize: number;
  speed: number;
  label: string;
  stages: { name: string; description: string }[];
  pathPoints: FlowPathPoint[];
}

export interface WorkingPrincipleStage {
  stageNumber: number;
  title: string;
  mechanism: string;
  scientificPrinciple: string;
  durationSeconds: number;
}

export interface DisassemblyStep {
  stepNumber: number;
  componentId: string;
  componentName: string;
  function: string;
  removalDirection: string;
  safetyWarning: string;
  explanation: string;
  toolsRequired?: string;
}

export interface AssemblyStep {
  stepNumber: number;
  componentId: string;
  componentName: string;
  prompt: string;
  correctHint: string;
  placementCoordinates: [number, number, number];
}

export interface TutorialStep {
  stepNumber: number;
  title: string;
  headline: string;
  content: string[];
  bulletPoints?: string[];
  keyParameters?: { label: string; value: string; significance: string }[];
}

export interface EquipmentQuizQuestion {
  id: string;
  question: string;
  type: 'mcq' | 'component_id' | 'troubleshooting' | 'principle';
  targetComponentId?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TechnicalSourceReference {
  title: string;
  organizationOrAuthor: string;
  publicationInfo: string;
  url?: string;
  type: 'Pharmacopoeia' | 'GMP Guideline' | 'Textbook' | 'Peer-Reviewed Journal' | 'Manufacturer Manual';
}

export interface EquipmentItem3D {
  id: string;
  name: string;
  category: EquipmentCategory;
  subCategory: string;
  level: EquipmentLevel;
  tier: AccessTier;
  shortDescription: string;
  fullOverview: string;
  workingPrincipleSummary: string;
  pharmacopoeialRelevance?: string;
  regulatoryStandard?: string; // e.g. "USP <711> / Ph.Eur. 2.9.3"
  modelType:
    | 'rotary_tablet_press'
    | 'single_punch_press'
    | 'fluid_bed_dryer'
    | 'spray_dryer'
    | 'freeze_dryer'
    | 'tablet_coating_pan'
    | 'rapid_mixer_granulator'
    | 'v_blender'
    | 'dissolution_apparatus'
    | 'friability_apparatus'
    | 'tablet_hardness_tester'
    | 'capsule_filling_machine'
    | 'hplc_system'
    | 'uv_vis_spectrophotometer'
    | 'ftir_spectrometer'
    | 'gas_chromatograph'
    | 'karl_fischer_apparatus'
    | 'analytical_balance'
    | 'autoclave'
    | 'laminar_air_flow'
    | 'biosafety_cabinet'
    | 'compound_microscope'
    | 'isolated_organ_bath'
    | 'elisa_microplate_reader'
    | 'pcr_thermal_cycler'
    | 'gel_electrophoresis'
    | 'soxhlet_extractor'
    | 'clevenger_apparatus'
    | 'industrial_mixing_tank'
    | 'vial_filling_line'
    | 'blister_packaging'
    | 'franz_diffusion_cell'
    | 'bioreactor_fermenter'
    | 'rotary_evaporator'
    | 'dsc_analyzer'
    | 'dynamic_pass_box'
    | 'homogenizer'
    | 'disintegration_apparatus'
    | 'heat_exchanger'
    | 'generic_apparatus';
  dimensions: string;
  capacity?: string;
  powerRequirements?: string;
  keyApplications: string[];
  components: EquipmentComponent3D[];
  supportedModes?: VisualizationMode[]; // Modes scientifically meaningful for this machine
  processFlow?: ProcessFlowConfig; // Sequential flow through equipment
  completenessScore?: number; // 0-100%
  thermalZones?: ThermalZone[];
  flowSimulation?: FlowSimulationConfig;
  workingPrincipleStages: WorkingPrincipleStage[];
  disassemblySteps: DisassemblyStep[];
  assemblySteps: AssemblyStep[];
  tutorial: TutorialStep[]; // Complete 11-step tutorial
  quiz: EquipmentQuizQuestion[];
  vivaQuestions?: {
    id: string;
    question: string;
    expectedKeyPoints: string[];
    difficulty: 'B.Pharm' | 'M.Pharm' | 'PhD / Industry';
  }[];
  shortAnswerQuestions?: {
    id: string;
    question: string;
    sampleAnswer: string;
  }[];
  sources: TechnicalSourceReference[];
  comparisonSpecs: {
    principle: string;
    construction: string;
    process: string;
    advantages: string[];
    limitations: string[];
    typicalUse: string;
    criticalParameters: string;
  };
  customModelUrl?: string; // Optional GLB / glTF / OBJ / STL / FBX link uploaded by admin
  modelFormat?: ExternalModelFormat;
  modelScale?: number;
  modelRotation?: [number, number, number];
  defaultCameraPosition?: [number, number, number];
  aiContextSummary?: string;
  isEnabled?: boolean;
  isApproved?: boolean;
  featured?: boolean;
  updatedAt?: string;
}

export interface VirtualExperimentRun {
  id: string;
  title: string;
  apparatusId: string;
  apparatusName: string;
  objective: string;
  pharmacopoeiaGuideline: string;
  practicalCategory?: string;
  steps?: string[];
  parameters: {
    id: string;
    name: string;
    unit: string;
    defaultValue: number;
    min: number;
    max: number;
    step: number;
  }[];
  mediaOptions?: string[];
  sampleIntervalsMinutes: number[];
  runSimulation: (paramValues: Record<string, number | string>) => {
    chartData: { timeMin: number; value: number; label: string }[];
    metricResult: string;
    passFailStatus: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
    scientificAssessment: string;
    notes: string;
  };
}

export interface Lab3DProgressRecord {
  userId?: string;
  viewedEquipmentIds: string[];
  recentlyViewed?: { equipmentId: string; name: string; category: string; viewedAt: string }[];
  completedEquipmentIds: string[];
  inspectedComponentKeys: string[]; // "equipmentId::componentId"
  assemblyPassedEquipmentIds: string[];
  practicalRunsCount: number;
  completedPracticalIds: string[];
  quizScores: Record<string, { score: number; total: number; timestamp: string }>;
  bookmarkedEquipmentIds: string[];
  lastStudiedEquipmentId?: string;
  updatedAt?: string;
}

export interface Lab3DFavoriteRecord {
  id: string;
  userId: string;
  equipmentId: string;
  equipmentName: string;
  category: string;
  createdAt: string;
}

export interface Lab3DSettings {
  id: string;
  labEnabled: boolean;
  aiAssistantEnabled: boolean;
  defaultAcademicLevel: 'Beginner' | 'Diploma' | 'B.Pharm' | 'M.Pharm' | 'Research';
  tierAccessRules: {
    free: { maxDailyAiQueries: number; allowExternalModels: boolean; allowComparison: boolean };
    premium: { maxDailyAiQueries: number; allowExternalModels: boolean; allowComparison: boolean };
    research: { maxDailyAiQueries: number; allowExternalModels: boolean; allowComparison: boolean };
  };
  allowStudentQuizSubmissions: boolean;
  showIllustrativeSimulationBadge: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface Lab3DUsageLog {
  id: string;
  userId: string;
  action: 'view_equipment' | 'inspect_component' | 'run_practical' | 'submit_quiz' | 'ai_assistant' | 'model_load_error';
  equipmentId?: string;
  componentId?: string;
  detail?: string;
  success: boolean;
  timestamp: string;
}

export interface Lab3DAuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetType: 'equipment' | 'component' | 'model_asset' | 'settings' | 'material' | 'quiz' | 'practical';
  targetId: string;
  summary: string;
  timestamp: string;
}


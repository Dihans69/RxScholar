export type PresentationPurpose =
  | 'academic-lecture'
  | 'research-defense'
  | 'thesis-dissertation'
  | 'seminar'
  | 'journal-club'
  | 'scientific-conference'
  | 'clinical-case'
  | 'pharmaceutical-formulation'
  | 'regulatory-qbd'
  | 'educational-notes'
  | 'project-proposal'
  | 'drug-review'
  | 'literature-review'
  | 'poster-flash-talk'
  | 'industrial-sop'
  | 'general-professional';

export type PresentationInputMode =
  | 'topic'
  | 'document'
  | 'pdf'
  | 'docx'
  | 'text'
  | 'notes'
  | 'research-paper'
  | 'url'
  | 'writing-studio'
  | 'multi-source';

export type PresentationVisualMode =
  | 'static'
  | 'animated'
  | '3d'
  | 'animated-3d'
  | 'scientific-visual'
  | 'minimal'
  | 'custom';

export type SlideLayoutKind =
  | 'title'
  | 'agenda'
  | 'bullets'
  | 'two-column'
  | 'comparison-table'
  | 'key-metrics'
  | 'chart'
  | 'diagram'
  | 'model-3d'
  | 'split-visual'
  | 'references'
  | 'summary'
  | 'custom';

export type SlideElementType =
  | 'heading'
  | 'text'
  | 'bullets'
  | 'shape'
  | 'callout'
  | 'table'
  | 'chart'
  | 'diagram'
  | 'model3d'
  | 'image'
  | 'icon'
  | 'citation'
  | 'metric-card';

export type AnimationEffectKind =
  | 'fade-in'
  | 'fly-in-left'
  | 'fly-in-right'
  | 'fly-in-bottom'
  | 'fly-in-top'
  | 'zoom-in'
  | 'wipe-right'
  | 'split-open'
  | 'reveal'
  | 'float-in'
  | 'typewriter'
  | 'pulse-emphasis'
  | 'grow-emphasis'
  | 'highlight-emphasis'
  | 'fade-out'
  | 'fly-out-bottom'
  | 'chart-series-reveal';

export type SlideTransitionKind =
  | 'none'
  | 'fade'
  | 'push'
  | 'wipe'
  | 'split'
  | 'cover'
  | 'uncover'
  | 'zoom-3d-morph'
  | 'cube-rotate'
  | 'dissolve-particles';

export type ChartKind = 'bar' | 'line' | 'area' | 'pie' | 'scatter';

export interface ChartSeriesItem {
  name: string;
  color?: string;
  values: number[];
}

export interface ChartSpec {
  chartType: ChartKind;
  title: string;
  xAxisLabel: string;
  yAxisLabel: string;
  unit?: string;
  labels: string[];
  series: ChartSeriesItem[];
  sourceLabel: string;
  isIllustrativePlaceholder: boolean;
}

export type DiagramTemplateId =
  | 'pk-compartment'
  | 'liposome-bilayer'
  | 'dissolution-profile'
  | 'hplc-workflow'
  | 'prisma-flow'
  | 'receptor-cascade'
  | 'qbd-design-space'
  | 'nanoparticle-delivery';

export interface DiagramNodeItem {
  id: string;
  label: string;
  sublabel?: string;
  stepOrder?: number;
  color?: string;
}

export interface DiagramSpec {
  templateId: DiagramTemplateId;
  title: string;
  authenticity: 'conceptual-schematic' | 'source-derived';
  caption: string;
  nodes: DiagramNodeItem[];
  metrics?: Record<string, string | number>;
  animatedFlow: boolean;
}

export interface Model3DKeyframe {
  id: string;
  timeMs: number;
  label: string;
  cameraPos: [number, number, number];
  targetPos: [number, number, number];
  rotationYDeg: number;
  explodeFactor: number;
  highlightedComponentId?: string;
}

export type Model3DFormat = 'procedural' | 'glb' | 'gltf' | 'obj' | 'stl';
export type Model3DSourceType = 'verified-procedural' | 'curated-catalog' | 'user-uploaded';

export interface Model3DSpec {
  modelId: string;
  modelName: string;
  format: Model3DFormat;
  sourceType: Model3DSourceType;
  authenticityLabel: 'conceptual-educational' | 'compendial-reference';
  proceduralType?: string;
  fileUrl?: string;
  autoRotate: boolean;
  cameraMode: 'perspective' | 'orthographic';
  lightingPreset: 'studio-neutral' | 'clinical-bright' | 'dark-obsidian';
  backgroundHex: string;
  wireframe: boolean;
  explodeFactor: number;
  selectedComponentId?: string;
  hiddenComponentIds?: string[];
  keyframes?: Model3DKeyframe[];
  snapshotDataUrl?: string;
}

export interface SlideElement {
  id: string;
  type: SlideElementType;
  label?: string;
  x: number; // % 0..100
  y: number; // % 0..100
  w: number; // % 1..100
  h: number; // % 1..100
  rotation: number; // degrees
  zIndex: number;
  opacity: number; // 0..1
  locked?: boolean;
  text?: string;
  bullets?: string[];
  shapeKind?: 'rect' | 'rounded-rect' | 'circle' | 'arrow-right' | 'divider';
  fill?: string;
  stroke?: string;
  textColor?: string;
  fontSize?: number;
  fontFamily?: 'sans' | 'serif' | 'mono';
  fontWeight?: 'normal' | 'semibold' | 'bold';
  align?: 'left' | 'center' | 'right';
  borderRadius?: number;
  tableHeaders?: string[];
  tableRows?: string[][];
  chartSpec?: ChartSpec;
  diagramSpec?: DiagramSpec;
  model3dSpec?: Model3DSpec;
  imageUrl?: string;
  iconName?: string;
  citationText?: string;
  metricValue?: string;
  metricLabel?: string;
  metricNote?: string;
}

export interface SlideElementAnimation {
  id: string;
  elementId: string;
  phase: 'entrance' | 'emphasis' | 'exit';
  effect: AnimationEffectKind;
  trigger: 'on-click' | 'with-previous' | 'after-previous' | 'on-object-click';
  triggerObjectId?: string;
  delayMs: number;
  durationMs: number;
  bulletByBullet?: boolean;
  staggerMs?: number;
  orderIndex: number;
  pptxCompatible: boolean;
  pptxPresetId?: number;
}

export interface SlideTransitionConfig {
  type: SlideTransitionKind;
  durationMs: number;
  direction?: 'left' | 'right' | 'up' | 'down';
  pptxCompatible: boolean;
  pptxTag?: string;
}

export interface PresentationReference {
  id: string;
  citationKey: string;
  formattedText: string;
  title?: string;
  authors?: string;
  year?: string;
  journal?: string;
  doi?: string;
  pmid?: string;
  verified: boolean;
}

export interface PresentationSlide {
  id: string;
  slideNumber: number;
  layout: SlideLayoutKind;
  title: string;
  subtitle?: string;
  backgroundHex?: string;
  accentHex?: string;
  transition: SlideTransitionConfig;
  elements: SlideElement[];
  animations: SlideElementAnimation[];
  speakerNotes: string;
  narrationScript?: string;
  vivaQuestions?: string[];
  citationKeys: string[];
  scientificClaimFlag?: 'verified-source' | 'conceptual-diagram' | 'user-edited';
}

export interface PresentationQualityIssue {
  id: string;
  slideId?: string;
  slideNumber?: number;
  severity: 'info' | 'warning' | 'critical';
  category: 'density' | 'readability' | 'citations' | 'visual-balance' | 'scientific-rigor' | 'export-compatibility';
  message: string;
  suggestion: string;
}

export interface PresentationQualityReport {
  checkedAt: string;
  overallScore: number;
  slideCount: number;
  averageWordsPerSlide: number;
  issues: PresentationQualityIssue[];
  summary: string;
}

export interface PresentationDocument {
  id: string;
  ownerId: string;
  ownerEmail?: string;
  title: string;
  subtitle: string;
  topic: string;
  purpose: PresentationPurpose;
  inputMode: PresentationInputMode;
  visualMode: PresentationVisualMode;
  academicLevel: string;
  targetAudience: string;
  tone: string;
  language: string;
  durationMinutes: number;
  aspectRatio: '16:9' | '4:3';
  themeId: string;
  accentColor: string;
  fontChoice: 'sans' | 'serif' | 'mono';
  presenterName?: string;
  institutionName?: string;
  visibility: 'private' | 'shared';
  shareToken?: string;
  status: 'draft' | 'generating' | 'ready' | 'error';
  slides: PresentationSlide[];
  references: PresentationReference[];
  sourceSummary?: string;
  sourceDocIds?: string[];
  versionNumber: number;
  qualitySummary?: {
    overallScore: number;
    checkedAt: string;
    issueCount: number;
  };
  isDeleted?: boolean;
  deletedAt?: string | null;
  modelUsed?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PresentationVersionSnapshot {
  id: string;
  presentationId: string;
  ownerId: string;
  versionNumber: number;
  label: string;
  createdBy: string;
  createdAt: string;
  snapshot: PresentationDocument;
}

export interface PresentationTemplateConfig {
  id: string;
  name: string;
  description: string;
  purpose: PresentationPurpose;
  visualMode: PresentationVisualMode;
  themeId: string;
  accentColor: string;
  recommendedSlideCount: number;
  sectionFlow: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Presentation3DModelComponent {
  id: string;
  name: string;
  material: string;
  description: string;
  roleInMechanism: string;
}

export interface Presentation3DModelItem {
  id: string;
  name: string;
  category: 'pharmaceutical' | 'lab-equipment' | 'biology' | 'chemistry' | 'anatomy' | 'custom';
  format: Model3DFormat;
  sourceType: Model3DSourceType;
  authenticityLabel: 'conceptual-educational' | 'compendial-reference';
  proceduralType?: string;
  fileUrl?: string;
  storagePath?: string;
  fileSizeBytes?: number;
  description: string;
  licenseNote: string;
  components: Presentation3DModelComponent[];
  defaultCamera: [number, number, number];
  isApproved: boolean;
  isEnabled: boolean;
  uploadedBy: string;
  createdAt: string;
}

export interface PresentationJobRecord {
  id: string;
  userId: string;
  presentationId?: string;
  inputMode: PresentationInputMode;
  purpose: PresentationPurpose;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progressPct: number;
  requestedModel: string;
  executedModel?: string;
  slideCount: number;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export interface PresentationExportRecord {
  id: string;
  presentationId: string;
  userId: string;
  format: 'pptx' | 'pdf' | 'png' | 'jpeg' | 'html' | 'webm' | 'glb';
  slideCount: number;
  includedAnimations: boolean;
  included3DSnapshots: boolean;
  compatibilityNotes: string;
  exportedAt: string;
}

export interface PresentationUsageLog {
  id: string;
  userId: string;
  userEmail?: string;
  action: 'generate' | 'ai-slide' | 'quality-check' | 'explain-3d' | 'extract-source' | 'export' | 'import-pptx';
  presentationId?: string;
  requestedModel: string;
  executedModel: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  success: boolean;
  errorMessage?: string;
  timestamp: string;
}

export interface PresentationAuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

export interface PresentationTierQuota {
  planId: 'free' | 'premium' | 'professional';
  label: string;
  maxDecksPerMonth: number;
  maxSlidesPerDeck: number;
  max3DUploadMb: number;
  allow3DStudio: boolean;
  allowAnimationStudio: boolean;
  allowPptxExport: boolean;
  allowVideoExport: boolean;
}

export interface PresentationAdminSettings {
  featureEnabled: boolean;
  allowStaticMode: boolean;
  allowAnimatedMode: boolean;
  allow3DMode: boolean;
  allowCustom3DUploads: boolean;
  allowPptxImport: boolean;
  allowUrlIngestion: boolean;
  allowVideoRecording: boolean;
  defaultModel: string;
  fallbackModel: string;
  systemPromptTemplate: string;
  slideRefinePromptTemplate: string;
  maxSlidesHardLimit: number;
  maxUploadFileSizeMb: number;
  rateLimitPerMinute: number;
  allowed3DFormats: Array<'glb' | 'gltf' | 'obj' | 'stl'>;
  enabledPurposes: PresentationPurpose[];
  enabledThemes: string[];
  membershipTiers: Record<'free' | 'premium' | 'professional', PresentationTierQuota>;
  updatedAt: string;
  updatedBy: string;
}

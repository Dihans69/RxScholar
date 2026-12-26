export type DiscoverySectionId =
  | 'agent'
  | 'protein'
  | 'pockets'
  | 'docking'
  | 'screening'
  | 'admet'
  | 'md'
  | 'dti'
  | 'compounds'
  | 'natural-products'
  | 'lead-opt'
  | 'workflows'
  | '3d-lab'
  | 'projects'
  | 'reports'
  | 'knowledge-base';

export type EvidenceCategory =
  | 'ai_suggestion'
  | 'retrieved_evidence'
  | 'computational_prediction'
  | 'experimental_finding';

export type PredictionStatusLabel =
  | 'Predicted'
  | 'Experimental'
  | 'Unknown'
  | 'Not supported';

export type DiscoveryComputeProviderId =
  | 'structure_prediction_engine'
  | 'pocket_detection_engine'
  | 'docking_engine'
  | 'virtual_screening_engine'
  | 'admet_engine'
  | 'md_engine'
  | 'lead_optimization_engine'
  | 'blast_engine';

export type DiscoveryJobStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'paused'
  | 'configuration_required';

export interface DiscoveryProvenance {
  userId: string;
  projectId?: string;
  inputIdentifiers: string[];
  inputFileHashes?: string[];
  sourceDatabase: string;
  toolName: string;
  toolVersion: string;
  modelVersion?: string;
  parameters?: Record<string, unknown>;
  executedAt: string;
  outputFileIds?: string[];
  outputHashes?: string[];
  status: DiscoveryJobStatus | 'retrieved';
  warnings?: string[];
  errors?: string[];
}

export interface AminoAcidCount {
  code: string;
  name: string;
  count: number;
  percentage: number;
  category: 'hydrophobic' | 'polar' | 'positive' | 'negative' | 'special';
}

export interface ProteinSequenceAnalysis {
  sequenceLength: number;
  sequenceHashSha256: string;
  molecularWeightDa: number;
  molecularWeightKDa: number;
  isoelectricPoint: number;
  netChargeAtPh74: number;
  gravyHydropathy: number;
  aliphaticIndex: number;
  extinctionCoeffReduced: number;
  aromaticityPct: number;
  composition: AminoAcidCount[];
  methodNote: string;
}

export interface InterProDomain {
  accession: string;
  name: string;
  type: string;
  database?: string;
  start?: number;
  end?: number;
}

export interface DiscoveryProteinRecord {
  id: string;
  userId?: string;
  projectId?: string;
  uniprotAccession: string;
  isoform?: string;
  geneName?: string;
  proteinName: string;
  organism: string;
  sequenceLength: number;
  fastaSequence: string;
  sequenceHash: string;
  functionSummary: string;
  subcellularLocation?: string;
  pathways: string[];
  diseaseAssociations: string[];
  pdbIds: string[];
  selectedPdbId?: string;
  selectedChain?: string;
  experimentalMethod?: string;
  resolutionAngstrom?: number;
  alphaFoldId?: string;
  alphaFoldCifUrl?: string;
  alphaFoldPdbUrl?: string;
  alphaFoldVersion?: string;
  pdbDownloadUrl?: string;
  structureKind: 'experimental' | 'predicted' | 'sequence_only';
  activeSiteResidues: Array<{ position: string; description: string }>;
  variants: Array<{ position: string; description: string; clinicalSignificance?: string }>;
  domains: InterProDomain[];
  analysis: ProteinSequenceAnalysis;
  provenance: DiscoveryProvenance;
  savedAt: string;
}

export interface BindingPocketRecord {
  id: string;
  proteinId: string;
  structureId: string;
  structureVersion: string;
  pocketIndex: number;
  label: string;
  center: { x: number; y: number; z: number };
  boxSize: { x: number; y: number; z: number };
  volumeA3?: number;
  surfaceAreaA2?: number;
  druggabilityScore?: number;
  residues: string[];
  detectionMethod: string;
  toolVersion: string;
  evidenceCategory: EvidenceCategory;
  provenance: DiscoveryProvenance;
}

export interface DiscoveryCompoundRecord {
  id: string;
  userId?: string;
  projectId?: string;
  name: string;
  synonyms: string[];
  pubchemCid?: number;
  chemblId?: string;
  iupacName?: string;
  smiles: string;
  canonicalSmiles: string;
  inchiKey?: string;
  inchiKeyConnectivity?: string;
  molecularFormula: string;
  descriptors: {
    molecularWeight: number;
    xlogP?: number;
    tpsa?: number;
    hbd?: number;
    hba?: number;
    rotatableBonds?: number;
    heavyAtomCount?: number;
    formalCharge?: number;
    ringCount?: number;
    lipinskiViolations: number;
    veberCompliant: boolean;
    ghoseCompliant?: boolean;
  };
  clinicalMaxPhase?: number | string;
  fdaStatus?: string;
  mechanismOfAction?: string;
  indications?: string[];
  adverseEffectsText?: string;
  boxedWarning?: string;
  pharmacokineticsText?: string;
  bioactivityAssays: Array<{
    assayChemblId?: string;
    targetName: string;
    targetChemblId?: string;
    standardType: string;
    standardValue: string;
    standardUnits: string;
    pchemblValue?: string;
    documentChemblId?: string;
    evidenceCategory: EvidenceCategory;
  }>;
  sourceDatabase: string;
  sourceUrl?: string;
  provenance: DiscoveryProvenance;
  savedAt: string;
}

export interface DrugTargetInteractionRecord {
  id: string;
  compoundName: string;
  compoundId?: string;
  pubchemCid?: number;
  chemblMoleculeId?: string;
  targetName: string;
  targetChemblId?: string;
  uniprotAccession?: string;
  organism?: string;
  activityType: string;
  activityValue: string;
  activityUnits: string;
  pchemblValue?: string;
  relation?: string;
  assayChemblId?: string;
  documentChemblId?: string;
  pubmedId?: string;
  sourceDatabase: string;
  evidenceCategory: EvidenceCategory;
  sourceUrl?: string;
}

export interface NaturalProductRecord {
  id: string;
  compoundName: string;
  smiles?: string;
  inchiKey?: string;
  molecularFormula?: string;
  molecularWeight?: number;
  pubchemCid?: number;
  scientificName: string;
  commonName?: string;
  family?: string;
  plantPart?: string;
  isolationInfo?: string;
  biologicalActivity?: string;
  experimentalModel?: string;
  referenceTitle?: string;
  doi?: string;
  pmid?: string;
  sourceDatabase: string;
  sourceUrl?: string;
  evidenceCategory: EvidenceCategory;
}

export interface DiscoveryJobRecord {
  id: string;
  idempotencyKey?: string;
  userId: string;
  projectId?: string;
  providerId: DiscoveryComputeProviderId;
  jobType:
    | 'structure_prediction'
    | 'pocket_detection'
    | 'docking'
    | 'virtual_screening'
    | 'admet'
    | 'molecular_dynamics'
    | 'lead_optimization'
    | 'blast';
  title: string;
  status: DiscoveryJobStatus;
  progressPct: number;
  inputSummary: Record<string, unknown>;
  parameters: Record<string, unknown>;
  outputSummary?: Record<string, unknown>;
  externalJobId?: string;
  toolName: string;
  toolVersion: string;
  errorCode?: string;
  errorMessage?: string;
  setupInstructions?: string;
  provenance: DiscoveryProvenance;
  quotaCharged: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface AdmetEndpointResult {
  category: 'Absorption' | 'Distribution' | 'Metabolism' | 'Excretion' | 'Toxicity';
  endpoint: string;
  value: string;
  units?: string;
  label: PredictionStatusLabel;
  provider: string;
  modelVersion: string;
  confidence?: string;
  inputSmiles: string;
  predictedAt: string;
  sourceUrl?: string;
}

export interface DiscoveryProject {
  id: string;
  userId: string;
  title: string;
  therapeuticArea: string;
  disease?: string;
  targetName?: string;
  organism?: string;
  objective: string;
  proteinIds: string[];
  compoundIds: string[];
  shortlistedCompoundIds: string[];
  pocketIds: string[];
  jobIds: string[];
  workflowIds: string[];
  linkedPaperIds: string[];
  reportIds: string[];
  notes: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export type WorkflowNodeType =
  | 'research_question'
  | 'target_search'
  | 'protein_retrieval'
  | 'sequence_analysis'
  | 'structure_prediction'
  | 'pocket_detection'
  | 'ligand_retrieval'
  | 'compound_preparation'
  | 'molecular_docking'
  | 'virtual_screening'
  | 'admet_prediction'
  | 'molecular_dynamics'
  | 'compound_ranking'
  | 'literature_analysis'
  | 'report_generation';

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  x: number;
  y: number;
  params: Record<string, string | number | boolean>;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
}

export interface DiscoveryWorkflow {
  id: string;
  userId: string;
  projectId?: string;
  name: string;
  description: string;
  isTemplate?: boolean;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowNodeRunState {
  nodeId: string;
  nodeType: WorkflowNodeType;
  label: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'configuration_required' | 'skipped';
  startedAt?: string;
  completedAt?: string;
  outputSummary?: string;
  outputData?: Record<string, unknown>;
  errorMessage?: string;
  logs: string[];
}

export interface DiscoveryWorkflowRun {
  id: string;
  workflowId: string;
  workflowName: string;
  userId: string;
  projectId?: string;
  status: 'running' | 'completed' | 'partial' | 'failed' | 'cancelled' | 'paused';
  nodeStates: WorkflowNodeRunState[];
  startedAt: string;
  completedAt?: string;
  errorSummary?: string;
}

export interface DiscoveryAgentMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: string;
  evidenceItems?: Array<{
    category: EvidenceCategory;
    title: string;
    detail: string;
    sourceName?: string;
    sourceUrl?: string;
    identifier?: string;
  }>;
  clarificationQuestions?: string[];
  workflowRecommendation?: {
    name: string;
    description: string;
    steps: Array<{ type: WorkflowNodeType; label: string; rationale: string; params?: Record<string, string | number | boolean> }>;
  };
  citations?: Array<{
    title: string;
    source: string;
    identifier: string;
    url?: string;
  }>;
  modelUsed?: string;
}

export interface DiscoveryAgentSession {
  id: string;
  userId: string;
  projectId?: string;
  title: string;
  targetName?: string;
  disease?: string;
  organism?: string;
  compoundClass?: string;
  messages: DiscoveryAgentMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveryReport {
  id: string;
  idempotencyKey?: string;
  userId: string;
  projectId?: string;
  title: string;
  objective: string;
  background: string;
  targetSummary: string;
  dataSources: string[];
  methodology: string;
  parametersSummary: string;
  dockingSummary: string;
  admetSummary: string;
  mdSummary: string;
  comparativeAnalysis: string;
  limitations: string;
  conclusions: string;
  references: Array<{ title: string; source: string; identifier: string; url?: string }>;
  contentHashSha256: string;
  createdAt: string;
}

export interface DiscoveryToolStatus {
  providerId: DiscoveryComputeProviderId;
  name: string;
  tools: string[];
  category: string;
  description: string;
  configured: boolean;
  enabled: boolean;
  endpointConfigured: boolean;
  version: string;
  tierAccess: 'free' | 'pro' | 'enterprise';
  setupInstructions: string;
  documentationUrl: string;
}

export interface DiscoverySettings {
  discoveryEnabled: boolean;
  freeTierMonthlyJobs: number;
  proTierMonthlyJobs: number;
  maxConcurrentJobs: number;
  defaultJobTimeoutSec: number;
  defaultAgentModel: string;
  agentSystemPrompt: string;
  toolTierAccess: Record<DiscoveryComputeProviderId, 'free' | 'pro' | 'enterprise'>;
  enabledDatabases: Record<string, boolean>;
  maxStorageMbPerUser: number;
  updatedAt: string;
}

export interface LeadOptimizationRecord {
  id: string;
  userId: string;
  projectId?: string;
  parentName: string;
  parentSmiles: string;
  analogueName: string;
  analogueSmiles: string;
  modificationNote: string;
  tanimotoSimilarity: number;
  descriptorDelta?: Record<string, number | string>;
  aiSarNotes?: string;
  validationStatus: 'format_checked' | 'external_rdkit_required';
  evidenceCategory: EvidenceCategory;
  createdAt: string;
}

// ====================================================
// GLOBAL DUPLICATE DETECTION & DATA INTEGRITY TYPES
// ====================================================

export type DuplicateDataType = 'file' | 'paper' | 'document' | 'compound' | 'protein' | 'ai_output';

export interface FileRegistryRecord {
  fileId: string;
  originalFilename: string;
  sha256: string;
  sizeBytes: number;
  mimeType: string;
  storagePath: string;
  ownerId: string;
  sourceModule: string;
  version: number;
  parentFileId?: string;
  uploadStatus: 'active' | 'superseded' | 'archived';
  createdAt: string;
}

export interface FileVersionRecord {
  versionId: string;
  fileId: string;
  version: number;
  sha256: string;
  filename: string;
  sizeBytes: number;
  ownerId: string;
  createdAt: string;
  note?: string;
}

export interface ResearchPaperRegistryRecord {
  registryId: string;
  canonicalPaperId: string;
  title: string;
  normalizedTitle: string;
  firstAuthorSurname: string;
  year?: number;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  externalIds: string[];
  sha256?: string;
  publicationVersion: 'preprint' | 'accepted_manuscript' | 'published' | 'unknown';
  relatedVersionIds: string[];
  sources: string[];
  ownerRefs: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CompoundRegistryRecord {
  registryId: string;
  name: string;
  pubchemCid?: number;
  chemblId?: string;
  inchiKey?: string;
  inchiKeyConnectivity?: string;
  canonicalSmiles?: string;
  saltOrStereoNote?: string;
  parentRegistryId?: string;
  variantRegistryIds: string[];
  sources: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProteinRegistryRecord {
  registryId: string;
  proteinName: string;
  uniprotAccession?: string;
  isoform?: string;
  pdbId?: string;
  chain?: string;
  organism?: string;
  sequenceHash?: string;
  structureHash?: string;
  relatedRecordIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  matchType?: 'exact_sha256' | 'doi' | 'pmid' | 'pmcid' | 'external_id' | 'title_author_year' | 'pubchem_cid' | 'chembl_id' | 'inchikey' | 'smiles' | 'uniprot_isoform' | 'pdb_chain' | 'sequence_hash' | 'idempotency_key';
  relationship?: 'identical' | 'version_variant' | 'stereo_or_salt_variant' | 'isoform_or_structure_variant';
  existingId?: string;
  existingTitle?: string;
  existingLocation?: string;
  existingCreatedAt?: string;
  message: string;
  similarityScore?: number;
}

export interface DuplicateReviewItem {
  id: string;
  dataType: DuplicateDataType;
  recordAId: string;
  recordATitle: string;
  recordBId: string;
  recordBTitle: string;
  matchReason: string;
  confidence: number;
  status: 'pending' | 'merged' | 'kept_separate';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface RecordMergeHistoryEntry {
  mergeId: string;
  dataType: DuplicateDataType;
  primaryId: string;
  mergedId: string;
  mergedSnapshot: Record<string, unknown>;
  mergedBy: string;
  mergedAt: string;
  restoredAt?: string;
  restoredBy?: string;
  status: 'merged' | 'restored';
}

export interface DuplicatePolicySettings {
  enableFileDedup: boolean;
  enablePaperDedup: boolean;
  enableCompoundDedup: boolean;
  enableProteinDedup: boolean;
  enableAiOutputDedup: boolean;
  strictStereoSeparation: boolean;
  strictIsoformSeparation: boolean;
  updatedAt: string;
}

export interface DataIntegrityOverview {
  stats: {
    totalFiles: number;
    duplicateUploadsPrevented: number;
    duplicatePapersPrevented: number;
    duplicateCompoundsDetected: number;
    duplicateProteinsDetected: number;
    duplicateAiOutputsPrevented: number;
    storageBytesSaved: number;
    pendingReviews: number;
    failedChecks: number;
  };
  policies: DuplicatePolicySettings;
  reviewQueue: DuplicateReviewItem[];
  mergeHistory: RecordMergeHistoryEntry[];
  recentLogs: Array<{
    id: string;
    dataType: DuplicateDataType;
    action: string;
    outcome: 'duplicate_prevented' | 'variant_linked' | 'registered' | 'failed';
    detail: string;
    actorId: string;
    timestamp: string;
  }>;
}

import type { CitationStyleKey, WritingReference } from './writingStudioTypes';

export type LiteratureProviderKey =
  | 'pubmed'
  | 'pmc'
  | 'europepmc'
  | 'crossref'
  | 'openalex'
  | 'semanticscholar'
  | 'clinicaltrials'
  | 'custom';

export type FullTextAccessStatus =
  | 'metadata-only'
  | 'abstract-available'
  | 'free-full-text'
  | 'open-access-pdf'
  | 'publisher-hosted'
  | 'institutional-access'
  | 'user-uploaded-pdf'
  | 'restricted';

export interface LiteratureOALocation {
  provider: LiteratureProviderKey | 'publisher' | 'user';
  url: string;
  pdfUrl?: string;
  xmlUrl?: string;
  license?: string;
  version?: string;
  verifiedAccessible: boolean;
  label: string;
}

export interface LiteraturePaperRecord {
  id: string;
  title: string;
  normalizedTitle: string;
  authors: string[];
  affiliations: string[];
  abstract: string;
  journal: string;
  publisher?: string;
  publicationDate: string | null;
  publicationYear: number | null;
  volume?: string;
  issue?: string;
  pages?: string;
  language?: string;
  publicationType: string[];
  studyDesign?: string;
  species?: 'Human' | 'Animal' | 'In-vitro / Preclinical' | 'Unspecified';
  meshTerms: string[];
  keywords: string[];
  doi?: string;
  pmid?: string;
  pmcId?: string;
  openAlexId?: string;
  semanticScholarId?: string;
  nctId?: string;
  citationCount: number | null;
  referenceCount?: number | null;
  isOpenAccess: boolean;
  oaStatus: FullTextAccessStatus;
  oaLocations: LiteratureOALocation[];
  sourceUrl: string;
  sources: LiteratureProviderKey[];
  sourceUrls: Partial<Record<LiteratureProviderKey, string>>;
  fieldProvenance: Record<string, LiteratureProviderKey>;
  isRetracted?: boolean;
  trialPhase?: string;
  trialStatus?: string;
  trialSponsor?: string;
  trialInterventions?: string[];
  trialHasResults?: boolean;
  retrievedAt: string;
}

export interface LiteratureDuplicateCandidate {
  id: string;
  primaryPaperId: string;
  secondaryTitle: string;
  secondarySource: LiteratureProviderKey;
  secondaryIdentifier: string;
  reason: 'exact-doi' | 'exact-pmid' | 'exact-pmcid' | 'title-author-year' | 'similar-title-review';
  confidence: 'exact' | 'high' | 'uncertain';
  mergedFields: string[];
  status: 'merged' | 'pending-review' | 'kept-separate';
  detectedAt: string;
}

export interface LiteratureProviderConfig {
  key: LiteratureProviderKey;
  name: string;
  organization: string;
  endpointUrl: string;
  enabled: boolean;
  priority: number;
  rateLimitPerMinute: number;
  requiresApiKey: boolean;
  apiKeyConfigured?: boolean;
  description: string;
  supportsFullText: boolean;
  lastStatus?: 'ok' | 'error' | 'rate-limited' | 'never';
  lastError?: string | null;
  lastResultCount?: number;
  lastCheckedAt?: string | null;
}

export interface LiteratureSearchFilters {
  query: string;
  mode: 'basic' | 'advanced' | 'boolean' | 'exact' | 'author' | 'identifier' | 'journal' | 'clinical-trial';
  providers: LiteratureProviderKey[];
  yearFrom?: number;
  yearTo?: number;
  author?: string;
  journal?: string;
  publicationType?: string;
  openAccessOnly?: boolean;
  language?: string;
  studyDesign?: string;
  species?: string;
  trialPhase?: string;
  sortBy: 'relevance' | 'newest' | 'oldest' | 'citations' | 'year' | 'title';
  page: number;
  pageSize: number;
}

export interface LiteratureSearchResponse {
  query: string;
  totalEstimated: number;
  returnedCount: number;
  duplicatesMerged: number;
  page: number;
  pageSize: number;
  providerStatus: Array<{
    provider: LiteratureProviderKey;
    status: 'ok' | 'error' | 'rate-limited' | 'skipped';
    count: number;
    durationMs: number;
    error?: string;
  }>;
  results: LiteraturePaperRecord[];
}

export interface UserPaperCollection {
  id: string;
  userId: string;
  name: string;
  description: string;
  parentId: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface UploadedPdfInfo {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  versionHash: string;
  pageCount: number | null;
  extractionStatus: 'extracted' | 'partial' | 'no-text-layer' | 'ocr-not-configured' | 'failed';
  extractionNote: string;
  uploadedAt: string;
  hasLocalBlob: boolean;
}

export interface UserPaperLibraryEntry {
  id: string;
  userId: string;
  paperId: string;
  paper: LiteraturePaperRecord;
  collectionIds: string[];
  tags: string[];
  notes: string;
  readStatus: 'unread' | 'reading' | 'read';
  important: boolean;
  archived: boolean;
  uploadedPdf?: UploadedPdfInfo | null;
  extractedTextPreview?: string;
  savedAt: string;
  updatedAt: string;
  lastOpenedAt?: string | null;
}

export interface UserPaperAnnotation {
  id: string;
  userId: string;
  paperId: string;
  pdfVersion: string;
  pageNumber: number;
  color: 'yellow' | 'green' | 'blue' | 'pink';
  highlightText: string;
  comment: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserReadingProgress {
  userId: string;
  paperId: string;
  pdfVersion?: string;
  lastPage: number;
  totalPages: number;
  percentComplete: number;
  bookmarkedPages: number[];
  updatedAt: string;
}

export interface LiteratureAIAnalysisRecord {
  id: string;
  userId: string;
  paperId: string;
  version: number;
  basis: 'abstract-only' | 'full-text' | 'metadata-only';
  source: 'gemini' | 'structured-reference';
  model: string;
  generatedAt: string;
  summary: {
    background: string;
    problem: string;
    objective: string;
    hypothesis: string;
    methodology: string;
    materials: string;
    experimentalDesign: string;
    populationOrModel: string;
    mainFindings: string[];
    statisticalAnalysis: string;
    limitations: string[];
    conclusion: string;
    futureDirections: string[];
  };
  sections: Array<{ section: string; status: 'analyzed' | 'not-available'; notes: string }>;
  pharmaExtraction: Record<string, string>;
  qualityObservations: {
    studyDesign: string;
    strengths: string[];
    limitations: string[];
    sampleSizeInfo: string;
    controlsInfo: string;
    biasRisks: string[];
    reproducibilityNotes: string;
    evidenceNote: string;
  };
}

export interface LiteraturePaperComparisonResult {
  papers: Array<{ id: string; title: string; year: number | null; journal: string }>;
  matrix: Array<{
    dimension: string;
    values: Record<string, string>;
  }>;
  commonFindings: string[];
  conflictingFindings: string[];
  methodologicalDifferences: string[];
  researchTrends: string[];
  evidenceGaps: string[];
  compatibilityWarning: string;
  source: 'gemini' | 'structured-reference';
  model: string;
}

export type ReviewProjectType =
  | 'Narrative Review'
  | 'Traditional Literature Review'
  | 'Systematic Review'
  | 'Scoping Review'
  | 'Integrative Review'
  | 'Rapid Review'
  | 'Meta-analysis Preparation';

export type ScreeningDecisionValue = 'pending' | 'include' | 'exclude' | 'maybe';

export interface RiskOfBiasAssessment {
  tool: 'RoB 2 (v2019)' | 'ROBINS-I (v2016)' | 'Newcastle-Ottawa Scale' | 'QUADAS-2';
  toolSource: string;
  overallJudgment: 'Low' | 'Some concerns / Moderate' | 'High / Serious' | 'Not assessed';
  domains: Record<string, string>;
  reviewerNote: string;
  assessedBy: string;
  assessedAt: string;
}

export interface LiteratureReviewRecord {
  id: string;
  paperId: string;
  paperTitle: string;
  authors: string[];
  year: number | null;
  journal: string;
  sourceDatabase: string;
  screeningStatus: ScreeningDecisionValue;
  exclusionReason: string;
  reviewerDecisions: Array<{
    reviewerId: string;
    reviewerName: string;
    decision: ScreeningDecisionValue;
    reason: string;
    timestamp: string;
  }>;
  hasConflict: boolean;
  fullTextRetrieved: boolean;
  fullTextStatus: 'not-sought' | 'sought-retrieved' | 'not-retrieved' | 'included' | 'excluded';
  fullTextExclusionReason: string;
  extraction: {
    objective: string;
    methodology: string;
    sampleSize: string;
    materials: string;
    mainFindings: string;
    limitations: string;
    researchGap: string;
    relevance: string;
    customFields: Record<string, string>;
  };
  reviewerNotes: string;
  riskOfBias?: RiskOfBiasAssessment;
}

export interface LiteratureReviewProject {
  id: string;
  userId: string;
  title: string;
  topic: string;
  researchQuestion: string;
  objectives: string;
  researchArea: string;
  reviewType: ReviewProjectType;
  dateRange: string;
  inclusionCriteria: string;
  exclusionCriteria: string;
  searchStrategy: string;
  selectedDatabases: LiteratureProviderKey[];
  multiReviewerEnabled: boolean;
  customColumns: string[];
  records: LiteratureReviewRecord[];
  recordsRemovedDuplicates: number;
  createdAt: string;
  updatedAt: string;
}

export interface PRISMACounts {
  recordsIdentified: number;
  byDatabase: Record<string, number>;
  duplicatesRemoved: number;
  recordsScreened: number;
  recordsExcludedTitleAbstract: number;
  reportsSoughtForRetrieval: number;
  reportsNotRetrieved: number;
  reportsAssessedEligibility: number;
  reportsExcludedFullText: number;
  exclusionReasonsBreakdown: Record<string, number>;
  studiesIncluded: number;
}

export interface LiteratureAlert {
  id: string;
  userId: string;
  name: string;
  query: string;
  author?: string;
  identifier?: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  active: boolean;
  lastRunAt: string | null;
  lastMatchCount: number;
  createdAt: string;
}

export interface LiteratureNotification {
  id: string;
  userId: string;
  alertId: string;
  title: string;
  message: string;
  matchedPaperIds: string[];
  read: boolean;
  createdAt: string;
}

export interface LiteratureSearchHistoryEntry {
  id: string;
  userId: string;
  query: string;
  mode: string;
  providers: LiteratureProviderKey[];
  resultCount: number;
  timestamp: string;
}

export interface LiteratureSettings {
  maxFileSizeMb: number;
  maxComparisonPapers: number;
  defaultCitationStyle: CitationStyleKey;
  aiEnabled: boolean;
  recommendationsEnabled: boolean;
  ocrConfigured: boolean;
  schedulerEnabledOnServer: boolean;
  defaultLanguage: string;
  updatedAt: string;
}

export interface LiteratureAuditLog {
  id: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}

export interface LiteratureDashboardStats {
  totalSavedPapers: number;
  recentlyAddedPapers: number;
  unreadPapers: number;
  openAccessPapers: number;
  papersAwaitingScreening: number;
  activeLiteratureReviews: number;
  savedCollections: number;
  researchProjects: number;
}

export interface LiteratureBootstrapPayload {
  library: UserPaperLibraryEntry[];
  collections: UserPaperCollection[];
  reviews: LiteratureReviewProject[];
  alerts: LiteratureAlert[];
  notifications: LiteratureNotification[];
  searchHistory: LiteratureSearchHistoryEntry[];
  readingProgress: Record<string, UserReadingProgress>;
  providers: LiteratureProviderConfig[];
  settings: LiteratureSettings;
  stats: LiteratureDashboardStats;
  recommendationsEnabled: boolean;
}

export type WritingReferenceBridge = WritingReference;

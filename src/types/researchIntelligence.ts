// ====================================================
// RXSCHOLAR — AUTOMATED RESEARCH INTELLIGENCE & KNOWLEDGE MANAGEMENT TYPES
// ====================================================

export type VerificationStatus =
  | 'Verified'
  | 'Partially Verified'
  | 'Unverified'
  | 'Invalid'
  | 'Source Unavailable';

export type ReviewStatus =
  | 'pending'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'revision_requested';

export type PublicationStatus =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'archived';

export type EvidenceType =
  | 'Systematic Review'
  | 'Meta-Analysis'
  | 'Randomized Controlled Trial'
  | 'Clinical Study'
  | 'Observational Study'
  | 'Preclinical In Vivo Study'
  | 'In Vitro Study'
  | 'In Silico Study'
  | 'Analytical Method Study'
  | 'Formulation Study'
  | 'Case Report'
  | 'Review Article'
  | 'Regulatory Document'
  | 'Insufficient Evidence';

export type PolicyTier = 'Policy A' | 'Policy B' | 'Policy C';

export type ResearchDisciplineFilter =
  | 'All'
  | 'Pharmacology'
  | 'Pharmaceutics'
  | 'Medicinal Chemistry'
  | 'Pharmaceutical Chemistry'
  | 'Pharmacognosy'
  | 'Pharmaceutical Analysis'
  | 'Microbiology'
  | 'Biotechnology'
  | 'Biochemistry'
  | 'Clinical Pharmacy'
  | 'Regulatory Affairs'
  | 'Drug Safety';

export interface ResearchPaperRecord {
  paperId: string;
  title: string;
  authors: string[];
  abstract: string;
  journal: string;
  publicationDate: string;
  publicationYear: number;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  source: 'pubmed' | 'crossref' | 'openalex' | 'europepmc' | 'manual';
  sourceUrl: string;
  fullTextUrl?: string;
  keywords: string[];
  categories: string[];
  relatedTopics: string[];
  evidenceType: EvidenceType;
  publicationType: string;
  citationCount?: number;
  sourceVerificationStatus: VerificationStatus;
  verificationDetails?: {
    checkedSources: string[];
    matchedFields: string[];
    mismatchedFields: string[];
    titleSimilarity?: number;
    verifiedAt: string;
    notes?: string;
  };
  summary: string;
  keyFindings: string[];
  limitations: string;
  researchImplications: string;
  aiGeneratedSummary?: {
    overview: string;
    methodologySummary: string;
    keyResults: string[];
    clinicalOrScientificSignificance: string;
    evidenceStrength: string;
    gapsAndLimitations: string[];
  };
  summaryModel?: string;
  summaryGeneratedAt?: string;
  policyTier?: PolicyTier;
  clinicalSafetyFlag?: boolean;
  mergedFromIds?: string[];
  provenanceLog?: Array<{
    source: string;
    action: string;
    timestamp: string;
    fieldsUpdated: string[];
  }>;
  indexedAt: string;
  lastUpdated: string;
  reviewStatus: ReviewStatus;
  publicationStatus: PublicationStatus;
  reviewerNotes?: string;
  bookmarksCount?: number;
  viewsCount?: number;
}

export interface ResearchTopicRecord {
  topicId: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  relatedTopics: string[];
  synonyms: string[];
  keywords: string[];
  linkedSubjects: string[];
  linkedEquipment: string[];
  linkedCompounds: string[];
  linkedMedicines: string[];
  linkedResearch: string[];
  contentCompleteness: number; // 0-100 calculated mathematically
  completenessBreakdown?: {
    requiredSectionsScore: number;
    referencesScore: number;
    verifiedFactsScore: number;
    depthScore: number;
    freshnessScore: number;
  };
  priorityTier?: 'high' | 'medium' | 'low';
  lastResearchUpdate: string;
  enabled: boolean;
}

export interface EducationalContentRecord {
  contentId: string;
  title: string;
  topicId: string;
  subject: string;
  course: string;
  semester: string;
  unit: string;
  difficulty: 'basic' | 'detailed' | 'advanced';
  contentDepth: 'basic' | 'detailed' | 'advanced';
  introduction: string;
  learningObjectives: string[];
  sections: {
    overview: string;
    fundamentals: string;
    mechanismsOrPrinciples: string;
    practicalApplications: string;
    examplesAndCaseStudies: string;
    tablesOrComparisons: Array<{ title: string; headers: string[]; rows: string[][] }>;
    diagramsOrVisualDescriptions: Array<{ title: string; description: string; labels: string[] }>;
    examPreparationSummary: string;
    commonMisconceptions: string[];
  };
  diagrams: Array<{ title: string; description: string; caption?: string }>;
  tables: Array<{ title: string; headers: string[]; rows: string[][] }>;
  examples: string[];
  applications: string[];
  quiz: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    difficulty: 'easy' | 'medium' | 'hard';
  }>;
  references: Array<{
    title: string;
    authors?: string[];
    journal?: string;
    year?: number;
    doi?: string;
    pmid?: string;
    url?: string;
    verificationStatus: VerificationStatus;
  }>;
  relatedTopics: string[];
  contentVersion: number;
  generatedBy: 'gemini-ai' | 'editorial' | 'hybrid';
  generationModel: string;
  sourceCoverage: number; // 0-100
  completenessScore: number; // 0-100
  scientificReviewStatus: ReviewStatus;
  publicationStatus: PublicationStatus;
  createdAt: string;
  updatedAt: string;
  lastVerifiedAt: string;
}

export interface ResearchUpdateRecord {
  updateId: string;
  topicId: string;
  topicName?: string;
  researchPaperId: string;
  paperTitle?: string;
  updateType: 'metadata_enrichment' | 'new_evidence' | 'educational_expansion' | 'safety_or_clinical' | 'freshness_refresh';
  policyTier: PolicyTier;
  previousContentVersion: number;
  proposedContent: Record<string, any>;
  evidence: {
    summary: string;
    confidenceScore: number;
    requiresHumanReview: boolean;
    claimsSupportedBySource: boolean;
    sourceGroundingNotes: string;
  };
  sourceReferences: Array<{
    pmid?: string;
    doi?: string;
    title: string;
    url: string;
    verificationStatus: VerificationStatus;
  }>;
  changeSummary: string;
  impactAssessment: string;
  confidence: number;
  reviewStatus: ReviewStatus;
  publicationStatus: PublicationStatus;
  reviewerNotes?: string;
  createdAt: string;
  reviewedAt?: string;
  publishedAt?: string;
}

export interface SourceRegistryRecord {
  sourceId: string;
  sourceName: string;
  sourceType: 'literature_index' | 'doi_registry' | 'scholarly_graph' | 'chemistry' | 'pharmacovigilance' | 'regulatory';
  baseUrl: string;
  apiEndpoint: string;
  enabled: boolean;
  priority: number;
  reliabilityCategory: 'Tier 1 Authoritative' | 'Tier 2 Peer-Reviewed Graph' | 'Tier 3 Supplemental';
  accessPolicy: 'Public API' | 'Polite Pool Mailto' | 'Optional API Key';
  rateLimit: {
    requestsPerSecond: number;
    burstLimit: number;
  };
  lastSuccessfulFetch?: string;
  lastFailure?: {
    timestamp: string;
    message: string;
  };
  configuration: Record<string, any>;
}

export interface ResearchJobRecord {
  jobId: string;
  jobType: 'discovery' | 'validation' | 'topic_expansion' | 'freshness_audit' | 'report_generation';
  source: string;
  query?: string;
  topicId?: string;
  startTime: string;
  endTime?: string;
  status: 'queued' | 'running' | 'paused' | 'stopped' | 'completed' | 'completed_with_errors' | 'failed';
  progress: number; // 0-100
  currentStage: string;
  recordsFound: number;
  recordsProcessed: number;
  recordsSkipped: number;
  recordsFailed: number;
  duplicatesDetected: number;
  contentGenerated: number;
  contentPublished: number;
  errors: Array<{
    stage: string;
    itemId?: string;
    message: string;
    timestamp: string;
    retryable: boolean;
  }>;
  deadLetters?: Array<{
    itemId: string;
    stage: string;
    error: string;
    attempts: number;
    timestamp: string;
  }>;
  checkpoints?: {
    lastProcessedIndex: number;
    candidatePmids: string[];
    processedPmids: string[];
  };
  retryCount: number;
  estimatedCost: number;
  actualCost: number;
  tokensUsed?: {
    inputTokens: number;
    outputTokens: number;
  };
  triggeredBy: string;
  createdAt: string;
}

export interface ContentReviewRecord {
  reviewId: string;
  contentId: string;
  contentType: 'researchPaper' | 'researchUpdate' | 'educationalContent' | 'contentVersion';
  reviewerId: string;
  decision: 'approved' | 'rejected' | 'revision_requested';
  comments: string;
  changesRequested?: string[];
  previousVersion: number;
  proposedVersion: number;
  reviewedAt: string;
}

export interface ContentVersionSnapshot {
  versionId: string;
  contentId: string;
  contentType: 'educationalContent' | 'researchTopic' | 'researchPaper';
  title: string;
  versionNumber: number;
  contentSnapshot: Record<string, any>;
  updateReason: string;
  sourceEvidence: Array<{
    pmid?: string;
    doi?: string;
    title: string;
    url?: string;
  }>;
  diffSummary?: string;
  status: 'approved' | 'pending_review' | 'rejected' | 'superseded';
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface AdminAuditLogRecord {
  logId: string;
  adminId: string;
  action: string;
  targetCollection: string;
  targetId: string;
  timestamp: string;
  details: Record<string, any> | string;
}

export interface PubMedQueryConfig {
  queryId: string;
  name: string;
  queryString: string;
  discipline: ResearchDisciplineFilter;
  maxResults: number;
  minYear?: number;
  enabled: boolean;
  lastRunAt?: string;
  lastResultCount?: number;
  createdAt: string;
}

export interface AiBudgetConfig {
  dailyUsdBudget: number;
  monthlyUsdBudget: number;
  maxPapersPerDay: number;
  maxAiSummariesPerDay: number;
  maxTopicExpansionsPerWeek: number;
  maxBatchSize: number;
  maxConcurrency: number;
  autoPauseOnBudgetExhausted: boolean;
}

export interface AiUsageTracker {
  dateKey: string; // YYYY-MM-DD UTC
  monthKey: string; // YYYY-MM UTC
  dailyRequests: number;
  monthlyRequests: number;
  dailyInputTokens: number;
  dailyOutputTokens: number;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  dailyEstimatedCostUsd: number;
  monthlyEstimatedCostUsd: number;
  dailyPapersIndexed: number;
  dailySummariesGenerated: number;
  weeklyTopicExpansions: number;
  failedCalls: number;
  retriedCalls: number;
  rateLimitHits: number;
  budgetPaused: boolean;
  lastUpdated: string;
}

export interface ScheduleTaskConfig {
  scheduleId: 'daily_discovery' | 'weekly_expansion' | 'monthly_intelligence';
  name: string;
  description: string;
  enabled: boolean;
  cadence: 'daily' | 'weekly' | 'monthly';
  utcHour: number;
  utcMinute: number;
  dayOfWeek?: number; // 0-6
  dayOfMonth?: number; // 1-28
  lastRunAt?: string;
  nextRunAt: string;
  lastStatus?: string;
}

export interface FreshnessAlertRecord {
  alertId: string;
  targetType: 'researchTopic' | 'educationalContent' | 'researchPaper';
  targetId: string;
  title: string;
  priorityTier: 'high' | 'medium' | 'low';
  daysSinceLastUpdate: number;
  thresholdDays: number;
  reason: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAt: string;
}

export interface PipelinePolicyConfig {
  autoDiscoveryEnabled: boolean;
  autoValidationEnabled: boolean;
  autoGenerationEnabled: boolean;
  autoPublishPolicyA: boolean; // Low-risk metadata only
  autoPublishPolicyB: boolean; // Drafts (default false -> draft queue)
  requireHumanReviewPolicyC: boolean; // Always true for clinical/safety/dosage/regulatory
  defaultDepth: 'basic' | 'detailed' | 'advanced';
}

export interface UserTopicNotificationRecord {
  notificationId: string;
  userId?: string;
  topic: string;
  discipline: string;
  paperId: string;
  paperTitle: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

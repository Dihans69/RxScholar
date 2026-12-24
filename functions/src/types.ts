import { HttpsError } from 'firebase-functions/v2/https';

export type AdminPermissionKey =
  | 'manageUsers'
  | 'manageContent'
  | 'manageEquipment'
  | 'manageResearch'
  | 'manageMemberships'
  | 'manageSystemSettings'
  | 'viewAuditLogs'
  | 'manageIntegrations'
  | 'manageIntegrationSecrets'
  | 'manageAIModels'
  | 'manageAIPrompts'
  | 'manageAIConfigurations'
  | 'manageAIUsage'
  | 'manageResearchAnalysis'
  | 'manageGeneratedContent'
  | 'approveAIContent'
  | 'publishAIContent'
  | 'manageWritingStudio'
  | 'manageDocumentTypes'
  | 'manageTemplates'
  | 'manageWritingPrompts'
  | 'manageAIWritingSettings'
  | 'manageWritingMembership'
  | 'viewWritingAnalytics'
  | 'manageWritingContent'
  | 'managePharmacyNotes'
  | 'managePharmacyCatalogue'
  | 'managePharmacyTemplates'
  | 'managePharmacyPrompts'
  | 'managePharmacyAISettings'
  | 'managePharmacySources'
  | 'managePharmacyMembership'
  | 'viewPharmacyAnalytics'
  | 'publishPharmacyNotes';

export type AdminPermissionsMap = Record<AdminPermissionKey, boolean>;

export const ADMIN_PERMISSION_KEYS: AdminPermissionKey[] = [
  'manageUsers',
  'manageContent',
  'manageEquipment',
  'manageResearch',
  'manageMemberships',
  'manageSystemSettings',
  'viewAuditLogs',
  'manageIntegrations',
  'manageIntegrationSecrets',
  'manageAIModels',
  'manageAIPrompts',
  'manageAIConfigurations',
  'manageAIUsage',
  'manageResearchAnalysis',
  'manageGeneratedContent',
  'approveAIContent',
  'publishAIContent',
  'manageWritingStudio',
  'manageDocumentTypes',
  'manageTemplates',
  'manageWritingPrompts',
  'manageAIWritingSettings',
  'manageWritingMembership',
  'viewWritingAnalytics',
  'manageWritingContent',
  'managePharmacyNotes',
  'managePharmacyCatalogue',
  'managePharmacyTemplates',
  'managePharmacyPrompts',
  'managePharmacyAISettings',
  'managePharmacySources',
  'managePharmacyMembership',
  'viewPharmacyAnalytics',
  'publishPharmacyNotes',
];

export const SUPER_ADMIN_PERMISSIONS: AdminPermissionsMap = {
  manageUsers: true,
  manageContent: true,
  manageEquipment: true,
  manageResearch: true,
  manageMemberships: true,
  manageSystemSettings: true,
  viewAuditLogs: true,
  manageIntegrations: true,
  manageIntegrationSecrets: true,
  manageAIModels: true,
  manageAIPrompts: true,
  manageAIConfigurations: true,
  manageAIUsage: true,
  manageResearchAnalysis: true,
  manageGeneratedContent: true,
  approveAIContent: true,
  publishAIContent: true,
  manageWritingStudio: true,
  manageDocumentTypes: true,
  manageTemplates: true,
  manageWritingPrompts: true,
  manageAIWritingSettings: true,
  manageWritingMembership: true,
  viewWritingAnalytics: true,
  manageWritingContent: true,
  managePharmacyNotes: true,
  managePharmacyCatalogue: true,
  managePharmacyTemplates: true,
  managePharmacyPrompts: true,
  managePharmacyAISettings: true,
  managePharmacySources: true,
  managePharmacyMembership: true,
  viewPharmacyAnalytics: true,
  publishPharmacyNotes: true,
};

export const STANDARD_ADMIN_PERMISSIONS: AdminPermissionsMap = {
  manageUsers: false,
  manageContent: true,
  manageEquipment: true,
  manageResearch: true,
  manageMemberships: false,
  manageSystemSettings: false,
  viewAuditLogs: false,
  manageIntegrations: false,
  manageIntegrationSecrets: false,
  manageAIModels: false,
  manageAIPrompts: false,
  manageAIConfigurations: false,
  manageAIUsage: false,
  manageResearchAnalysis: true,
  manageGeneratedContent: true,
  approveAIContent: false,
  publishAIContent: false,
  manageWritingStudio: false,
  manageDocumentTypes: false,
  manageTemplates: false,
  manageWritingPrompts: false,
  manageAIWritingSettings: false,
  manageWritingMembership: false,
  viewWritingAnalytics: false,
  manageWritingContent: false,
  managePharmacyNotes: false,
  managePharmacyCatalogue: true,
  managePharmacyTemplates: false,
  managePharmacyPrompts: false,
  managePharmacyAISettings: false,
  managePharmacySources: false,
  managePharmacyMembership: false,
  viewPharmacyAnalytics: false,
  publishPharmacyNotes: false,
};

export type AuditResult = 'SUCCESS' | 'FAILURE' | 'DENIED';

export function sanitizePermissions(
  input: unknown,
  fallback: AdminPermissionsMap = STANDARD_ADMIN_PERMISSIONS
): AdminPermissionsMap {
  const result: AdminPermissionsMap = { ...fallback };
  if (input && typeof input === 'object') {
    const raw = input as Record<string, unknown>;
    for (const key of ADMIN_PERMISSION_KEYS) {
      if (typeof raw[key] === 'boolean') {
        result[key] = raw[key] as boolean;
      }
    }
  }
  return result;
}

export function assertNonEmptyString(val: unknown, fieldName: string, maxLength = 500): string {
  if (typeof val !== 'string' || val.trim().length === 0) {
    throw new HttpsError('invalid-argument', `Field '${fieldName}' must be a non-empty string.`);
  }
  const trimmed = val.trim();
  if (trimmed.length > maxLength) {
    throw new HttpsError('invalid-argument', `Field '${fieldName}' exceeds maximum length (${maxLength}).`);
  }
  return trimmed;
}

export function assertValidEmail(val: unknown, fieldName = 'email'): string {
  const email = assertNonEmptyString(val, fieldName, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', `Field '${fieldName}' is not a valid email address.`);
  }
  return email;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

// ====================================================
// Phase 2: PubMed Research Integration Types
// ====================================================

export type PubMedDateRangePreset = '7d' | '30d' | '90d' | '1y' | 'custom' | 'all';
export type PubMedSortOption = 'most_recent' | 'publication_date' | 'best_match';
export type FullTextAvailability = 'available' | 'restricted' | 'unknown';
export type PaperRetrievalStatus = 'retrieved' | 'partial' | 'failed';
export type PaperPublicationStatus = 'draft' | 'pending_review' | 'published' | 'archived' | 'rejected';

export interface PubMedSearchInput {
  query?: string;
  advancedQuery?: string;
  category?: string;
  dateRange?: PubMedDateRangePreset;
  customStartDate?: string;
  customEndDate?: string;
  sortBy?: PubMedSortOption;
  retstart?: number;
  retmax?: number;
}

export interface PubMedArticleRecord {
  pmid: string;
  doi: string;
  normalizedDoi: string;
  pmcId: string;
  title: string;
  abstract: string;
  authors: string[];
  journal: string;
  publicationDate: string;
  publicationYear: number;
  receivedAt: string | null;
  articleTypes: string[];
  keywords: string[];
  meshTerms: string[];
  source: 'pubmed';
  sourceURL: string;
  fullTextAvailability: FullTextAvailability;
  fullTextUrl?: string;
  retrievalStatus: PaperRetrievalStatus;
  alreadyImported?: boolean;
  existingPaperId?: string | null;
  duplicateReason?: 'pmid' | 'doi' | 'title_journal' | null;
}

export interface ResearchPaperRecordDoc {
  id: string;
  paperId: string;
  title: string;
  abstract: string;
  authors: string[];
  journal: string;
  doi: string;
  normalizedDoi: string;
  pmid: string;
  pmcId: string;
  publicationDate: string;
  publicationYear: number;
  receivedAt: string | null;
  indexedAt: string;
  source: 'pubmed' | string;
  sourceURL: string;
  fullTextUrl?: string;
  keywords: string[];
  meshTerms: string[];
  articleTypes: string[];
  researchArea: string;
  topicIds: string[];
  relatedPmids: string[];
  accessType: 'open_access' | 'subscription' | 'preprint' | 'unknown';
  fullTextAvailability: FullTextAvailability;
  retrievalStatus: PaperRetrievalStatus;
  publicationStatus: PaperPublicationStatus;
  verificationStatus:
    | 'Verified'
    | 'Partially Verified'
    | 'Unverified'
    | 'Source Unavailable'
    | 'verified'
    | 'unverified'
    | 'rejected';
  aiSummary: Record<string, unknown> | string | null;
  provenance: {
    source: 'pubmed' | string;
    endpoint: string;
    fetchedAt: string;
    queryUsed?: string;
    retmode?: string;
    rawFieldsPreserved: boolean;
  };
  editorialNotes?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  citationCount?: number;
  viewsCount?: number;
  bookmarksCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchTopicRecordDoc {
  id: string;
  topicName: string;
  name?: string;
  description: string;
  category: string;
  researchCategory?: string;
  keywords: string[];
  searchQuery: string;
  pubmedQuery?: string;
  updateFrequency: 'daily' | 'weekly' | 'monthly' | 'manual';
  isActive: boolean;
  enabled?: boolean;
  autoDiscoveryEnabled?: boolean;
  dateWindowDays?: number;
  overlapHours?: number;
  maxResultsPerRun?: number;
  sortBy?: PubMedSortOption;
  lastCheckedAt: string | null;
  lastUpdatedAt: string | null;
  lastSearchAt?: string | null;
  lastSuccessfulImportAt?: string | null;
  importedCount?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchJobRecordDoc {
  id: string;
  jobId: string;
  jobType: 'discovery' | 'verification' | 'summary' | 'sync';
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  source: string;
  topicId: string;
  startedAt: string;
  completedAt: string | null;
  totalItems: number;
  processedItems: number;
  failedItems: number;
  papersDiscovered: number;
  papersImported: number;
  papersSkippedDuplicates: number;
  failedRecords: number;
  retryCount: number;
  errorDetails: Array<{ pmid?: string; reason: string }>;
  lockKey?: string | null;
  queryUsed?: string;
  dateRange?: string;
  errorMessage: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PubMedImportSummary {
  jobId: string;
  discovered: number;
  imported: number;
  skippedDuplicates: number;
  failed: number;
  importedPaperIds: string[];
  duplicates: Array<{ pmid: string; reason: 'pmid' | 'doi' | 'title_journal'; existingPaperId: string }>;
  failures: Array<{ pmid?: string; reason: string }>;
}

// ====================================================
// Phase 3: Gemini AI Research Intelligence & Content Engine Types
// ====================================================

export type AIFeatureKey =
  | 'paper_summarization'
  | 'evidence_extraction'
  | 'literature_review'
  | 'gap_analysis'
  | 'research_question_generation'
  | 'paper_comparison'
  | 'paper_qa'
  | 'pharmacy_notes'
  | 'mcq_generation'
  | 'tutorial_generation'
  | 'article_generation'
  | 'topic_explanation'
  | 'diagram_specification';

export type AIWritingStyle =
  | 'academic'
  | 'concise'
  | 'detailed'
  | 'clinical'
  | 'exam-oriented'
  | 'beginner-friendly';

export type AICitationStyle = 'Vancouver' | 'APA' | 'AMA' | 'IEEE';

export type AIReviewStatus = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'revision_requested' | 'published';

export type ThinkingLevelOption = 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface AIModelConfig {
  modelId: string;
  displayName: string;
  provider: 'google-gemini' | string;
  description: string;
  role: 'default' | 'fast' | 'reasoning' | 'deep_analysis' | 'custom';
  isEnabled: boolean;
  isDefault: boolean;
  isFallback: boolean;
  priorityOrder: number;
  supportsTemperature: boolean;
  supportsTopP: boolean;
  supportsTopK: boolean;
  supportsThinkingLevel: boolean;
  allowedThinkingLevels?: ThinkingLevelOption[];
  supportsStructuredJson: boolean;
  maxContextTokens: number;
  maxOutputTokensCap: number;
  recommendedFeatures: AIFeatureKey[];
  inputCostPerMillionUsd: number;
  outputCostPerMillionUsd: number;
}

export interface AIConfigurationDoc {
  id: string;
  configId: string;
  aiEnabled: boolean;
  activeModel: string;
  fallbackModel: string;
  fallbackChain: string[];
  models: AIModelConfig[];
  featureModels: Partial<Record<AIFeatureKey, string>>;
  enabledFeatures: Record<AIFeatureKey, boolean>;
  parameters: {
    temperature: number;
    maxOutputTokens: number;
    topP: number;
    topK: number;
    thinkingLevel: ThinkingLevelOption;
    requestTimeoutMs: number;
    maxRetries: number;
  };
  contentDefaults: {
    defaultOutputFormat: 'structured_json' | 'markdown' | 'html_sections';
    defaultWritingStyle: AIWritingStyle | string;
    defaultLanguage: string;
    supportedLanguages: string[];
    educationLevels: string[];
    researchCategories: string[];
    difficultyLevels: string[];
    defaultCitationStyle: AICitationStyle;
    minPapersForLiteratureReview: number;
    maxPapersPerBatch: number;
    maxPapersForComparison: number;
    requireSourceGrounding: boolean;
    allowAbstractOnlyAnalysis: boolean;
    enableDiagramSpecification: boolean;
  };
  policies: {
    requireManualReviewBeforePublish: boolean;
    autoPublishGeneratedNotes: boolean;
    autoPublishMcqs: boolean;
    autoPublishResearchSummaries: boolean;
    autoApproveVerifiedOnly: boolean;
    enableDailyAutoGeneration: boolean;
    enableWeeklyResearchDigest: boolean;
    enableWeeklyGapDetection: boolean;
    enableAutoExpansionOnImport: boolean;
    maxItemsPerScheduledRun: number;
  };
  quotas: {
    dailyRequestLimit: number;
    monthlyRequestLimit: number;
    dailyTokenBudget: number;
    monthlyTokenBudget: number;
    perUserDailyLimit: number;
    blockOnBudgetExceeded: boolean;
  };
  schedules: {
    dailyContentCron: string;
    weeklyDigestCron: string;
    weeklyGapCron: string;
  };
  version: number;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIPromptTemplateDoc {
  id: string;
  promptId: string;
  name: string;
  description: string;
  featureKey: AIFeatureKey | string;
  category: string;
  systemInstruction: string;
  userPromptTemplate: string;
  variables: string[];
  outputSchemaDescription?: string;
  outputFormat: 'structured_json' | 'markdown' | 'plain_text';
  modelOverride?: string | null;
  temperatureOverride?: number | null;
  maxTokensOverride?: number | null;
  isActive: boolean;
  isDefaultForFeature: boolean;
  currentVersion: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIPromptVersionDoc {
  id: string;
  versionId: string;
  promptId: string;
  versionNumber: number;
  name: string;
  systemInstruction: string;
  userPromptTemplate: string;
  variables: string[];
  outputFormat: string;
  changeNote: string;
  changedBy: string;
  createdAt: string;
}

export interface OutputTemplateSection {
  key: string;
  label: string;
  required: boolean;
  description: string;
}

export interface OutputTemplateDoc {
  id: string;
  templateId: string;
  name: string;
  featureKey: AIFeatureKey | string;
  description: string;
  format: 'structured_json' | 'markdown';
  sections: OutputTemplateSection[];
  formattingInstructions: string;
  exampleOutput?: string;
  isDefault: boolean;
  isActive: boolean;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIGroundingCitation {
  paperId?: string;
  pmid?: string;
  doi?: string;
  title: string;
  journal?: string;
  publicationYear?: number;
  sourceUrl?: string;
  verificationStatus?: string;
  evidenceType?: 'abstract_only' | 'full_text' | 'metadata_only';
  citedClaim?: string;
}

export interface DiagramSpecification {
  id: string;
  diagramType: 'pathway' | 'workflow' | 'flowchart' | 'mechanism' | 'comparison_matrix';
  title: string;
  caption: string;
  mermaidSyntax: string;
  nodes: Array<{ id: string; label: string; group?: string; detail?: string }>;
  edges: Array<{ from: string; to: string; label?: string }>;
}

export interface ResearchAnalysisDoc {
  id: string;
  analysisId: string;
  paperId: string;
  pmid: string;
  doi: string;
  title: string;
  sourceBasis: 'abstract_only' | 'full_text_verified' | 'metadata_only';
  analysisDepthNote: string;
  plainSummary: string;
  technicalSummary: string;
  keyFindings: string[];
  studyObjective: string;
  methodologySummary: string;
  experimentalDesign: string;
  sampleOrPopulation: string;
  drugsStudied: string[];
  formulationsStudied: string[];
  analyticalMethods: string[];
  statisticalOutcomes: string[];
  strengths: string[];
  limitations: string[];
  researchGaps: string[];
  futureResearchDirections: string[];
  clinicalOrIndustrySignificance: string;
  practicalImplications: string;
  directSourceFacts: string[];
  aiInterpretation: string[];
  evidenceStrength: 'Strong' | 'Moderate' | 'Preliminary' | 'Limited';
  confidenceNotes: string;
  citations: AIGroundingCitation[];
  publicationStatus: AIReviewStatus;
  reviewNotes?: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  modelUsed: string;
  requestedModel: string;
  fallbackUsed: boolean;
  promptId: string;
  promptVersion: number;
  language: string;
  writingStyle: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchGapReportDoc {
  id: string;
  reportId: string;
  topicOrCategory: string;
  paperIds: string[];
  underExploredAreas: string[];
  conflictingFindings: Array<{ issue: string; perspectives: string[]; citedPmids: string[] }>;
  methodologicalWeaknesses: string[];
  sampleSizeAndPopulationLimitations: string[];
  formulationAndDeliveryGaps: string[];
  clinicalTranslationBarriers: string[];
  highPriorityResearchOpportunities: Array<{
    title: string;
    rationale: string;
    suggestedDesign: string;
    priority: 'High' | 'Medium' | 'Emerging';
  }>;
  proposedHypotheses: string[];
  suggestedResearchQuestions: string[];
  citations: AIGroundingCitation[];
  isPublic: boolean;
  modelUsed: string;
  createdBy: string;
  createdAt: string;
}

export interface AIGeneratedContentDoc {
  id: string;
  contentId: string;
  contentType:
    | 'pharmacy_note'
    | 'mcq_set'
    | 'tutorial'
    | 'research_article'
    | 'literature_review'
    | 'topic_explanation'
    | 'drug_explanation'
    | 'study_guide'
    | 'paper_comparison';
  featureKey: AIFeatureKey;
  title: string;
  slug: string;
  category: string;
  educationLevel: string;
  difficulty: string;
  writingStyle: string;
  language: string;
  summary: string;
  structuredBody: Record<string, unknown>;
  markdownBody: string;
  diagramSpecs: DiagramSpecification[];
  sourcePaperIds: string[];
  citations: AIGroundingCitation[];
  sourceBasis: 'paper_backed' | 'abstract_only_backed' | 'educational_synthesis';
  verificationNotes: string;
  publicationStatus: AIReviewStatus;
  reviewComments?: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  publishedTargetCollection?: string | null;
  publishedTargetId?: string | null;
  publishedAt?: string | null;
  version: number;
  previousVersions?: Array<{
    version: number;
    title: string;
    structuredBody: Record<string, unknown>;
    markdownBody: string;
    savedAt: string;
    savedBy: string;
    note?: string;
  }>;
  modelUsed: string;
  requestedModel: string;
  fallbackUsed: boolean;
  promptId: string;
  promptVersion: number;
  outputTemplateId?: string | null;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
  };
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIGenerationJobDoc {
  id: string;
  jobId: string;
  featureKey: AIFeatureKey | string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  requestedBy: string;
  inputSummary: string;
  paperIds: string[];
  totalItems: number;
  processedItems: number;
  failedItems: number;
  resultIds: string[];
  modelUsed?: string;
  errorMessage?: string | null;
  retryCount: number;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AIUsageLogDoc {
  id: string;
  logId: string;
  featureKey: AIFeatureKey | string;
  actorUid: string;
  actorEmail?: string;
  requestedModel: string;
  executedModel: string;
  fallbackUsed: boolean;
  promptId?: string;
  promptVersion?: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  success: boolean;
  errorCode?: string | null;
  errorMessage?: string | null;
  paperIds?: string[];
  contentId?: string | null;
  timestamp: string;
}


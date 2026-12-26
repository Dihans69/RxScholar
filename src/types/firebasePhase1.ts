/**
 * RxScholar Phase 1 — Centralized Firestore Schema & RBAC Types
 * Covers all 13 Firestore collections, Admin Custom Claims, Granular Permissions, and Dashboard Analytics.
 */

export type TimestampLike =
  | string
  | number
  | Date
  | { seconds: number; nanoseconds: number; toDate?: () => Date }
  | unknown;

export type PlatformAccountRole = 'user' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'suspended' | 'disabled' | 'deletion_requested';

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
  | 'publishPharmacyNotes'
  | 'manageAcademyContent'
  | 'manageAcademySettings'
  | 'viewAcademyAnalytics'
  | 'manageResearchLab'
  | 'manageDrugLab'
  | 'manageDrugDataSources'
  | 'manageComputationalServices'
  | 'manageResearchContent'
  | 'manageResearchSettings'
  | 'managePVReports'
  | 'managePVReviewer'
  | 'managePVMedicalReview'
  | 'managePVSafetyAlerts'
  | 'managePVTerminology'
  | 'managePVSettings'
  | 'viewPVAuditLogs'
  | 'exportPVPatientData'
  | 'manageIndustrialContent'
  | 'manageIndustrialEquipment'
  | 'manageIndustrialSettings'
  | 'viewIndustrialAnalytics'
  | 'approveIndustrialContent'
  | 'managePharmaLabContent'
  | 'managePharmaLabSettings'
  | 'manageSSTMethods'
  | 'approveSSTCriteria'
  | 'reviewSSTAnalyses'
  | 'manageSSTSettings'
  | 'manageChromatogramContent'
  | 'reviewChromatogramAnalyses'
  | 'transferChromatogramToSST'
  | 'manageChromatogramSettings'
  | 'manageGCMethods'
  | 'approveGCCriteria'
  | 'reviewGCAnalyses'
  | 'manageHPTLCMethods'
  | 'approveHPTLCCriteria'
  | 'reviewHPTLCAnalyses'
  | 'managePhase4Settings'
  | 'manageDissolutionMethods'
  | 'approveDissolutionCriteria'
  | 'reviewDissolutionAnalyses'
  | 'manageDissolutionSettings'
  | 'managePharmaSuiteContent'
  | 'reviewPharmaSuiteRecords'
  | 'approvePharmaSuiteRecords'
  | 'managePharmaSuiteSettings'
  | 'managePharmaNews'
  | 'approvePharmaNews'
  | 'managePharmaNewsSettings'
  | 'manageLiteratureProviders'
  | 'manageLiteratureSettings'
  | 'reviewLiteratureDuplicates'
  | 'manageDiscoveryAI'
  | 'manageDiscoveryProviders'
  | 'manageDataIntegrity'
  | 'reviewDuplicateRecords';

export type AdminPermissionsMap = Record<AdminPermissionKey, boolean>;

export const ALL_ADMIN_PERMISSIONS: AdminPermissionKey[] = [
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
  'manageAcademyContent',
  'manageAcademySettings',
  'viewAcademyAnalytics',
  'manageResearchLab',
  'manageDrugLab',
  'manageDrugDataSources',
  'manageComputationalServices',
  'manageResearchContent',
  'manageResearchSettings',
  'managePVReports',
  'managePVReviewer',
  'managePVMedicalReview',
  'managePVSafetyAlerts',
  'managePVTerminology',
  'managePVSettings',
  'viewPVAuditLogs',
  'exportPVPatientData',
  'manageIndustrialContent',
  'manageIndustrialEquipment',
  'manageIndustrialSettings',
  'viewIndustrialAnalytics',
  'approveIndustrialContent',
  'managePharmaLabContent',
  'managePharmaLabSettings',
  'manageSSTMethods',
  'approveSSTCriteria',
  'reviewSSTAnalyses',
  'manageSSTSettings',
  'manageChromatogramContent',
  'reviewChromatogramAnalyses',
  'transferChromatogramToSST',
  'manageChromatogramSettings',
  'manageGCMethods',
  'approveGCCriteria',
  'reviewGCAnalyses',
  'manageHPTLCMethods',
  'approveHPTLCCriteria',
  'reviewHPTLCAnalyses',
  'managePhase4Settings',
  'manageDissolutionMethods',
  'approveDissolutionCriteria',
  'reviewDissolutionAnalyses',
  'manageDissolutionSettings',
  'managePharmaSuiteContent',
  'reviewPharmaSuiteRecords',
  'approvePharmaSuiteRecords',
  'managePharmaSuiteSettings',
  'managePharmaNews',
  'approvePharmaNews',
  'managePharmaNewsSettings',
  'manageLiteratureProviders',
  'manageLiteratureSettings',
  'reviewLiteratureDuplicates',
];

export const DEFAULT_SUPER_ADMIN_PERMISSIONS: AdminPermissionsMap = {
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
  manageAcademyContent: true,
  manageAcademySettings: true,
  viewAcademyAnalytics: true,
  manageResearchLab: true,
  manageDrugLab: true,
  manageDrugDataSources: true,
  manageComputationalServices: true,
  manageResearchContent: true,
  manageResearchSettings: true,
  managePVReports: true,
  managePVReviewer: true,
  managePVMedicalReview: true,
  managePVSafetyAlerts: true,
  managePVTerminology: true,
  managePVSettings: true,
  viewPVAuditLogs: true,
  exportPVPatientData: true,
  manageIndustrialContent: true,
  manageIndustrialEquipment: true,
  manageIndustrialSettings: true,
  viewIndustrialAnalytics: true,
  approveIndustrialContent: true,
  managePharmaLabContent: true,
  managePharmaLabSettings: true,
  manageSSTMethods: true,
  approveSSTCriteria: true,
  reviewSSTAnalyses: true,
  manageSSTSettings: true,
  manageChromatogramContent: true,
  reviewChromatogramAnalyses: true,
  transferChromatogramToSST: true,
  manageChromatogramSettings: true,
  manageGCMethods: true,
  approveGCCriteria: true,
  reviewGCAnalyses: true,
  manageHPTLCMethods: true,
  approveHPTLCCriteria: true,
  reviewHPTLCAnalyses: true,
  managePhase4Settings: true,
  manageDissolutionMethods: true,
  approveDissolutionCriteria: true,
  reviewDissolutionAnalyses: true,
  manageDissolutionSettings: true,
  managePharmaSuiteContent: true,
  reviewPharmaSuiteRecords: true,
  approvePharmaSuiteRecords: true,
  managePharmaSuiteSettings: true,
  managePharmaNews: true,
  approvePharmaNews: true,
  managePharmaNewsSettings: true,
  manageLiteratureProviders: true,
  manageLiteratureSettings: true,
  reviewLiteratureDuplicates: true,
  manageDiscoveryAI: true,
  manageDiscoveryProviders: true,
  manageDataIntegrity: true,
  reviewDuplicateRecords: true,
};

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissionsMap = {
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
  manageAcademyContent: true,
  manageAcademySettings: false,
  viewAcademyAnalytics: true,
  manageResearchLab: true,
  manageDrugLab: true,
  manageDrugDataSources: false,
  manageComputationalServices: false,
  manageResearchContent: true,
  manageResearchSettings: false,
  managePVReports: true,
  managePVReviewer: true,
  managePVMedicalReview: false,
  managePVSafetyAlerts: false,
  managePVTerminology: false,
  managePVSettings: false,
  viewPVAuditLogs: false,
  exportPVPatientData: false,
  manageIndustrialContent: true,
  manageIndustrialEquipment: true,
  manageIndustrialSettings: false,
  viewIndustrialAnalytics: true,
  approveIndustrialContent: false,
  managePharmaLabContent: true,
  managePharmaLabSettings: false,
  manageSSTMethods: true,
  approveSSTCriteria: false,
  reviewSSTAnalyses: true,
  manageSSTSettings: false,
  manageChromatogramContent: true,
  reviewChromatogramAnalyses: true,
  transferChromatogramToSST: true,
  manageChromatogramSettings: false,
  manageGCMethods: true,
  approveGCCriteria: false,
  reviewGCAnalyses: true,
  manageHPTLCMethods: true,
  approveHPTLCCriteria: false,
  reviewHPTLCAnalyses: true,
  managePhase4Settings: false,
  manageDissolutionMethods: false,
  approveDissolutionCriteria: false,
  reviewDissolutionAnalyses: false,
  manageDissolutionSettings: false,
  managePharmaSuiteContent: true,
  reviewPharmaSuiteRecords: false,
  approvePharmaSuiteRecords: false,
  managePharmaSuiteSettings: false,
  managePharmaNews: true,
  approvePharmaNews: false,
  managePharmaNewsSettings: false,
  manageLiteratureProviders: false,
  manageLiteratureSettings: false,
  reviewLiteratureDuplicates: true,
  manageDiscoveryAI: false,
  manageDiscoveryProviders: false,
  manageDataIntegrity: false,
  reviewDuplicateRecords: true,
};

export interface AdminCustomClaims {
  admin?: boolean;
  superAdmin?: boolean;
}

export interface UserMembershipInfo {
  planId: string;
  planName: string;
  status: 'active' | 'expired' | 'cancelled';
  expiresAt?: TimestampLike | null;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  emailNotifications: boolean;
  defaultCourse?: string;
  offlineSyncEnabled?: boolean;
}

/**
 * 1. users collection
 */
export interface FirestoreUserDoc {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  role: PlatformAccountRole | string;
  accountStatus: AccountStatus;
  membership: UserMembershipInfo;
  preferences: UserPreferences;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
  lastLoginAt: TimestampLike;
  // Optional academic fields preserved for existing RxScholar views
  institution?: string;
  specialization?: string;
  yearOfStudy?: string;
  bio?: string;
  savedItemIds?: string[];
  mcqsCompletedCount?: number;
  mcqsCorrectCount?: number;
  reputationPoints?: number;
  status?: 'active' | 'suspended' | 'banned';
}

/**
 * 2. adminProfiles collection
 */
export interface AdminProfileDoc {
  uid: string;
  displayName: string;
  email: string;
  adminRole: 'admin' | 'super_admin';
  permissions: AdminPermissionsMap;
  status: 'active' | 'disabled';
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
  createdBy: string;
  lastLoginAt: TimestampLike | null;
}

/**
 * 3. educationalContent collection
 */
export interface EducationalContentDoc {
  id?: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  subcategory: string;
  educationLevels: string[];
  contentType: 'note' | 'monograph' | 'study_guide' | 'mcq_set' | 'lab_protocol' | 'article';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  content: string | Record<string, unknown>;
  references: Array<{
    title: string;
    source?: string;
    url?: string;
    doi?: string;
    pmid?: string;
  }>;
  status: 'draft' | 'pending_review' | 'published' | 'archived';
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
  publishedAt: TimestampLike | null;
}

/**
 * 4. researchPapers collection
 */
export type FullTextAvailability = 'available' | 'restricted' | 'unknown';
export type PaperRetrievalStatus = 'retrieved' | 'partial' | 'failed';
export type PaperPublicationStatus = 'draft' | 'pending_review' | 'published' | 'archived' | 'rejected';

export interface ResearchPaperProvenance {
  source: 'pubmed' | string;
  endpoint: string;
  fetchedAt: string;
  queryUsed?: string;
  retmode?: string;
  rawFieldsPreserved: boolean;
}

export interface ResearchPaperDoc {
  id?: string;
  paperId?: string;
  title: string;
  abstract: string;
  authors: string[];
  journal: string;
  doi: string;
  normalizedDoi?: string;
  pmid: string;
  pmcId: string;
  publicationDate: string;
  publicationYear?: number;
  receivedAt?: TimestampLike;
  indexedAt?: TimestampLike;
  source: string;
  sourceURL: string;
  fullTextUrl?: string;
  keywords: string[];
  meshTerms?: string[];
  articleTypes?: string[];
  researchArea: string;
  topicIds?: string[];
  relatedPmids?: string[];
  accessType: 'open_access' | 'subscription' | 'preprint' | 'unknown';
  fullTextAvailability?: FullTextAvailability;
  retrievalStatus?: PaperRetrievalStatus;
  publicationStatus?: PaperPublicationStatus;
  aiSummary: Record<string, unknown> | string | null;
  verificationStatus:
    | 'Verified'
    | 'Partially Verified'
    | 'Unverified'
    | 'Source Unavailable'
    | 'verified'
    | 'unverified'
    | 'rejected';
  provenance?: ResearchPaperProvenance;
  editorialNotes?: string;
  approvedBy?: string | null;
  approvedAt?: TimestampLike | null;
  citationCount?: number;
  viewsCount?: number;
  bookmarksCount?: number;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

/**
 * 5. researchTopics collection
 */
export interface ResearchTopicDoc {
  id?: string;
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
  sortBy?: 'most_recent' | 'publication_date' | 'best_match';
  lastCheckedAt: TimestampLike | null;
  lastUpdatedAt: TimestampLike | null;
  lastSearchAt?: TimestampLike | null;
  lastSuccessfulImportAt?: TimestampLike | null;
  importedCount?: number;
  createdBy: string;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

/**
 * 6. researchUpdates collection
 */
export interface ResearchUpdateDoc {
  id?: string;
  title: string;
  summary: string;
  paperId: string;
  topicId: string;
  source: string;
  sourceURL: string;
  publicationDate: string;
  status: 'pending' | 'approved' | 'rejected' | 'published';
  createdAt: TimestampLike;
  reviewedAt: TimestampLike | null;
  reviewedBy: string | null;
}

/**
 * 7. sourceRegistry collection
 */
export interface SourceRegistryDoc {
  id?: string;
  name: string;
  sourceType: 'pubmed' | 'crossref' | 'openalex' | 'pubchem' | 'fda' | 'who' | 'custom';
  baseURL: string;
  isEnabled: boolean;
  requiresAPIKey: boolean;
  lastSuccessfulCheck: TimestampLike | null;
  lastFailedCheck: TimestampLike | null;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

/**
 * 8. researchJobs collection
 */
export interface ResearchJobDoc {
  id?: string;
  jobId?: string;
  jobType: 'discovery' | 'verification' | 'summary' | 'sync';
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  source: string;
  topicId: string;
  startedAt: TimestampLike;
  completedAt: TimestampLike | null;
  totalItems: number;
  processedItems: number;
  failedItems: number;
  papersDiscovered?: number;
  papersImported?: number;
  papersSkippedDuplicates?: number;
  failedRecords?: number;
  retryCount?: number;
  errorDetails?: Array<{ pmid?: string; reason: string }>;
  lockKey?: string | null;
  queryUsed?: string;
  dateRange?: string;
  errorMessage: string | null;
  createdBy: string;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

export type PubMedDateRangePreset = '7d' | '30d' | '90d' | '1y' | 'custom' | 'all';
export type PubMedSortOption = 'most_recent' | 'publication_date' | 'best_match';

export interface PubMedSearchFilters {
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
  receivedAt?: string | null;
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

export interface PubMedSearchResponse {
  items: PubMedArticleRecord[];
  totalCount: number;
  retstart: number;
  retmax: number;
  queryUsed: string;
  queryTranslation?: string;
  source: 'pubmed';
  executedAt: string;
}

export interface PubMedImportResult {
  jobId: string;
  discovered: number;
  imported: number;
  skippedDuplicates: number;
  failed: number;
  importedPaperIds: string[];
  duplicates: Array<{ pmid: string; reason: 'pmid' | 'doi' | 'title_journal'; existingPaperId: string }>;
  failures: Array<{ pmid?: string; reason: string }>;
}

/**
 * 9. contentReviews collection
 */
export interface ContentReviewDoc {
  id?: string;
  contentId: string;
  contentCollection: string;
  submittedBy: string;
  reviewerId: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  comments: string;
  submittedAt: TimestampLike;
  reviewedAt: TimestampLike | null;
}

/**
 * 10. contentVersions collection
 */
export interface ContentVersionDoc {
  id?: string;
  contentId: string;
  collectionName: string;
  version: number;
  previousContent: Record<string, unknown> | string;
  changedBy: string;
  changeSummary: string;
  createdAt: TimestampLike;
}

/**
 * 11. adminAuditLogs collection
 */
export interface AdminAuditLogDoc {
  id?: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: Record<string, unknown>;
  result: 'SUCCESS' | 'FAILURE' | 'DENIED';
  timestamp: TimestampLike;
}

/**
 * 12. appSettings collection
 */
export interface AppSettingsDoc {
  id?: string;
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  publicContentEnabled: boolean;
  featureFlags: Record<string, boolean>;
  updatedBy: string;
  updatedAt: TimestampLike;
}

/**
 * 13. membershipPlans collection
 */
export interface MembershipPlanDoc {
  id?: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  durationDays: number;
  features: string[];
  isActive: boolean;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

export interface AdminDashboardMetrics {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalEducationalContent: number;
  publishedContent: number;
  draftContent: number;
  pendingReviews: number;
  totalResearchPapers: number;
  pendingResearchUpdates: number;
  activeAdmins: number;
  recentAdminActivities: AdminAuditLogDoc[];
  generatedAt: string;
}

export type IntegrationCategory =
  | 'AI Services'
  | 'Research Databases'
  | 'Pharmaceutical Databases'
  | 'Authentication Services'
  | 'Cloud Services'
  | 'Payment Gateways'
  | 'Email and Notification Services'
  | 'Analytics Services'
  | 'Other External APIs';

export const INTEGRATION_CATEGORIES: IntegrationCategory[] = [
  'AI Services',
  'Research Databases',
  'Pharmaceutical Databases',
  'Authentication Services',
  'Cloud Services',
  'Payment Gateways',
  'Email and Notification Services',
  'Analytics Services',
  'Other External APIs',
];

export type IntegrationConnectionStatus =
  | 'connected'
  | 'disconnected'
  | 'error'
  | 'not_configured'
  | 'disabled';

export type IntegrationTestResultCode =
  | 'connection_successful'
  | 'authentication_failed'
  | 'invalid_api_key'
  | 'missing_configuration'
  | 'service_unavailable'
  | 'rate_limit_exceeded'
  | 'not_supported';

export interface IntegrationPublicConfig {
  projectId?: string;
  applicationId?: string;
  modelName?: string;
  endpoint?: string;
  senderId?: string;
  bucketName?: string;
  email?: string;
  toolName?: string;
  environment?: string;
  other?: Record<string, string>;
}

export interface IntegrationSecretReferences {
  apiKeySecretName?: string;
  secretKeySecretName?: string;
  webhookSecretName?: string;
}

export interface IntegrationMaskedSecrets {
  apiKey?: string | null;
  secretKey?: string | null;
  webhookSecret?: string | null;
}

export interface IntegrationConfigDoc {
  integrationId: string;
  name: string;
  displayName?: string;
  provider: string;
  category: IntegrationCategory;
  description: string;
  isEnabled: boolean;
  isConfigured: boolean;
  isCustom?: boolean;
  publicConfig: IntegrationPublicConfig;
  secretReferences: IntegrationSecretReferences;
  maskedSecrets: IntegrationMaskedSecrets;
  requiredFields: string[];
  secretFields: ('apiKey' | 'secretKey' | 'webhookSecret')[];
  documentationUrl?: string;
  setupInstructions?: string;
  connectionStatus: IntegrationConnectionStatus;
  lastTestedAt: TimestampLike | null;
  lastSuccessfulConnection: TimestampLike | null;
  lastFailedConnection: TimestampLike | null;
  lastErrorCode: IntegrationTestResultCode | null;
  lastTestMessage: string | null;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

export interface IntegrationTestResult {
  integrationId: string;
  success: boolean;
  code: IntegrationTestResultCode;
  message: string;
  latencyMs: number;
  testedAt: string;
}

// ====================================================
// Phase 3: Admin-Controlled AI Research & Content Engine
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

export type AIReviewStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'revision_requested'
  | 'published';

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

export interface AIUsageSummaryMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  fallbackRequests: number;
  dailyRequests: number;
  monthlyRequests: number;
  dailyTokens: number;
  monthlyTokens: number;
  totalTokens: number;
  totalEstimatedCostUsd: number;
  avgLatencyMs: number;
  byModel: Array<{ model: string; requests: number; tokens: number; costUsd: number }>;
  byFeature: Array<{ feature: string; requests: number; tokens: number; costUsd: number }>;
  recentLogs: AIUsageLogDoc[];
}

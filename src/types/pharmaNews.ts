export type PharmaNewsCategory =
  | 'Latest News'
  | 'Drug Approvals'
  | 'Drug Safety'
  | 'Drug Recalls'
  | 'Regulatory Affairs'
  | 'Clinical Trials'
  | 'Drug Discovery'
  | 'Research Updates'
  | 'Biotechnology'
  | 'Nanotechnology'
  | 'Pharmaceutical Industry'
  | 'Hospital & Healthcare'
  | 'Government Notifications'
  | 'Career & Education';

export type PharmaNewsRegion = 'India' | 'United States' | 'Europe' | 'United Kingdom' | 'Global' | 'Asia-Pacific' | 'Canada' | 'Other';

export type SourceClassification =
  | 'Official Regulatory Source'
  | 'Official Government Source'
  | 'Peer-Reviewed Research'
  | 'Official Clinical Trial Registry'
  | 'University or Research Institution'
  | 'Established News Organization'
  | 'Industry Press Release'
  | 'Unverified Source';

export type VerificationStatus =
  | 'Verified from Official Source'
  | 'Published Research'
  | 'Independently Corroborated'
  | 'Awaiting Verification'
  | 'Disputed or Conflicting'
  | 'Retracted or Corrected';

export type PublicationStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Approved'
  | 'Published'
  | 'Rejected'
  | 'Archived';

export type NewsPriority = 'critical' | 'high' | 'normal';

export interface PharmaNewsEntityTags {
  drugs: string[];
  diseases: string[];
  technologies: string[];
  organizations: string[];
}

export interface PharmaNewsAISummary {
  shortSummary: string;
  detailedSummary: string;
  keyFindings: string[];
  keyTakeaways: string[];
  pharmaceuticalRelevance: string;
  studentResearcherImpact: string;
  generatedAt: string;
  model: string;
  source: 'gemini' | 'structured-reference';
  version: number;
  validationStatus: 'matched' | 'needs-review' | 'unvalidated';
  validationNotes?: string;
}

export interface PharmaNewsArticle {
  id: string;
  dedupeKey: string;
  headline: string;
  originalTitle: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  sourceClassification: SourceClassification;
  isOfficialGovernment: boolean;
  isBreaking: boolean;
  priority: NewsPriority;
  category: PharmaNewsCategory;
  secondaryCategories: PharmaNewsCategory[];
  region: PharmaNewsRegion;
  country: string;
  organization: string;
  publishedAt: string | null; // Never fabricate — null if source omitted
  updatedAt: string | null;
  retrievedAt: string;
  originalUrl: string;
  urlAccessible?: boolean;
  author?: string;
  doi?: string;
  pmid?: string;
  trialId?: string;
  entities: PharmaNewsEntityTags;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicationStatus;
  aiSummary?: PharmaNewsAISummary;
  version: number;
  correctionNotice?: string;
  retracted?: boolean;
  createdBy: 'ingestion' | 'admin';
  tags: string[];
}

export interface PharmaSafetyAlertRecord {
  id: string;
  newsId?: string;
  alertKind: 'Product Recall' | 'Batch Recall' | 'Market Withdrawal' | 'Safety Communication' | 'Label Change' | 'Shortage' | 'Quality / Contamination';
  severity: 'critical' | 'high' | 'moderate';
  drugOrProductName: string;
  brandName: string | null;
  genericName: string | null;
  manufacturer: string | null;
  batchOrLotNumbers: string[]; // Empty if not provided by regulator — NEVER invent
  affectedMarket: string;
  natureOfAlert: string;
  reasonForAlert: string;
  regulatorySource: string;
  sourceClassification: SourceClassification;
  publishedAt: string | null;
  recommendedAction: string | null;
  officialNotificationUrl: string;
  recallClass?: string | null;
  status: string;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicationStatus;
  retrievedAt: string;
}

export interface PharmaRegulatoryUpdateRecord {
  id: string;
  newsId?: string;
  regulatoryAuthority: string;
  documentTitle: string;
  documentType: 'Final Regulation' | 'Final Guidance' | 'Draft Guidance' | 'Approval / Label Action' | 'Notice / Circular' | 'Pharmacopoeial Update' | 'Proposed Rule';
  isDraft: boolean;
  publishedAt: string | null;
  effectiveDate: string | null;
  jurisdiction: string;
  shortExplanation: string;
  whoMayBeAffected: string;
  originalDocumentUrl: string;
  supersededReference: string | null;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicationStatus;
  retrievedAt: string;
}

export interface PharmaClinicalTrialRecord {
  id: string;
  newsId?: string;
  trialIdentifier: string; // e.g., NCT...
  title: string;
  sponsor: string | null;
  phase: string;
  condition: string;
  intervention: string;
  recruitmentStatus: string;
  hasResults: boolean;
  evidenceStage: 'Registry Entry / Recruiting' | 'Completed (Awaiting Results)' | 'Preliminary / Posted Results' | 'Peer-Reviewed Publication' | 'Regulatory Approval';
  country: string;
  lastUpdatedAt: string | null;
  officialRegistryUrl: string;
  summary: string;
  publicationStatus: PublicationStatus;
  retrievedAt: string;
}

export interface PharmaNewsSource {
  id: string;
  name: string;
  organization: string;
  region: PharmaNewsRegion;
  country: string;
  sourceClassification: SourceClassification;
  accessMethod: 'api' | 'rss' | 'manual_only';
  adapterKey:
    | 'openfda_recalls'
    | 'openfda_approvals'
    | 'clinicaltrials_v2'
    | 'europepmc'
    | 'openalex'
    | 'crossref'
    | 'rss_generic'
    | 'manual';
  endpointUrl: string;
  defaultCategory: PharmaNewsCategory;
  priority: number; // 1 (highest) - 10
  enabled: boolean;
  liveSupported: boolean;
  requiresCredentials: boolean;
  statusNote: string;
  lastFetchedAt?: string | null;
  lastStatus?: 'ok' | 'error' | 'skipped' | 'never';
  lastError?: string | null;
  lastItemCount?: number;
}

export interface PharmaNewsIngestionJob {
  id: string;
  startedAt: string;
  completedAt: string | null;
  triggeredBy: string;
  sourceIds: string[];
  status: 'running' | 'completed' | 'partial' | 'failed';
  fetchedCount: number;
  createdCount: number;
  duplicateCount: number;
  errorCount: number;
  retryCount: number;
  errors: Array<{ sourceId: string; sourceName: string; message: string }>;
}

export interface PharmaNewsProcessingLog {
  id: string;
  jobId: string;
  timestamp: string;
  sourceId: string;
  step: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface PharmaNewsVersion {
  id: string;
  articleId: string;
  version: number;
  changedAt: string;
  changedBy: string;
  changeReason: string;
  snapshot: {
    headline: string;
    summary: string;
    category: PharmaNewsCategory;
    verificationStatus: VerificationStatus;
    publicationStatus: PublicationStatus;
  };
}

export interface PharmaNewsDuplicate {
  id: string;
  existingArticleId: string;
  existingTitle: string;
  candidateTitle: string;
  candidateUrl: string;
  sourceName: string;
  similarityScore: number;
  detectedAt: string;
  reason: 'exact-url' | 'normalized-title' | 'identifier-match';
  resolved: boolean;
}

export interface PharmaNewsCorrection {
  id: string;
  articleId: string;
  articleHeadline: string;
  correctionType: 'Correction' | 'Retraction' | 'Source Flag' | 'User Report';
  description: string;
  reportedBy: string;
  createdAt: string;
  status: 'open' | 'applied' | 'dismissed';
}

export interface PharmaNewsSubscription {
  userId: string;
  categories: PharmaNewsCategory[];
  regions: PharmaNewsRegion[];
  instantCriticalAlerts: boolean;
  dailyDigest: boolean;
  weeklyDigest: boolean;
  browserNotificationsEnabled: boolean;
  emailNotificationsEnabled: boolean;
  quietHoursStart: string; // "22:00"
  quietHoursEnd: string; // "07:00"
  updatedAt: string;
}

export interface PharmaNewsNotification {
  id: string;
  userId: string; // '*' for broadcast or specific UID
  articleId?: string;
  alertId?: string;
  title: string;
  message: string;
  category: PharmaNewsCategory;
  severity: 'critical' | 'high' | 'normal';
  createdAt: string;
  readBy: string[];
  deliveryChannels: {
    inApp: 'delivered';
    browser: 'granted' | 'not-requested' | 'unsupported';
    email: 'not-configured' | 'queued';
    push: 'not-configured';
  };
}

export interface PharmaNewsDigestJob {
  id: string;
  kind: 'daily' | 'weekly';
  generatedAt: string;
  generatedBy: string;
  itemCount: number;
  headlineSummary: string;
  articleIds: string[];
  deliveryStatus: 'in-app-ready (email provider not configured)';
}

export interface PharmaNewsSettings {
  autoPublishOfficialSources: boolean;
  requireManualApproval: boolean;
  enableDuplicateDetection: boolean;
  duplicateSimilarityThreshold: number; // 0..1
  updateFrequencyMinutes: number;
  schedulerEnabledOnServer: boolean;
  maxRetriesPerSource: number;
  searchKeywords: string[];
  countryFilters: PharmaNewsRegion[];
  aiEnabled: boolean;
  aiSummaryMaxWords: number;
  aiSystemPromptOverride: string;
  updatedAt: string;
}

export interface PharmaNewsAuditLog {
  id: string;
  timestamp: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export interface PharmaNewsAIExplainer {
  level: 'Beginner' | 'Pharmacy Student' | 'Researcher / Professional';
  explanation: string;
  keyTerms: string[];
  limitations: string[];
  source: 'gemini' | 'structured-reference';
  model?: string;
  sourceUrl: string;
}

export interface PharmaNewsComparisonResult {
  commonFindings: string[];
  contradictoryClaims: string[];
  differencesInResults: string[];
  unconfirmedInfo: string[];
  sourceReferences: Array<{ title: string; sourceName: string; url: string }>;
  source: 'gemini' | 'structured-reference';
  model?: string;
}

export interface PharmaNewsResearchImpactResult {
  summary: string;
  disciplines: Array<{ discipline: string; implication: string; certainty: 'Established in Source' | 'Potential Implication' }>;
  limitations: string[];
  source: 'gemini' | 'structured-reference';
  model?: string;
  sourceUrl: string;
}

export interface PharmaNewsDashboardPayload {
  articles: PharmaNewsArticle[];
  safetyAlerts: PharmaSafetyAlertRecord[];
  regulatoryUpdates: PharmaRegulatoryUpdateRecord[];
  clinicalTrials: PharmaClinicalTrialRecord[];
  sources: PharmaNewsSource[];
  bookmarkedIds: string[];
  subscription: PharmaNewsSubscription;
  notifications: PharmaNewsNotification[];
  settings: PharmaNewsSettings;
  lastIngestionJob: PharmaNewsIngestionJob | null;
  stats: {
    totalPublished: number;
    pendingReview: number;
    criticalAlerts: number;
    indiaCount: number;
    globalCount: number;
    trialCount: number;
    regulatoryCount: number;
    officialSourceCount: number;
  };
}

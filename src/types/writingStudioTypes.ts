// Types for RxScholar AI-Powered Academic & Pharmaceutical Writing Studio

export type DocCategory =
  | 'academic'
  | 'research'
  | 'presentation'
  | 'clinical'
  | 'pharma'
  | 'general'
  | 'custom';

export type AcademicDocType =
  | 'study-notes'
  | 'detailed-notes'
  | 'short-notes'
  | 'qa'
  | 'assignments'
  | 'study-guide'
  | 'revision-notes'
  | 'flashcards'
  | 'phd-thesis'
  | 'mpharm-thesis'
  | 'masters-dissertation'
  | 'bpharm-project-report'
  | 'pharmd-project-report'
  | 'thesis-chapter'
  | 'literature-review-chapter'
  | 'synopsis-academic'
  | 'seminar-report'
  | 'assignment-academic'
  | 'term-paper'
  | 'academic-essay'
  | 'critical-appraisal'
  | 'journal-club-summary'
  | 'lab-report'
  | 'practical-record-summary'
  | 'study-notes-writing'
  | 'academic-handbook-chapter'
  | 'book-chapter';

export type ResearchDocType =
  | 'research-paper'
  | 'original-research-article'
  | 'review-article'
  | 'systematic-review'
  | 'scoping-review'
  | 'meta-analysis-draft'
  | 'narrative-literature-review'
  | 'literature-review'
  | 'mini-review'
  | 'short-communication'
  | 'brief-report'
  | 'research-synopsis'
  | 'research-proposal'
  | 'grant-proposal'
  | 'clinical-trial-protocol'
  | 'research-protocol'
  | 'study-protocol'
  | 'research-methodology-draft'
  | 'abstract-writing'
  | 'structured-abstract'
  | 'graphical-abstract-text'
  | 'conference-abstract'
  | 'conference-poster-content'
  | 'poster-presentation-script'
  | 'preprint-manuscript'
  | 'journal-cover-letter'
  | 'reviewer-response-letter'
  | 'rebuttal-letter'
  | 'research-gap-analysis-report'
  | 'data-interpretation-summary'
  | 'research-report'
  | 'case-study'
  | 'dissertation-chapter'
  | 'thesis-content'
  | 'journal-article';

export type ClinicalDocType =
  | 'case-report'
  | 'case-series'
  | 'clinical-case-study'
  | 'adr-case-summary'
  | 'medication-therapy-review'
  | 'clinical-intervention-note'
  | 'drug-utilization-review'
  | 'patient-counseling-sheet'
  | 'patient-education-leaflet'
  | 'drug-information-monograph'
  | 'formulary-review'
  | 'comparative-drug-evaluation'
  | 'clinical-audit-report';

export type PharmaIndustryDocType =
  | 'sop-draft'
  | 'validation-protocol-draft'
  | 'validation-report-draft'
  | 'deviation-investigation-summary'
  | 'capa-report-draft'
  | 'cmc-technical-summary'
  | 'formulation-development-report'
  | 'analytical-method-development-report'
  | 'stability-study-summary'
  | 'bioequivalence-study-summary'
  | 'pharmacovigilance-report-draft'
  | 'psur-pbrer-draft'
  | 'regulatory-dossier-summary'
  | 'ctd-section-draft'
  | 'medical-affairs-brief'
  | 'scientific-whitepaper'
  | 'product-monograph'
  | 'medical-communication-article'
  | 'technical-dossier'
  | 'qa-qc-documentation-draft';

export type GeneralDocType =
  | 'formal-letter'
  | 'email-draft'
  | 'sop-personal-statement'
  | 'recommendation-letter-draft'
  | 'cv-resume-academic'
  | 'cover-letter-job'
  | 'meeting-minutes'
  | 'executive-summary'
  | 'technical-report'
  | 'blog-article-science'
  | 'educational-article'
  | 'training-manual'
  | 'policy-brief'
  | 'custom-report';

export type PresentationDocType =
  | 'powerpoint'
  | 'research-presentation'
  | 'seminar-presentation'
  | 'conference-presentation'
  | 'poster-content';

export type StudioDocType =
  | AcademicDocType
  | ResearchDocType
  | ClinicalDocType
  | PharmaIndustryDocType
  | GeneralDocType
  | PresentationDocType
  | 'custom-document-type'
  | string;

export type EnglishLanguageLevel = 'simple' | 'standard' | 'advanced' | 'expert';

export type ExplanationStyle =
  | 'simple'
  | 'detailed'
  | 'step-by-step'
  | 'exam-oriented'
  | 'research-oriented'
  | 'professional'
  | 'technical';

export type VisualContentType =
  | 'text-only'
  | 'images'
  | 'diagrams'
  | 'figures'
  | 'charts'
  | 'tables'
  | 'infographics'
  | 'molecules'
  | 'scientific-visuals';

export type LengthOption = 'short' | 'medium' | 'detailed' | 'very-detailed';

export type PresentationAudience =
  | 'undergraduate-students'
  | 'postgraduate-researchers'
  | 'faculty-evaluators'
  | 'conference-delegates'
  | 'industry-professionals'
  | 'clinical-practitioners'
  | 'general-scientific';

export type PresentationType =
  | 'academic'
  | 'research'
  | 'seminar'
  | 'conference'
  | 'educational'
  | 'professional';

export type SourceOriginType =
  | 'verified-source'
  | 'user-provided'
  | 'ai-draft'
  | 'ai-suggestion'
  | 'hypothesis'
  | 'unverified-claim';

export type CitationStyleKey =
  | 'Vancouver'
  | 'APA7'
  | 'Harvard'
  | 'MLA'
  | 'Chicago'
  | 'IEEE'
  | 'AMA'
  | 'Nature'
  | 'ACS'
  | 'NLM'
  | 'Custom';

export type NaturalWritingMode =
  | 'natural-human-flow'
  | 'academic-formal'
  | 'concise-crisp'
  | 'simple-readable'
  | 'clinical-medical'
  | 'research-publication'
  | 'reduce-repetition';

export interface VisualItemData {
  id: string;
  type: 'diagram' | 'chart' | 'table' | 'flowchart' | 'molecule' | 'infographic' | 'image';
  title: string;
  caption?: string;
  figureNumber?: string;
  origin: 'database-derived' | 'ai-generated-illustration' | 'original-data-visualization' | 'user-uploaded';
  isIllustrativeOnly?: boolean;
  data?: unknown;
  smiles?: string;
  imageUrl?: string;
  mermaidSyntax?: string;
  tableHeaders?: string[];
  tableRows?: string[][];
  chartType?: 'bar' | 'line' | 'pie' | 'scatter' | 'histogram' | 'box' | 'dose-response' | 'radar';
  chartLabels?: string[];
  chartValues?: number[];
  chartSeries?: Array<{ name: string; data: Array<{ x: string | number; y: number; error?: number }> }>;
}

export interface DocumentSubsection {
  id: string;
  title: string;
  content: string;
  htmlContent?: string;
  order: number;
  wordCount: number;
}

export interface DocumentSection {
  id: string;
  key?: string;
  title: string;
  subtitle?: string;
  content: string; // Markdown/Text format
  htmlContent?: string; // Rich HTML representation synced with TipTap
  order: number;
  originType: SourceOriginType;
  status?: 'not-started' | 'draft' | 'in-review' | 'complete';
  targetWords?: number;
  enabled?: boolean;
  subsections?: DocumentSubsection[];
  supervisorNote?: string;
  visuals?: VisualItemData[];
  citations?: Array<{
    id: string;
    citationText: string;
    doi?: string;
    pmid?: string;
    verified: boolean;
  }>;
  wordCount: number;
  isCustomUserSection?: boolean;
}

export interface SlideItem {
  id: string;
  slideNumber: number;
  title: string;
  subtitle?: string;
  bullets: string[];
  keyTakeaway?: string;
  layoutType: 'title-hero' | 'two-column' | 'bullet-visual' | 'data-chart' | 'table-comparison' | 'conclusion-summary';
  visualType?: 'none' | 'diagram' | 'chart' | 'table' | 'molecule' | 'infographic';
  visualData?: VisualItemData;
  presenterNotes: string;
}

export interface OriginAnalysisResult {
  estimatedAiProbability: number;
  estimatedHumanProbability: number;
  confidenceLevel: 'Low' | 'Medium' | 'High';
  repetitiveLanguageScore: number;
  uniformityScore: number;
  phrasingPredictability: number;
  sentenceVariationScore: number;
  metricsBreakdown: Array<{
    metricName: string;
    score: number;
    description: string;
    evaluation: 'Optimal' | 'Noticeable Uniformity' | 'Elevated Repetition' | 'Human-Like Burstiness';
  }>;
  detectedPatterns: string[];
  disclaimerNotice: string;
  analyzedAt: string;
}

export interface IntegrityCheckResult {
  citationConsistencyScore: number;
  verifiedCitationsCount: number;
  unverifiedCitationsCount: number;
  missingReferencesWarnings: string[];
  unsupportedClaimsWarnings: string[];
  duplicateContentRisk: 'Low' | 'Moderate' | 'Elevated';
  duplicateDetails?: string;
  sectionCompleteness: Array<{
    section: string;
    status: 'complete' | 'needs-attention' | 'missing-citation' | 'unsupported-data';
    comment: string;
  }>;
  sourceBreakdown: {
    verifiedSourcesPercentage: number;
    userProvidedPercentage: number;
    aiDraftPercentage: number;
  };
  overallIntegrityScore: number;
  timestamp: string;
}

export interface DocumentPricingBreakdown {
  docType: StudioDocType;
  pagesCount: number;
  wordsCount: number;
  slidesCount: number;
  basePrice: number;
  visualCharges: number;
  visualDetails: Array<{ item: string; charge: number }>;
  aiFeatureCharges: number;
  aiFeatureDetails: Array<{ feature: string; charge: number }>;
  couponDiscount: number;
  appliedCouponCode?: string;
  subtotal: number;
  taxAmount: number;
  finalPriceINR: number;
  equivalentUSD: number;
  currency: 'INR' | 'USD';
  isCoveredByMembership: boolean;
  membershipPlanUsed?: string;
}

export interface WritingReference {
  id: string;
  documentId?: string;
  ownerId: string;
  citationKey: string;
  type:
    | 'journal-article'
    | 'book'
    | 'book-chapter'
    | 'conference'
    | 'guideline'
    | 'website'
    | 'patent'
    | 'thesis'
    | 'other';
  title: string;
  authors: string[];
  journal?: string;
  year?: number | string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  url?: string;
  publisher?: string;
  abstract?: string;
  tags: string[];
  collectionName?: string;
  verificationStatus:
    | 'verified-pubmed'
    | 'verified-crossref'
    | 'verified-openalex'
    | 'verified-europepmc'
    | 'user-entered'
    | 'incomplete';
  missingFields: string[];
  attachedSectionIds: string[];
  sourceOrigin: 'pubmed' | 'crossref' | 'openalex' | 'europepmc' | 'ris' | 'bibtex' | 'manual' | 'research-library';
  createdAt: string;
  updatedAt: string;
}

export interface WritingVersionSnapshot {
  id: string;
  documentId: string;
  ownerId: string;
  revisionNumber: number;
  label: string;
  snapshotType: 'auto' | 'manual' | 'ai-restore' | 'pre-replace';
  title: string;
  sections: DocumentSection[];
  contentHtml: string;
  referencesCount: number;
  wordCount: number;
  createdBy: string;
  createdAt: string;
  changeSummary: string;
}

export interface WritingComment {
  id: string;
  documentId: string;
  sectionId?: string;
  sectionTitle?: string;
  authorId: string;
  authorName: string;
  authorEmail?: string;
  authorRole?: string;
  body: string;
  quotedText?: string;
  status: 'open' | 'resolved';
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentQualityDiagnostic {
  id: string;
  checkType:
    | 'structural-completeness'
    | 'missing-section'
    | 'weak-transition'
    | 'repetition'
    | 'sentence-flow'
    | 'grammar-punctuation'
    | 'tone-consistency'
    | 'citation-mismatch'
    | 'unsupported-claim'
    | 'missing-citation'
    | 'table-figure-callout'
    | 'abstract-alignment'
    | 'objective-alignment'
    | 'unclear-methodology'
    | 'incomplete-reference';
  severity: 'high' | 'medium' | 'low' | 'info';
  sectionId?: string;
  sectionTitle: string;
  title: string;
  explanation: string;
  suggestedFix?: string;
  dismissed?: boolean;
  applied?: boolean;
}

export interface DocumentQualityReviewResult {
  checkedAt: string;
  wordCount: number;
  sectionCount: number;
  overallReadiness: 'Early Draft' | 'Developing Draft' | 'Structured Manuscript' | 'Needs Source Verification';
  summary: string;
  diagnostics: DocumentQualityDiagnostic[];
  integrityNotice: string;
}

export interface CaseReportWorkspaceData {
  patientAgeGroup?: string;
  patientSex?: string;
  presentingComplaint?: string;
  medicalHistory?: string;
  currentMedications?: string;
  suspectedDrugOrIntervention?: string;
  naranjoScoreNote?: string;
  deidentificationConfirmed: boolean;
  consentObtained: boolean;
  timelineEvents: Array<{ id: string; dayOrTime: string; clinicalEvent: string; intervention: string; outcome: string }>;
  missingInfoChecklist: Array<{ id: string; item: string; completed: boolean }>;
}

export interface SystematicReviewWorkspaceData {
  framework: 'PICO' | 'PECO';
  population: string;
  interventionOrExposure: string;
  comparator: string;
  outcome: string;
  studyDesignsIncluded: string;
  inclusionCriteria: string[];
  exclusionCriteria: string[];
  searchStrategies: Array<{ id: string; database: string; query: string; dateRun: string; notes?: string }>;
  screeningLog: {
    recordsIdentifiedFromDatabases: number | null;
    recordsRemovedBeforeScreening: number | null;
    recordsScreened: number | null;
    recordsExcluded: number | null;
    reportsSoughtForRetrieval: number | null;
    reportsNotRetrieved: number | null;
    reportsAssessedForEligibility: number | null;
    reportsExcludedWithReasons: Array<{ reason: string; count: number }>;
    studiesIncludedInReview: number | null;
    userVerifiedCounts: boolean;
  };
  dataExtractionRows: Array<{
    id: string;
    studyLabel: string;
    design: string;
    sampleSize: string;
    intervention: string;
    comparator: string;
    keyFindings: string;
    riskOfBias: string;
  }>;
  prismaChecklistCompletedIds: string[];
}

export interface DocumentMetadata {
  authors?: string[];
  affiliation?: string;
  department?: string;
  degreeProgram?: string;
  supervisorName?: string;
  targetJournalOrUniversity?: string;
  templateId?: string;
  headerText?: string;
  footerText?: string;
  showPageNumbers?: boolean;
  showToc?: boolean;
  fontFamily?: string;
  fontSize?: string;
  lineSpacing?: string;
  proposedVsCompletedMarked?: boolean;
  caseReport?: CaseReportWorkspaceData;
  systematicReview?: SystematicReviewWorkspaceData;
  customFields?: Record<string, string>;
}

export interface RxDocument {
  id: string;
  userId: string;
  ownerId?: string;
  userEmail?: string;
  title: string;
  subtitle?: string;
  docCategory: DocCategory;
  docType: StudioDocType;
  topic: string;
  subject?: string;
  keywords: string[];
  researchArea?: string;
  learningObjective?: string;
  audience?: PresentationAudience;
  languageLevel: EnglishLanguageLevel;
  explanationStyle: ExplanationStyle;
  citationStyle?: CitationStyleKey;
  customCitationFormat?: string;
  visualOptions: VisualContentType[];
  lengthOption: LengthOption;
  targetWords: number;
  targetPages: number;
  targetSlides: number;
  sections: DocumentSection[];
  slides?: SlideItem[];
  rawMarkdownContent: string;
  contentHtml?: string;
  references?: WritingReference[];
  attachedPaperIds?: string[];
  footnotes?: Array<{ id: string; marker: string; text: string }>;
  metadata?: DocumentMetadata;
  visuals: VisualItemData[];
  pricingBreakdown: DocumentPricingBreakdown;
  paymentStatus: 'free-tier' | 'paid-verified' | 'membership-unlocked';
  transactionRef?: string;
  originAnalysis?: OriginAnalysisResult;
  integrityReport?: IntegrityCheckResult;
  qualityReview?: DocumentQualityReviewResult;
  status: 'draft' | 'generating' | 'in-review' | 'completed' | 'archived';
  isStarred?: boolean;
  isArchived?: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  revisionNumber?: number;
  lastSavedAt?: string;
  collaboratorIds?: string[];
  editorIds?: string[];
  collaborators?: Array<{ uid?: string; email: string; role: 'view' | 'comment' | 'edit'; addedAt: string }>;
  shareSettings?: {
    isEnabled: boolean;
    permission: 'private' | 'view' | 'comment' | 'edit';
    shareToken?: string;
    updatedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
  sourceProjectId?: string;
  sourcePaperId?: string;
  sourceCompoundId?: string;
  sourceMedicineId?: string;
}

export type WritingCategoryTaxonomy = 'research' | 'academic' | 'clinical' | 'pharma' | 'general' | 'presentation' | 'custom';

export interface DocumentTypeDynamicField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select';
  placeholder?: string;
  required?: boolean;
  options?: string[];
}

export interface WritingDocumentTypeDefinition {
  id: StudioDocType;
  label: string;
  category: WritingCategoryTaxonomy;
  legacyCategory: DocCategory;
  icon: string;
  description: string;
  defaultPages: number;
  defaultWords: number;
  defaultSlides: number;
  recommendedCitationStyle: CitationStyleKey;
  defaultSections: Array<{
    key: string;
    title: string;
    description: string;
    required: boolean;
    targetWords?: number;
  }>;
  dynamicFields: DocumentTypeDynamicField[];
  requiresDeidentificationBanner?: boolean;
  requiresDraftRegulatoryBanner?: boolean;
  isCustom?: boolean;
  isEnabled: boolean;
  sortOrder: number;
}

export interface WritingTemplateDefinition {
  id: string;
  name: string;
  description: string;
  category: WritingCategoryTaxonomy;
  documentType: StudioDocType;
  formatKind: 'university-thesis' | 'journal-manuscript' | 'clinical-case' | 'regulatory-sop' | 'academic-notes' | 'general';
  institutionOrJournal: string;
  citationStyle: CitationStyleKey;
  pageLayout: {
    fontFamily: string;
    fontSize: string;
    lineSpacing: string;
    margins: string;
    showToc: boolean;
    showPageNumbers: boolean;
  };
  sections: Array<{
    key: string;
    title: string;
    subtitle?: string;
    starterContent: string;
    targetWords: number;
  }>;
  isActive: boolean;
  isDefault?: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface WritingPromptConfig {
  id: string;
  toolKey: string;
  documentType?: string;
  name: string;
  description: string;
  systemInstruction: string;
  userPromptTemplate: string;
  variables: string[];
  outputFormat: 'structured_json' | 'markdown' | 'html';
  isActive: boolean;
  currentVersion: number;
  updatedBy: string;
  updatedAt: string;
}

export interface WritingSettingsDoc {
  id: 'global';
  studioEnabled: boolean;
  defaultModel: string;
  fallbackModel: string;
  naturalWritingModesEnabled: NaturalWritingMode[];
  enabledTools: {
    autoWrite: boolean;
    naturalWriting: boolean;
    paraphrase: boolean;
    grammarProofread: boolean;
    expandShorten: boolean;
    researchAssistantQa: boolean;
    qualityReview: boolean;
    visualsAndCharts: boolean;
    referenceManager: boolean;
    documentImport: boolean;
    documentExport: boolean;
  };
  allowedCitationStyles: CitationStyleKey[];
  tierLimits: {
    free: { dailyAiRequests: number; maxDocuments: number; maxExportFormats: string[]; allowDocxExport: boolean; allowPdfExport: boolean };
    premium: { dailyAiRequests: number; maxDocuments: number; maxExportFormats: string[]; allowDocxExport: boolean; allowPdfExport: boolean };
    professional: { dailyAiRequests: number; maxDocuments: number; maxExportFormats: string[]; allowDocxExport: boolean; allowPdfExport: boolean };
  };
  requireMedicalDisclaimer: boolean;
  requireRegulatoryDraftBanner: boolean;
  updatedBy: string;
  updatedAt: string;
}

export type ImprovementGoal =
  | 'clarity'
  | 'natural-flow'
  | 'reduce-repetition'
  | 'academic-tone'
  | 'simplify'
  | 'audience-adapted'
  | 'personal-voice'
  | 'concise'
  | NaturalWritingMode;

export interface WritingImprovementOption {
  goal: ImprovementGoal;
  targetAudience?: string;
  targetLanguageLevel?: EnglishLanguageLevel;
  customInstructions?: string;
}

export interface CouponCode {
  code: string;
  discountPercent: number;
  maxDiscountINR: number;
  expiresAt?: string;
  isActive: boolean;
  usageLimit?: number;
  timesUsed?: number;
  description?: string;
}

export interface WritingImprovementResult {
  goal: string;
  originalText: string;
  improvedText: string;
  changesSummary: string[];
  readabilityBefore: { readingEase: number; gradeLevel: string };
  readabilityAfter: { readingEase: number; gradeLevel: string };
  repetitiveWordsRemoved: string[];
  keyImprovements: string[];
  disclaimer: string;
}

export interface StudioPricingConfig {
  basePricePerPage: number;
  basePricePerWord: number;
  basePricePerSlide: number;
  visualPricing: {
    images: number;
    diagrams: number;
    figures: number;
    charts: number;
    tables: number;
    infographics: number;
    molecules: number;
    scientificVisuals: number;
  };
  aiFeaturePricing: {
    basicGeneration: number;
    detailedGeneration: number;
    researchAssistance: number;
    dataAnalysis: number;
    integrityAudit: number;
    originAnalysis: number;
  };
  taxPercent: number;
  currencySymbol: string;
  currencyCode: 'INR' | 'USD';
  exchangeRateToUSD: number;
  promotionBanner?: {
    enabled: boolean;
    title: string;
    description: string;
    discountPercent: number;
    bannerBg: string;
  };
  coupons: Array<{
    code: string;
    discountPercent: number;
    maxDiscountINR: number;
    expiresAt: string;
    isActive: boolean;
    usageLimit?: number;
    timesUsed: number;
  }>;
}

export interface MembershipPlan {
  id: 'free' | 'premium' | 'professional';
  name: string;
  badge: string;
  tagline: string;
  monthlyPriceINR: number;
  annualPriceINR: number;
  monthlyPriceUSD: number;
  annualPriceUSD: number;
  documentsPerMonth: number;
  maxPagesPerDoc: number;
  maxSlidesPerPresentation: number;
  features: string[];
  visualGenerationsPerMonth: number;
  researchToolsIncluded: boolean;
  priorityAiQueue: boolean;
  unlimitedWritingImprovements: boolean;
  isPopular?: boolean;
}

export interface PaymentTransaction {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  documentId?: string;
  documentTitle?: string;
  planId?: string;
  planName?: string;
  amountINR: number;
  currency: 'INR' | 'USD';
  type: 'one-time-document' | 'membership-subscription' | 'rxcredits-wallet' | 'add-on-visual';
  paymentMethod: 'upi' | 'card' | 'netbanking' | 'rxcredits-wallet';
  status: 'verified-success' | 'pending-verification' | 'failed' | 'refunded';
  transactionRef: string;
  upiVpa?: string;
  bankName?: string;
  receiptNumber: string;
  createdAt: string;
  verifiedAt?: string;
  refundReason?: string;
  refundedAt?: string;
}

export interface UserStudioWallet {
  creditsBalance: number;
  activePlan: 'free' | 'premium' | 'professional';
  planExpiresAt?: string;
  documentsGeneratedThisMonth: number;
  maxMonthlyQuota: number;
  lastQuotaResetAt: string;
}

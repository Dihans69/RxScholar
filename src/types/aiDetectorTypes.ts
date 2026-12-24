export type WritingAnalysisEstimateCategory =
  | 'linguistic-pattern-summary'
  | 'likely-human'
  | 'possibly-ai-assisted'
  | 'strong-ai-characteristics'
  | 'mixed-collaborative'
  | 'insufficient-length';

export type ConfidenceLevel = 'high' | 'moderate' | 'low' | 'insufficient';

export type DocumentAnalysisMode =
  | 'research-paper'
  | 'review-article'
  | 'case-report'
  | 'thesis'
  | 'synopsis'
  | 'assignment'
  | 'study-notes'
  | 'journal-article'
  | 'general';

export type DetectorInputSource = 'paste' | 'upload' | 'writing-studio';

export type ExtractionStatus = 'complete' | 'partial' | 'failed';

export type HighlightCategory =
  | 'repetitive-language'
  | 'uniform-sentence-pattern'
  | 'generic-transition'
  | 'structural-repetition'
  | 'distinctive-empirical-detail';

export type WritingImprovementGoal =
  | 'fix-grammar'
  | 'improve-clarity'
  | 'reduce-repetition'
  | 'vary-sentence-flow'
  | 'improve-academic-readability'
  | 'strengthen-paragraph-transitions'
  | 'simplify-language'
  | 'polish-scientific-terminology'
  | 'make-concise'
  | 'ensure-cross-section-consistency'
  // Legacy aliases retained for backwards compatibility
  | 'clarity'
  | 'variation'
  | 'readability'
  | 'academic-flow'
  | 'grammar-tone';

export interface HighlightedSpan {
  id: string;
  start: number;
  end: number;
  text: string;
  sentenceIndex: number;
  sectionId?: string;
  category: HighlightCategory;
  reason: string;
  suggestion?: string;
}

export interface RepeatedSegmentLocation {
  text: string;
  count: number;
  sectionTitles: string[];
  locations: Array<{ sectionIndex: number; charOffset: number; snippet: string }>;
  kind: 'exact-sentence' | 'near-duplicate-sentence' | 'repeated-paragraph' | 'repeated-phrase' | 'generic-transition';
}

export interface PunctuationDistribution {
  periods: number;
  commas: number;
  semicolons: number;
  colons: number;
  questions: number;
  exclamations: number;
  emDashes: number;
  parentheses: number;
}

export interface ComputedLinguisticMetrics {
  sentenceCount: number;
  paragraphCount: number;
  avgSentenceLength: number;
  sentenceLengthStdDev: number;
  sentenceLengthCV: number; // Coefficient of variation
  minSentenceLength: number;
  maxSentenceLength: number;
  paragraphLengthStats: {
    minWords: number;
    maxWords: number;
    meanWords: number;
    stdDevWords: number;
  };
  uniqueWordCount: number;
  lexicalDiversityTTR: number;
  nGramRepetition: {
    bigramRepeatRatio: number;
    trigramRepeatRatio: number;
    topRepeatedNGrams: Array<{ phrase: string; count: number }>;
  };
  punctuationDistribution: PunctuationDistribution;
  repeatedSentences: RepeatedSegmentLocation[];
  repeatedParagraphs: RepeatedSegmentLocation[];
  repeatedPhrases: RepeatedSegmentLocation[];
  genericTransitionsFound: Array<{ phrase: string; count: number }>;
  formulaicOpenersFound: Array<{ phrase: string; count: number }>;
}

export interface SectionSimilarityPair {
  sectionAId: string;
  sectionATitle: string;
  sectionBId: string;
  sectionBTitle: string;
  lexicalOverlapScore: number; // 0-100 Jaccard/cosine overlap
  sharedKeyPhrases: string[];
  note: string;
}

export interface CrossSectionConsistencyReport {
  consistencyLevel: 'consistent' | 'moderately-varied' | 'mixed-style-shifts';
  consistencyScore: number; // 0-100 measured consistency index
  formalitySpread: number;
  sentenceLengthSpread: number;
  vocabDiversitySpread: number;
  sectionProfiles: Array<{
    sectionId: string;
    sectionName: string;
    avgSentenceLength: number;
    lexicalDiversityTTR: number;
    formalityIndex: number;
    transitionRatePer100Words: number;
  }>;
  stylisticShiftObservations: string[];
  sectionSimilarities: SectionSimilarityPair[];
}

export interface CalibratedExternalProviderResult {
  providerId: string;
  providerName: string;
  modelVersion: string;
  supportedLanguage: string;
  scoreLabel: string;
  scoreValue?: number;
  confidenceBand?: string;
  calibrationNote: string;
  limitations: string[];
  checkedAt: string;
}

export interface AIWritingCharacteristicsRange {
  minPercent?: number;
  maxPercent?: number;
  hasCalibratedScore: boolean;
  label: string; // e.g., "Linguistic Pattern Analysis – Not a Verified AI Authorship Probability"
  explanation: string;
}

export interface SectionMetricBreakdown {
  sentenceUniformity: number; // 0-100
  lexicalRepetition: number; // 0-100
  transitionPredictability: number; // 0-100
  naturalVariance: number; // 0-100
  citationDensity: 'none' | 'low' | 'moderate' | 'heavy';
  avgSentenceLength?: number;
  sentenceStdDev?: number;
  lexicalDiversityTTR?: number;
}

export interface SectionAnalysis {
  id: string;
  sectionName: string;
  wordCount: number;
  startOffset?: number;
  endOffset?: number;
  characteristicLevel: 'low' | 'moderate' | 'high' | 'mixed';
  confidence: ConfidenceLevel;
  estimatedRange: string; // Descriptive label ("Low Uniformity Indicators" etc., not unverified AI %)
  summaryObservations: string[];
  detailedExplanation: string;
  metrics: SectionMetricBreakdown;
  sampleExcerpt?: string;
}

export interface WritingPatternReport {
  uniformityMetric: {
    score: number; // 0-100 computed syntactic uniformity index
    level: 'natural-variation' | 'moderate-uniformity' | 'high-uniformity';
    description: string;
  };
  sentenceLengthVariance: {
    score: number; // 0-100
    meanLength: number;
    stdDeviation: number;
    description: string;
  };
  vocabularyRepetition: {
    score: number; // 0-100
    lexicalDiversityTTR: number; // Type-Token Ratio
    description: string;
    repetitivePhrasesFound: string[];
  };
  transitionPredictability: {
    score: number; // 0-100
    commonTransitionsFound: string[];
    description: string;
  };
  stylisticConsistency: {
    score: number; // 0-100
    description: string;
  };
  naturalPersonalTraits: {
    trait: string;
    evidence: string;
  }[];
  citationHeavyAdjustment: {
    detectedCitationDensity: 'none' | 'low' | 'moderate' | 'heavy';
    citationCount: number;
    falsePositiveRiskMitigated: boolean;
    notes: string;
  };
  technicalSectionAdjustment: {
    technicalDensityScore: number;
    technicalTermsDetected: string[];
    domainContext: string;
    notes: string;
  };
}

export interface HumanVsAiTraitComparison {
  traitName: string;
  category: 'sentence-structure' | 'vocabulary' | 'tone-style' | 'transitions' | 'error-variation';
  humanDescription: string;
  aiDescription: string;
  observedInDocument: 'strongly-human' | 'balanced' | 'strongly-ai' | 'not-applicable';
  relevanceScore: number;
}

export interface HumanVsAiComparison {
  humanCharacteristics: {
    trait: string;
    description: string;
    observedEvidence: string;
  }[];
  aiCharacteristics: {
    trait: string;
    description: string;
    observedEvidence: string;
  }[];
  comparisonTraits: HumanVsAiTraitComparison[];
}

export interface MixedWritingDetail {
  isMixed: boolean;
  mixedProbability: 'high' | 'moderate' | 'low';
  detectedComposition: string;
  humanAuthoredSegmentsEstimate: string;
  aiAssistedSegmentsEstimate: string;
  disclaimer: string;
}

export interface QualityImprovementSuggestion {
  id: string;
  category:
    | 'clarity'
    | 'repetition'
    | 'variation'
    | 'readability'
    | 'academic-flow'
    | 'grammar-tone'
    | 'simplification'
    | 'conciseness'
    | 'consistency'
    | 'terminology';
  title: string;
  originalSnippet: string;
  improvedSuggestion: string;
  rationale: string;
  ethicalNotice: string;
}

export interface ExtractedDocumentChunk {
  id: string;
  label: string;
  pageNumber?: number;
  wordCount: number;
  text: string;
}

export interface DocumentExtractionResult {
  documentName: string;
  fileType: string;
  fileSizeBytes: number;
  pageCount: number;
  wordCount: number;
  charCount: number;
  extractionStatus: ExtractionStatus;
  extractionMethod: 'pdfjs-text' | 'mammoth-docx' | 'plain-text' | 'markdown';
  isOcrExtracted: boolean;
  fullText: string;
  chunks: ExtractedDocumentChunk[];
  warnings: string[];
  errorMessage?: string;
}

export interface DocumentAnalysisReport {
  id: string;
  userId: string;
  documentId?: string;
  inputSource: DetectorInputSource;
  documentName: string;
  fileType: string;
  fileSizeBytes: number;
  pageCount: number;
  wordCount: number;
  charCount: number;
  isOcrExtracted: boolean;
  extractionStatus: ExtractionStatus;
  coverageNote?: string;
  ocrNotice?: string;
  analysisMode: DocumentAnalysisMode;
  selectedSectionsOnly?: boolean;
  analyzedSectionLabels?: string[];
  /** Raw text is kept only transiently in-session; omitted in persisted minimal history */
  extractedText: string;
  rawTextRetained: boolean;
  retentionPolicyDays: number;
  retentionNotice: string;
  unreadableSectionsNotice?: string;
  shortTextLimitationApplied: boolean;

  // Analysis Outputs
  analysisMethod: 'statistical-linguistic-only' | 'statistical-plus-ai-observations' | 'statistical-plus-calibrated-provider';
  providerUsed: string;
  modelVersion?: string;
  hasCalibratedExternalProvider: boolean;
  externalProviderResult?: CalibratedExternalProviderResult | null;
  estimateCategory: WritingAnalysisEstimateCategory;
  estimateCategoryLabel: string;
  estimatedRange: AIWritingCharacteristicsRange;
  confidenceLevel: ConfidenceLevel;
  overallSummary: string;
  importantNotice: string;
  mandatoryDisclaimer: string;

  // Computed Statistical & Linguistic Data
  computedMetrics: ComputedLinguisticMetrics;
  highlightedSpans: HighlightedSpan[];
  consistencyReport: CrossSectionConsistencyReport;

  // Granular Details
  sections: SectionAnalysis[];
  patternReport: WritingPatternReport;
  humanVsAiComparison: HumanVsAiComparison;
  mixedWritingDetail: MixedWritingDetail;
  qualityImprovements: QualityImprovementSuggestion[];
  limitations: string[];

  // Meta & Billing
  analyzedAt: string;
  processingTimeMs: number;
  costDetails?: {
    amountINR: number;
    creditsDeducted: number;
    planUsed: string;
    isFreeTier: boolean;
  };
}

export interface DocumentAnalysisRequest {
  documentId?: string;
  inputSource?: DetectorInputSource;
  documentName: string;
  fileType: string;
  fileSizeBytes: number;
  pageCount: number;
  wordCount: number;
  extractedText: string;
  isOcrExtracted?: boolean;
  extractionStatus?: ExtractionStatus;
  coverageNote?: string;
  selectedSectionsOnly?: boolean;
  analyzedSectionLabels?: string[];
  analysisMode: DocumentAnalysisMode;
  userId?: string;
  useAiObservations?: boolean;
  externalProviderId?: string;
  academicContext?: {
    courseLevel?: string;
    discipline?: string;
    assignmentType?: string;
    citationHeavyTolerance?: boolean;
  };
}

export interface PlagiarismCheckResult {
  id: string;
  documentName: string;
  wordCount: number;
  providerConfigured: boolean;
  providerName?: string;
  status: 'not_configured' | 'completed' | 'provider_error';
  similarityIndexPercent?: number;
  matchedSources: Array<{
    title: string;
    url?: string;
    doi?: string;
    matchedWords: number;
    similarityPercent: number;
  }>;
  internalSelfOverlapNotes: string[];
  notice: string;
  limitations: string[];
  checkedAt: string;
}

export interface WritingImprovementSegmentDiff {
  id: string;
  originalText: string;
  suggestedText: string;
  reason: string;
  status: 'pending' | 'accepted' | 'rejected' | 'edited';
  editedText?: string;
}

export interface WritingImprovementResponse {
  improvedText: string;
  goal: WritingImprovementGoal;
  audience: string;
  segments: WritingImprovementSegmentDiff[];
  changesSummary: string[];
  readabilityImprovement: string;
  preservedTechnicalTerms: string[];
  preservedCitations: string[];
  ethicalDisclaimer: string;
  modelUsed: string;
}

export interface DetectorProviderConfig {
  id: string;
  integrationId: string; // Link to API & Integrations Manager
  name: string;
  providerType: 'ai-detector' | 'plagiarism-checker';
  endpointUrl: string;
  modelVersion: string;
  supportedLanguages: string[];
  supportedFileTypes: string[];
  maxWordsPerRequest: number;
  isEnabled: boolean;
  isCalibrated: boolean;
  connectionStatus: 'connected' | 'unconfigured' | 'error' | 'disabled';
  lastTestedAt?: string | null;
  lastErrorMessage?: string | null;
  limitationsNote: string;
  updatedAt: string;
}

export interface DetectorJob {
  id: string;
  userId: string;
  documentName: string;
  inputSource: DetectorInputSource;
  analysisMode: DocumentAnalysisMode;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  idempotencyKey?: string;
  reportId?: string;
  wordCount: number;
  errorMessage?: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

export interface MembershipDetectorQuotaTier {
  planId: 'free' | 'premium' | 'professional';
  label: string;
  dailyChecksLimit: number;
  monthlyChecksLimit: number;
  maxWordsPerCheck: number;
  maxFileSizeBytes: number;
  allowDocumentUpload: boolean;
  allowPdfExport: boolean;
  allowAiImprovementAssistant: boolean;
  allowExternalProvider: boolean;
}

export interface AIDetectorPricingRule {
  id: string;
  name: string;
  baseFeeINR: number;
  perPageINR: number;
  per1kWordsINR: number;
  ocrProcessingFeeINR: number;
  detailedSectionBreakdownFeeINR: number;
  freeTierWordLimit: number;
  freeTierAnalysesPerMonth: number;
}

export interface AIDetectorAdminConfig {
  supportedFileTypes: string[];
  maxFileSizeBytes: number;
  maxPages: number;
  minWordCount: number;
  recommendedWordCount: number;
  maxTextLengthWords: number;
  isOcrEnabled: boolean;
  isDetectorActive: boolean;
  enablePlagiarismCheck: boolean;
  enableWritingImprovement: boolean;
  enableSectionAnalysis: boolean;
  enablePdfExport: boolean;
  allowAiAssistedQualitativeObservations: boolean;
  retainRawSubmittedText: boolean;
  privacyRetentionDays: number;
  rateLimitPerMinute: number;
  activeAiModel: string;
  membershipTiers: Record<'free' | 'premium' | 'professional', MembershipDetectorQuotaTier>;
  pricing: AIDetectorPricingRule;
  updatedAt: string;
}

export interface DetectorUsageLog {
  id: string;
  userId: string;
  action: 'analyze' | 'extract-document' | 'improve-writing' | 'plagiarism-check' | 'export-pdf';
  inputSource: DetectorInputSource;
  fileType: string;
  wordCount: number;
  methodUsed: string;
  providerId?: string;
  processingTimeMs: number;
  success: boolean;
  errorCode?: string;
  timestamp: string;
}

export interface DetectorAuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetType: 'configuration' | 'provider' | 'report' | 'job';
  targetId: string;
  details: Record<string, unknown>;
  timestamp: string;
}

export interface AdminDetectorAnalytics {
  totalAnalyses: number;
  successfulAnalyses: number;
  failedAnalyses: number;
  totalWordsAnalyzed: number;
  totalPagesAnalyzed: number;
  avgProcessingTimeMs: number;
  mostUsedDocumentCategory: string;
  byFileType: Record<string, number>;
  byCategory: Record<string, number>;
  byMethod: Record<string, number>;
  recentLogs: DetectorUsageLog[];
  lastUpdated: string;
}

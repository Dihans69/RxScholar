import { SubjectId } from '../types';

// ====================================================
// 1. ACADEMIC LEVELS, CATALOG & INSTITUTIONAL SYLLABI
// ====================================================

export type AcademicProgramLevel =
  | 'diploma'
  | 'undergraduate'
  | 'postgraduate'
  | 'doctoral'
  | 'competitive'
  | 'general'
  | 'custom';

export interface CourseSpecialization {
  id: string;
  name: string;
  code?: string;
  description?: string;
  enabled?: boolean;
  sortOrder?: number;
}

export interface PharmacyCourseProgram {
  id: string;
  name: string;
  shortCode: string;
  level: AcademicProgramLevel;
  durationYears: number;
  description: string;
  specializations?: CourseSpecialization[];
  category: 'Pharmacy Practice' | 'Pharmaceutical Sciences' | 'Clinical' | 'Competitive / Licensure' | 'General Learning' | 'Custom';
  isCustom?: boolean;
  enabled?: boolean;
  sortOrder?: number;
  createdAt?: string;
}

export interface UniversityBoard {
  id: string;
  name: string;
  shortCode: string;
  country: string;
  state?: string;
  website?: string;
  isOfficialRegulatoryBody: boolean;
  logoUrl?: string;
  enabled?: boolean;
  sortOrder?: number;
}

export type SyllabusVerificationStatus =
  | 'official'
  | 'verified-source'
  | 'community-contributed'
  | 'institution-uploaded'
  | 'draft-unverified';

export interface SyllabusRegulation {
  id: string;
  courseId: string;
  universityBoardId: string;
  regulationName: string;
  academicYear: string;
  version: string;
  effectiveYear: number;
  verificationStatus: SyllabusVerificationStatus;
  officialDocUrl?: string;
  sourceDocTitle?: string;
  lastVerifiedDate: string;
  verifiedBy?: string;
  notes?: string;
  enabled?: boolean;
}

export interface SyllabusSemester {
  id: string;
  regulationId: string;
  semesterNumber: number;
  semesterName: string;
  specializationId?: string;
  enabled?: boolean;
  sortOrder?: number;
}

export interface SyllabusSubject {
  id: string;
  semesterId: string;
  subjectName: string;
  subjectCode: string;
  theoryHours?: number;
  practicalHours?: number;
  credits?: number;
  subjectCategory: SubjectId;
  description?: string;
  specializationId?: string;
  enabled?: boolean;
  sortOrder?: number;
}

export interface SyllabusTopic {
  id: string;
  unitId: string;
  topicName: string;
  subtopics?: string[];
  learningObjectives?: string[];
  clinicalRelevance?: string;
  keyMolecules?: string[];
  gpatWeightage?: 'High' | 'Medium' | 'Low';
  estimatedStudyMinutes?: number;
  enabled?: boolean;
  sortOrder?: number;
}

export interface SyllabusUnit {
  id: string;
  subjectId: string;
  unitNumber: number;
  unitTitle: string;
  hours?: number;
  description?: string;
  topics: SyllabusTopic[];
  enabled?: boolean;
  sortOrder?: number;
}

// ====================================================
// 2. USER / INSTITUTION CUSTOM SYLLABUS RECORDS
// ====================================================

export interface ExtractedSyllabusTopicNode {
  id: string;
  topicName: string;
  subtopics: string[];
  hours?: number;
  learningObjectives?: string[];
}

export interface ExtractedSyllabusUnitNode {
  id: string;
  unitNumber: number;
  unitTitle: string;
  hours?: number;
  topics: ExtractedSyllabusTopicNode[];
}

export interface ExtractedSyllabusSubjectNode {
  id: string;
  subjectCode?: string;
  subjectName: string;
  semesterOrYear?: string;
  units: ExtractedSyllabusUnitNode[];
}

export interface PharmacyUserSyllabus {
  id: string;
  ownerId: string;
  ownerEmail?: string;
  title: string;
  courseName: string;
  academicLevel: AcademicProgramLevel;
  specialization?: string;
  institutionName: string;
  universityOrBoard?: string;
  academicSession: string;
  semesterOrYear: string;
  sourceType: 'pdf' | 'docx' | 'txt' | 'image' | 'manual';
  sourceFileName?: string;
  rawTextExcerpt?: string;
  subjects: ExtractedSyllabusSubjectNode[];
  origin: 'user-uploaded' | 'admin-approved-template';
  isApprovedPublicTemplate?: boolean;
  topicStatuses: Record<string, TopicProgressStatus>;
  generatedNoteIds: string[];
  createdAt: string;
  updatedAt: string;
}

// ====================================================
// 3. 12 NOTE TYPES, 5 EXPLANATION LEVELS, 13 OPTIONS
// ====================================================

export type PharmacyNoteType =
  | 'complete-detailed'
  | 'short-notes'
  | 'exam-oriented'
  | 'quick-revision'
  | 'conceptual-understanding'
  | 'advanced-research'
  | 'practical-lab'
  | 'numerical-problem'
  | 'qa-notes'
  | 'comparison-notes'
  | 'topic-summary'
  | 'custom';

export type ExplanationDepthLevel =
  | 'beginner'
  | 'easy-english'
  | 'standard-academic'
  | 'detailed-scientific'
  | 'advanced-research';

export type AdaptiveTopicProfile =
  | 'general-pharmacy'
  | 'tablet-formulation'
  | 'analytical-instrument'
  | 'pharmacology'
  | 'pharmaceutical-chemistry'
  | 'pharmacognosy'
  | 'pharmaceutics-research';

export interface NoteAdditionalOptions {
  includeDiagrams: boolean;
  includeTables: boolean;
  includeExamples: boolean;
  includeDefinitions: boolean;
  includeMechanisms: boolean;
  includeEquations: boolean;
  includePracticalApplications: boolean;
  includeAdvantagesDisadvantages: boolean;
  includeMcqs: boolean;
  includeShortAnswer: boolean;
  includeLongAnswer: boolean;
  includeReferences: boolean;
  includeMemoryTechniques: boolean;
}

export type NoteDetailLevel =
  | 'quick-revision'
  | 'short-notes'
  | 'standard-notes'
  | 'detailed-notes'
  | 'very-detailed'
  | 'research-level';

export type NoteEnglishLevel =
  | 'simple'
  | 'standard'
  | 'advanced-academic'
  | 'research-technical';

export type NoteFormatSection =
  | 'definition'
  | 'introduction'
  | 'classification'
  | 'history'
  | 'principle'
  | 'mechanism'
  | 'detailed-explanation'
  | 'examples'
  | 'advantages'
  | 'disadvantages'
  | 'applications'
  | 'diagrams'
  | 'tables'
  | 'flowcharts'
  | 'important-points'
  | 'exam-questions'
  | 'mcqs'
  | 'summary'
  | 'references'
  | 'custom';

export type NoteVisualOption =
  | 'text-only'
  | 'diagrams'
  | 'flowcharts'
  | 'tables'
  | 'scientific-structures'
  | 'visual-explanation';

export type SyllabusScopeSelection =
  | 'topic'
  | 'multiple-topics'
  | 'unit'
  | 'subject'
  | 'semester'
  | 'entire-syllabus';

export interface NoteGenerationRequest {
  courseId: string;
  courseName: string;
  academicLevel: AcademicProgramLevel;
  specialization?: string;
  universityBoardId: string;
  universityBoardName: string;
  regulationId: string;
  regulationName: string;
  semesterId: string;
  semesterName: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  unitId?: string;
  unitTitle?: string;
  topicId?: string;
  topicName: string;
  selectedTopics?: string[];
  userSyllabusId?: string;
  syllabusContextText?: string;
  scope: SyllabusScopeSelection;
  noteType?: PharmacyNoteType;
  explanationLevel?: ExplanationDepthLevel;
  adaptiveProfile?: AdaptiveTopicProfile;
  detailLevel: NoteDetailLevel;
  englishLevel: NoteEnglishLevel;
  includedSections: NoteFormatSection[];
  visualOptions: NoteVisualOption[];
  additionalOptions?: Partial<NoteAdditionalOptions>;
  targetWordCount?: number;
  customPromptNotes?: string;
  customTemplateId?: string;
  saveToLibrary?: boolean;
}

// ====================================================
// 4. DIAGRAMS, TABLES, STRUCTURES & EXAM PREP
// ====================================================

export type PharmacyDiagramType =
  | 'flowchart'
  | 'classification-chart'
  | 'mechanism-diagram'
  | 'process-diagram'
  | 'instrumentation-block'
  | 'equipment-diagram'
  | 'chemical-structure'
  | 'adme-pathway'
  | 'research-workflow'
  | 'concept-map';

export interface PharmacyDiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  group?: string;
}

export interface PharmacyDiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface PharmacyNoteDiagram {
  id: string;
  figureNumber: string;
  diagramType: PharmacyDiagramType;
  title: string;
  caption: string;
  mermaidSyntax: string;
  nodes: PharmacyDiagramNode[];
  edges: PharmacyDiagramEdge[];
  isConceptualIllustration: boolean;
  isValidatedStructure?: boolean;
  pubchemCid?: string;
  smiles?: string;
  validationSource?: string;
  disclaimer?: string;
  createdAt?: string;
}

export interface PharmacyNoteTable {
  id: string;
  tableNumber: string;
  title: string;
  caption?: string;
  headers: string[];
  rows: string[][];
  sourceNote?: string;
  isIllustrativeOrEstimated?: boolean;
  createdAt?: string;
}

export type PharmacyQuestionFormat =
  | 'mcq'
  | 'very-short'
  | 'short'
  | 'long'
  | 'fill-blank'
  | 'true-false'
  | 'match-following'
  | 'case-based'
  | 'numerical';

export interface PharmacyNoteQuestion {
  id: string;
  noteId?: string;
  format: PharmacyQuestionFormat;
  question: string;
  options?: Array<{ id: string; text: string }>;
  matchPairs?: Array<{ left: string; right: string }>;
  correctAnswer: string;
  explanation: string;
  stepByStepSolution?: string;
  units?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  subtopic?: string;
  aiGeneratedPracticeOnly: true;
  createdAt: string;
}

export interface PharmacyQuizSet {
  id: string;
  ownerId: string;
  noteId?: string;
  title: string;
  subjectName: string;
  topicName: string;
  academicLevel: AcademicProgramLevel;
  sourceLabel: string;
  questions: PharmacyNoteQuestion[];
  aiGeneratedPracticeOnly: true;
  createdAt: string;
}

export interface PharmacyQuizAttemptAnswer {
  questionId: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  topic: string;
  subtopic?: string;
}

export interface PharmacyQuizAttempt {
  id: string;
  ownerId: string;
  quizId: string;
  noteId?: string;
  subjectName: string;
  topicName: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  timeTakenSeconds: number;
  weakTopics: string[];
  answers: PharmacyQuizAttemptAnswer[];
  completedAt: string;
}

export type FlashcardReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface PharmacyFlashcardReviewEntry {
  reviewedAt: string;
  rating: FlashcardReviewRating;
  intervalDaysAfter: number;
  easeFactorAfter: number;
}

export interface PharmacyFlashcard {
  id: string;
  ownerId: string;
  noteId?: string;
  subjectName: string;
  topicName: string;
  subtopic?: string;
  front: string;
  back: string;
  memoryHook?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  isKnown: boolean;
  isDifficult: boolean;
  isSaved: boolean;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  masteryLevel: number;
  nextReviewDate: string;
  lastReviewedAt?: string | null;
  reviewCount: number;
  correctCount: number;
  reviewHistory: PharmacyFlashcardReviewEntry[];
  createdAt: string;
  updatedAt: string;
}

// ====================================================
// 5. VERIFIED SOURCES, CLAIM AUDIT & QUALITY REPORT
// ====================================================

export type VerifiedSourceType =
  | 'official-regulatory'
  | 'scientific-database'
  | 'peer-reviewed-journal'
  | 'standard-pharmacopoeia'
  | 'authoritative-textbook'
  | 'user-uploaded'
  | 'ai-synthesis';

export type VerifiedSourceCategory =
  | 'textbook'
  | 'journal'
  | 'guideline'
  | 'website'
  | 'database'
  | 'user-uploaded';

export type SourceEvidenceBasis =
  | 'full_text'
  | 'abstract_only'
  | 'metadata_only'
  | 'standard_textbook'
  | 'regulatory_guideline'
  | 'user_document';

export interface VerifiedSourceReference {
  id: string;
  title: string;
  authorOrOrg: string;
  publicationOrDb: string;
  sourceCategory?: VerifiedSourceCategory;
  yearOrDate?: string;
  sectionOrIdentifier?: string;
  pmid?: string;
  doi?: string;
  pubchemCid?: string;
  url: string;
  sourceType: VerifiedSourceType;
  evidenceBasis?: SourceEvidenceBasis;
  accessDate?: string;
  verified: boolean;
  citationBadge: string;
  usedInSections?: string[];
}

export type ClaimSupportClassification =
  | 'Established Scientific Knowledge'
  | 'Supported by Cited Study'
  | 'Educational Explanation'
  | 'Theoretical or Proposed Hypothesis'
  | 'AI-Generated Illustrative Example'
  | 'Unverified — Needs Confirmation';

export interface InformationSourceClaimAudit {
  claim: string;
  sourceTitle: string;
  sourceUrl: string;
  confidence: number;
  verificationLevel: 'high' | 'moderate' | 'consensus' | 'unverified';
  classification?: ClaimSupportClassification;
  sectionTitle?: string;
}

export interface NoteQualityAudit {
  hasMissingSections: boolean;
  repetitiveScore: number;
  complexityFit: string;
  unsupportedClaimsCount: number;
  passedChecks: boolean;
  auditNotes: string[];
  relevanceScore?: number;
  organizationScore?: number;
  terminologyScore?: number;
  internalConsistencyPassed?: boolean;
  unitConsistencyPassed?: boolean;
  missingConcepts?: string[];
  sourceAvailabilityStatus?: 'sources-attached' | 'abstract-only-sources' | 'no-external-sources';
  disclaimerNotice?: string;
  regulatoryJurisdictionNote?: string;
  auditedAt?: string;
}

export interface ChemicalMoleculeEmbed {
  name: string;
  smiles: string;
  formula: string;
  mechanismRole: string;
  pubchemCid?: string;
  drugClass?: string;
  iupacName?: string;
  molecularWeight?: string;
  isValidatedPubChem?: boolean;
  isConceptualOnly?: boolean;
  validationNote?: string;
}

// ====================================================
// 6. GENERATED NOTE DOCUMENT, VERSIONS & ANNOTATIONS
// ====================================================

export type NoteOriginType =
  | 'user-created'
  | 'ai-generated'
  | 'admin-published'
  | 'hybrid-edited';

export type NotePublicationStatus =
  | 'private'
  | 'pending_review'
  | 'approved'
  | 'published'
  | 'rejected';

export interface GeneratedPharmacyNoteSection {
  id: string;
  type: NoteFormatSection | string;
  title: string;
  content: string;
  htmlContent?: string;
  isAiGenerated: boolean;
  userModified?: boolean;
  order?: number;
}

export interface GeneratedPharmacyNote {
  id: string;
  ownerId: string;
  userId: string;
  originType?: NoteOriginType;
  publicationStatus?: NotePublicationStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string;
  isBookmarked?: boolean;
  isArchived?: boolean;
  folderName?: string;
  tags?: string[];
  noteType?: PharmacyNoteType;
  explanationLevel?: ExplanationDepthLevel;
  adaptiveProfile?: AdaptiveTopicProfile;
  title: string;
  courseId: string;
  courseName: string;
  academicLevel: AcademicProgramLevel;
  specialization?: string;
  universityBoardId: string;
  universityBoardName: string;
  regulationId: string;
  regulationName: string;
  semesterName: string;
  subjectName: string;
  subjectCode: string;
  unitNumber?: number;
  unitTitle?: string;
  topicName: string;
  selectedTopics: string[];
  scope: SyllabusScopeSelection;
  detailLevel: NoteDetailLevel;
  englishLevel: NoteEnglishLevel;
  includedSections: NoteFormatSection[];
  visualOptions: NoteVisualOption[];
  sections: GeneratedPharmacyNoteSection[];
  diagrams?: PharmacyNoteDiagram[];
  tables?: PharmacyNoteTable[];
  practiceQuestions?: PharmacyNoteQuestion[];
  glossary?: Array<{ term: string; definition: string }>;
  mnemonics?: Array<{ title: string; mnemonic: string; explanation: string }>;
  formulas?: Array<{ name: string; formula: string; variables: string; units: string }>;
  rawMarkdown: string;
  userPersonalNotes: string;
  scientificStructures: ChemicalMoleculeEmbed[];
  verifiedSources: VerifiedSourceReference[];
  informationSourcesAudit: InformationSourceClaimAudit[];
  qualityAudit: NoteQualityAudit;
  relatedSyllabus: {
    previousTopic?: { id: string; name: string };
    nextTopic?: { id: string; name: string };
    relatedTopics: Array<{ id: string; name: string; unitTitle: string }>;
    recommendedNotes: Array<{ id: string; title: string }>;
    relatedResearchTopics: string[];
    relatedCompoundNames: string[];
  };
  pricingBreakdown?: {
    baseINR: number;
    visualsINR: number;
    academicLevelMultiplier: number;
    discountINR: number;
    totalINR: number;
    paidViaCredits?: boolean;
  };
  modelUsed?: string;
  promptId?: string;
  promptVersion?: number;
  generationJobId?: string;
  tokenUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  wordCount: number;
  estimatedReadingMinutes: number;
  revisionNumber?: number;
  lastViewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PharmacyNoteVersion {
  id: string;
  noteId: string;
  ownerId: string;
  versionNumber: number;
  label: string;
  title: string;
  sections: GeneratedPharmacyNoteSection[];
  diagrams?: PharmacyNoteDiagram[];
  tables?: PharmacyNoteTable[];
  wordCount: number;
  createdBy: string;
  createdAt: string;
}

export interface PharmacyPersonalAnnotation {
  id: string;
  noteId: string;
  ownerId: string;
  sectionId?: string;
  sectionTitle?: string;
  highlightedText?: string;
  comment: string;
  color?: 'amber' | 'teal' | 'rose' | 'sky';
  createdAt: string;
  updatedAt: string;
}

// ====================================================
// 7. SECTION-BY-SECTION RESUMABLE AI GENERATION JOBS
// ====================================================

export interface PharmacyAIGenerationJob {
  id: string;
  ownerId: string;
  noteId: string;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'failed';
  request: NoteGenerationRequest;
  plannedSections: Array<{ type: string; title: string }>;
  completedSections: GeneratedPharmacyNoteSection[];
  currentSectionIndex: number;
  totalSections: number;
  progressPercent: number;
  retryCount: number;
  modelUsed?: string;
  lastError?: string | null;
  startedAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

// ====================================================
// 8. LEARNING PROGRESS, GOALS & STUDY TOOLS
// ====================================================

export type TopicProgressStatus =
  | 'not-started'
  | 'learning'
  | 'completed'
  | 'needs-revision';

export interface SubjectProgressRecord {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  completedTopics: number;
  totalTopics: number;
  topicStatuses: Record<string, TopicProgressStatus>;
  savedNoteIds: string[];
  lastUpdated: string;
}

export interface UserSyllabusProgress {
  userId: string;
  courseId: string;
  regulationId: string;
  semesterId: string;
  subjects: Record<string, SubjectProgressRecord>;
  totalCompletedPercentage: number;
}

export interface PharmacyStudyGoal {
  id: string;
  ownerId: string;
  title: string;
  targetType: 'notes' | 'topics' | 'quizzes' | 'flashcards';
  targetCount: number;
  dueDate?: string;
  createdAt: string;
}

export interface PharmacyActivityEvent {
  id: string;
  ownerId: string;
  activityType: 'note_created' | 'note_viewed' | 'topic_completed' | 'quiz_completed' | 'flashcard_reviewed' | 'syllabus_uploaded';
  subjectName?: string;
  topicName?: string;
  scorePercent?: number;
  timestamp: string;
}

export interface PharmacyLearningProgressSummary {
  ownerId: string;
  notesCreatedCount: number;
  notesViewedCount: number;
  topicsStudiedCount: number;
  topicsCompletedCount: number;
  quizzesCompletedCount: number;
  totalQuizQuestionsAnswered: number;
  totalQuizCorrect: number;
  averageQuizScorePercent: number;
  flashcardsTotal: number;
  flashcardsReviewedCount: number;
  flashcardsDueCount: number;
  subjectProgress: Array<{
    subjectName: string;
    notesCount: number;
    completedTopics: number;
    totalTopics: number;
    avgQuizScore?: number | null;
  }>;
  weeklyActivity: Array<{
    date: string;
    notesCreated: number;
    quizzesCompleted: number;
    flashcardsReviewed: number;
  }>;
  weakTopics: Array<{
    topic: string;
    subjectName: string;
    accuracyPercent: number;
    attempts: number;
    reason: string;
  }>;
  recommendations: Array<{
    title: string;
    reason: string;
    actionType: 'revise' | 'quiz' | 'generate-note' | 'flashcards';
    topic?: string;
    subjectName?: string;
  }>;
  goals: PharmacyStudyGoal[];
}

export type PharmacyStudyToolType =
  | 'summarizer'
  | 'important-points'
  | 'mnemonic-generator'
  | 'concept-map'
  | 'glossary-generator'
  | 'formula-assistant'
  | 'numerical-solver'
  | 'topic-comparison'
  | 'learning-path'
  | 'weak-topic-identifier';

export type InlineAIActionType =
  | 'explain-this'
  | 'explain-beginner'
  | 'deep-explanation'
  | 'step-by-step'
  | 'give-example'
  | 'compare'
  | 'why-and-how'
  | 'ask-ai';

// ====================================================
// 9. ADMIN-CONTROLLED CONFIGURATIONS (NO HARDCODING)
// ====================================================

export interface PharmacyNoteTemplateConfig {
  id: string;
  name: string;
  description: string;
  noteType: PharmacyNoteType;
  adaptiveProfile?: AdaptiveTopicProfile;
  applicableLevels: AcademicProgramLevel[];
  applicableSubjects: string[];
  defaultSections: Array<{ type: NoteFormatSection | string; title: string; description: string; required?: boolean }>;
  defaultLengthWords: number;
  defaultExplanationLevel: ExplanationDepthLevel;
  formattingInstructions: string;
  enabled: boolean;
  isDefault?: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export type PharmacyPromptFeatureKey =
  | 'note_generation'
  | 'topic_specific'
  | 'inline_explanation'
  | 'simple_language'
  | 'advanced_explanation'
  | 'diagram_generation'
  | 'table_generation'
  | 'mcq_question_generation'
  | 'flashcard_generation'
  | 'summary_study_tools'
  | 'numerical_solver'
  | 'syllabus_extraction'
  | 'quality_audit';

export interface PharmacyAIPromptConfig {
  id: string;
  name: string;
  featureKey: PharmacyPromptFeatureKey;
  description: string;
  systemInstruction: string;
  userPromptTemplate: string;
  variables: string[];
  modelOverride?: string | null;
  temperatureOverride?: number | null;
  enabled: boolean;
  isDefaultForFeature: boolean;
  currentVersion: number;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PharmacyAIPromptVersion {
  id: string;
  promptId: string;
  versionNumber: number;
  name: string;
  systemInstruction: string;
  userPromptTemplate: string;
  changeNote: string;
  changedBy: string;
  createdAt: string;
}

export interface PharmacyAIModelOption {
  modelId: string;
  displayName: string;
  role: 'default' | 'fast' | 'reasoning' | 'multimodal';
  enabled: boolean;
  supportsThinkingLevel?: boolean;
  maxOutputTokensCap: number;
  description: string;
}

export interface PharmacyAISettingsConfig {
  id: 'global';
  featureEnabled: boolean;
  activeModel: string;
  fallbackModel: string;
  models: PharmacyAIModelOption[];
  featureModels: Partial<Record<PharmacyPromptFeatureKey, string>>;
  temperature: number;
  topP: number;
  maxOutputTokens: number;
  requestTimeoutMs: number;
  maxRetries: number;
  dailyGlobalRequestLimit: number;
  errorBehavior: 'retry_then_fallback' | 'fail_fast_preserve_partial';
  spacedRepetition: {
    defaultEaseFactor: number;
    minEaseFactor: number;
    firstIntervalDays: number;
    secondIntervalDays: number;
    easyBonusMultiplier: number;
    hardIntervalMultiplier: number;
  };
  updatedBy?: string;
  updatedAt: string;
}

export interface PharmacyTrustedSourceConfig {
  id: string;
  name: string;
  category: 'biomedical-literature' | 'chemical-structural' | 'regulatory-guideline' | 'academic-index' | 'custom';
  baseUrl: string;
  priority: number;
  updateFrequency: 'real-time' | 'daily' | 'weekly' | 'monthly' | 'manual';
  enabled: boolean;
  requiresApiKey: boolean;
  lastCheckedAt?: string | null;
  lastSuccessfulAt?: string | null;
  lastFailureMessage?: string | null;
  notes?: string;
}

export interface PharmacyMembershipTierLimit {
  planId: 'free' | 'premium' | 'professional' | string;
  planName: string;
  enabled: boolean;
  dailyNoteGenerations: number;
  monthlyNoteGenerations: number;
  dailyToolActions: number;
  maxSavedNotes: number;
  maxUserSyllabi: number;
  allowAdvancedResearchNotes: boolean;
  allowAIExplanations: boolean;
  allowDiagramsAndStructures: boolean;
  allowExamPrepGenerator: boolean;
  allowFlashcardsSpacedRepetition: boolean;
  allowSyllabusExtraction: boolean;
  allowPdfDocxExport: boolean;
  notes?: string;
}

export interface PharmacyUsageLog {
  id: string;
  ownerId: string;
  action: string;
  featureKey: string;
  noteId?: string;
  subjectName?: string;
  topicName?: string;
  academicLevel?: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  success: boolean;
  errorMessage?: string;
  timestamp: string;
}

export interface PharmacyNoteFeedbackReport {
  id: string;
  noteId: string;
  noteTitle: string;
  reporterId: string;
  reason: 'inaccurate-science' | 'missing-citation' | 'wrong-level' | 'formatting-issue' | 'other';
  details: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  adminNotes?: string;
  createdAt: string;
  resolvedAt?: string;
}

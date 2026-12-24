export type AcademyAcademicLevel =
  | 'level-1-fundamentals'
  | 'level-2-design-methodology'
  | 'level-3-pharmaceutical-core'
  | 'level-4-computational-data'
  | 'level-5-advanced-professional';

export type AcademyLearnerAudience =
  | 'D.Pharm'
  | 'B.Pharm'
  | 'M.Pharm'
  | 'PhD Scholar'
  | 'Postdoc'
  | 'Industry Professional'
  | 'Independent Researcher'
  | 'Beginner';

export type AcademyCategoryId =
  | 'explore-courses'
  | 'research-roadmaps'
  | 'research-methodology'
  | 'pharmaceutical-research'
  | 'drug-discovery'
  | 'formulation-development'
  | 'nanotechnology'
  | 'pharmaceutical-analysis'
  | 'bioinformatics'
  | 'clinical-pharmacology'
  | 'research-data-analysis'
  | 'scientific-writing'
  | 'research-tools'
  | 'virtual-research-lab'
  | 'project-based-learning'
  | 'ai-research-mentor'
  | 'assessments-quizzes'
  | 'my-learning-progress'
  | 'certificates'
  | 'research-resources';

export type AcademyMembershipTier = 'free' | 'premium' | 'research';

export type AcademyDifficultyLabel =
  | 'Simple explanation'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Advanced research';

export type AcademyCourseStatus = 'draft' | 'published' | 'archived';

export interface AcademyReference {
  id: string;
  citation: string;
  sourceType: 'Pharmacopoeia' | 'Regulatory Guideline' | 'Textbook' | 'Reporting Guideline' | 'Journal Review';
  officialUrl?: string;
  verifiedNote: string;
}

export interface AcademyDiagramSpec {
  id: string;
  title: string;
  caption: string;
  diagramType:
    | 'research-lifecycle'
    | 'drug-discovery-funnel'
    | 'nanoparticle-delivery'
    | 'hplc-workflow'
    | 'prisma-flow'
    | 'study-design-tree'
    | 'qbd-ishikawa';
}

export type AcademyQuestionFormat =
  | 'mcq'
  | 'multi-select'
  | 'true-false'
  | 'match'
  | 'short-answer'
  | 'case-based';

export interface AcademyQuizQuestion {
  id: string;
  assessmentId?: string;
  courseId?: string;
  lessonId?: string;
  format: AcademyQuestionFormat;
  prompt: string;
  options?: string[];
  correctIndices?: number[];
  matchPairs?: Array<{ left: string; right: string }>;
  expectedKeywords?: string[];
  sampleAnswer?: string;
  explanation: string;
  topicTag: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  points: number;
}

export interface AcademyLesson {
  id: string;
  courseId: string;
  moduleId: string;
  order: number;
  title: string;
  durationMinutes: number;
  learningObjectives: string[];
  chapters: Array<{
    heading: string;
    body: string;
    keyTakeaway?: string;
  }>;
  diagram?: AcademyDiagramSpec;
  videoUrl?: string;
  practicalExercise?: {
    title: string;
    instructions: string[];
    expectedDeliverable: string;
    disclaimer: string;
  };
  references: AcademyReference[];
  quizQuestions: AcademyQuizQuestion[];
  writingTemplatePrompt?: string;
  isEnabled: boolean;
}

export interface AcademyModule {
  id: string;
  courseId: string;
  order: number;
  title: string;
  summary: string;
  lessons: AcademyLesson[];
}

export interface AcademyCourse {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: AcademyCategoryId;
  specialtyTrack:
    | 'Pharmaceutics & Formulation'
    | 'Pharmaceutical Analysis'
    | 'Pharmacology & Toxicology'
    | 'Pharmacognosy & Natural Products'
    | 'Biotechnology'
    | 'Drug Discovery & Medicinal Chemistry'
    | 'Nanotechnology & Cancer Nanomedicine'
    | 'Bioinformatics & Computational'
    | 'Research Methodology & Statistics'
    | 'Systematic Review & Meta-Analysis'
    | 'Scientific Writing & Publication';
  level: AcademyAcademicLevel;
  targetAudiences: AcademyLearnerAudience[];
  requiredTier: AcademyMembershipTier;
  status: AcademyCourseStatus;
  prerequisites: string[];
  learningOutcomes: string[];
  estimatedHours: number;
  passingScorePercent: number;
  requiredCompletionPercent: number;
  certificateEnabled: boolean;
  tags: string[];
  modules: AcademyModule[];
  finalAssessmentId: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AcademyCategoryMeta {
  id: AcademyCategoryId;
  title: string;
  shortDesc: string;
  group: 'Core Learning' | 'Specialized Academies' | 'Applied Workflows' | 'Progress & Support';
  badge?: string;
}

export type ResearchTypeTrack =
  | 'formulation'
  | 'analytical'
  | 'computational'
  | 'systematic-review'
  | 'preclinical-clinical';

export interface AcademyRoadmapStepTemplate {
  stepNumber: number;
  id: string;
  title: string;
  phase: 'Conceptualization' | 'Design & Ethics' | 'Execution & Analysis' | 'Dissemination';
  summary: string;
  trackGuidance: Record<ResearchTypeTrack, string>;
  checklistItems: string[];
  commonMistakes?: string[];
  recommendedRxScholarTool?: { label: string; routeId: string };
}

export interface AcademySavedRoadmap {
  id: string;
  userId: string;
  title: string;
  researchType: ResearchTypeTrack;
  discipline: string;
  completedStepIds: string[];
  stepNotes: Record<string, string>;
  customSteps: Array<{
    id: string;
    title: string;
    notes: string;
    completed: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AcademyResourceItem {
  id: string;
  title: string;
  category:
    | 'Protocol Checklist'
    | 'Reporting Guideline'
    | 'Statistical Decision Guide'
    | 'Publication Template'
    | 'Reference Guide';
  specialty: string;
  description: string;
  attribution: string;
  officialUrl?: string;
  downloadableMarkdown: string;
  tier: AcademyMembershipTier;
  isEnabled: boolean;
}

export interface AcademySoftwareTool {
  id: string;
  name: string;
  category:
    | 'Literature'
    | 'Molecular & Computational'
    | 'Data Analysis & Statistics'
    | 'Writing & Reference'
    | 'Visualization'
    | 'Documentation & ELN';
  licenseType: 'Free / Open Source' | 'Freemium' | 'Academic License' | 'Commercial (Paid)';
  pricingNote: string;
  purpose: string;
  installationSteps: string[];
  workflowSteps: string[];
  limitationsNote: string;
  officialUrl: string;
}

export interface AcademyGuidedProjectTrack {
  id: string;
  title: string;
  specialty: string;
  level: AcademyAcademicLevel;
  problemStatement: string;
  objectives: string[];
  methodologyOutline: string[];
  analysisFramework: string;
  reportSections: string[];
  educationalNote: string;
  relatedCourseId: string;
}

export interface AcademyEnrollmentRecord {
  id: string;
  userId: string;
  courseId: string;
  enrolledAt: string;
  status: 'active' | 'completed';
  lastAccessedAt: string;
}

export interface AcademyLessonNote {
  id: string;
  userId: string;
  courseId: string;
  lessonId: string;
  content: string;
  updatedAt: string;
}

export interface AcademyBookmarkRecord {
  id: string;
  userId: string;
  itemType: 'course' | 'lesson' | 'resource' | 'tool';
  itemId: string;
  title: string;
  subtitle?: string;
  createdAt: string;
}

export interface AcademyAssessmentAttempt {
  id: string;
  userId: string;
  courseId: string;
  assessmentId: string;
  scoreEarned: number;
  totalPoints: number;
  percentage: number;
  passed: boolean;
  timeTakenSeconds: number;
  weakTopics: string[];
  questionBreakdown: Array<{
    questionId: string;
    correct: boolean;
    earnedPoints: number;
    maxPoints: number;
    topicTag: string;
    feedback: string;
  }>;
  submittedAt: string;
}

export interface AcademyUserProgress {
  userId: string;
  completedLessonIds: string[];
  viewedLessonIds: string[];
  trackedMinutesByCourse: Record<string, number>;
  completedProjectTrackIds: string[];
  lastVisitedCourseId?: string;
  lastVisitedLessonId?: string;
  updatedAt: string;
}

export interface AcademyCertificateRecord {
  certificateId: string;
  userId: string;
  recipientName: string;
  recipientEmail?: string;
  courseId: string;
  courseTitle: string;
  specialtyTrack: string;
  levelLabel: string;
  assessmentScorePercent: number;
  completionPercent: number;
  issuedAt: string;
  status: 'valid' | 'revoked';
  verificationPath: string;
  qrPayload: string;
  disclaimer: string;
}

export interface AcademyMentorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  academicLevel: AcademyDifficultyLabel;
  courseId?: string;
  lessonId?: string;
  scientificBasis?: string;
  createdAt: string;
}

export interface AcademyAIUsageLog {
  id: string;
  userId: string;
  action: 'mentor_chat' | 'admin_outline_draft' | 'admin_lesson_draft' | 'admin_quiz_draft';
  courseId?: string;
  modelUsed: string;
  success: boolean;
  timestamp: string;
}

export interface AcademyAIDraftJob {
  id: string;
  createdBy: string;
  draftType: 'course-outline' | 'lesson-draft' | 'practical-tutorial' | 'mcq-set' | 'viva-questions';
  topic: string;
  specialty: string;
  level: AcademyAcademicLevel;
  status: 'draft' | 'approved' | 'rejected';
  generatedContent: Record<string, unknown>;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface AcademySettings {
  id: 'global';
  academyEnabled: boolean;
  aiMentorEnabled: boolean;
  certificatesEnabled: boolean;
  defaultAiModel: string;
  mentorSystemPrompt: string;
  dailyAiQuotaByTier: Record<AcademyMembershipTier, number>;
  updatedAt: string;
  updatedBy: string;
}

export interface AcademyAuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: string;
}

export interface AcademyBootstrapPayload {
  categories: AcademyCategoryMeta[];
  courses: AcademyCourse[];
  roadmapTemplate: AcademyRoadmapStepTemplate[];
  resources: AcademyResourceItem[];
  softwareTools: AcademySoftwareTool[];
  projectTracks: AcademyGuidedProjectTrack[];
  settings: AcademySettings;
  userState: {
    enrollments: AcademyEnrollmentRecord[];
    progress: AcademyUserProgress;
    bookmarks: AcademyBookmarkRecord[];
    notes: AcademyLessonNote[];
    savedRoadmaps: AcademySavedRoadmap[];
    assessmentAttempts: AcademyAssessmentAttempt[];
    certificates: AcademyCertificateRecord[];
    mentorHistory: AcademyMentorMessage[];
    remainingDailyAiQueries: number;
  };
}

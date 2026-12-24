import { auth } from '../firebase/config';
import {
  PharmacyCourseProgram,
  UniversityBoard,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusUnit,
  NoteGenerationRequest,
  GeneratedPharmacyNote,
  UserSyllabusProgress,
  SubjectProgressRecord,
  TopicProgressStatus,
  PharmacyNoteTemplateConfig,
  PharmacyTrustedSourceConfig,
  PharmacyMembershipTierLimit,
  PharmacyLearningProgressSummary,
  PharmacyUserSyllabus,
  PharmacyNoteDiagram,
  PharmacyNoteTable,
  PharmacyQuizSet,
  PharmacyQuizAttempt,
  PharmacyFlashcard,
  FlashcardReviewRating,
  PharmacyQuestionFormat,
  PharmacyDiagramType,
  PharmacyStudyToolType,
  InlineAIActionType,
  PharmacyAIGenerationJob,
  PharmacyNoteVersion,
  PharmacyPersonalAnnotation,
  PharmacyNoteFeedbackReport,
  PharmacyAIPromptConfig,
  PharmacyAIPromptVersion,
  PharmacyAISettingsConfig,
  NoteQualityAudit,
  ChemicalMoleculeEmbed,
} from '../types/pharmacyNotesTypes';
import {
  INITIAL_COURSES,
  INITIAL_BOARDS,
  INITIAL_REGULATIONS,
  INITIAL_SEMESTERS,
  INITIAL_SUBJECTS,
  INITIAL_UNITS,
  SAMPLE_GENERATED_PHARMACY_NOTE,
  DEFAULT_PHARMACY_NOTE_TEMPLATES,
  DEFAULT_PHARMACY_TRUSTED_SOURCES,
  DEFAULT_PHARMACY_MEMBERSHIP_LIMITS,
} from '../data/pharmacySyllabusData';
import { StudioService } from './studioService';

const STORAGE_KEYS = {
  COURSES: 'rxscholar_pharmacy_courses_v2',
  BOARDS: 'rxscholar_pharmacy_boards_v2',
  REGULATIONS: 'rxscholar_pharmacy_regulations_v2',
  SEMESTERS: 'rxscholar_pharmacy_semesters_v2',
  SUBJECTS: 'rxscholar_pharmacy_subjects_v2',
  UNITS: 'rxscholar_pharmacy_units_v2',
  NOTES: 'rxscholar_pharmacy_generated_notes_v2',
  PROGRESS: 'rxscholar_pharmacy_syllabus_progress_v2',
};

export interface PharmacyBootstrapPayload {
  actor: { uid: string; email?: string; tier?: string; isAdmin?: boolean };
  catalog: {
    courses: PharmacyCourseProgram[];
    boards: UniversityBoard[];
    regulations: SyllabusRegulation[];
    semesters: SyllabusSemester[];
    subjects: SyllabusSubject[];
    units: SyllabusUnit[];
  };
  templates: PharmacyNoteTemplateConfig[];
  sources: PharmacyTrustedSourceConfig[];
  tier: PharmacyMembershipTierLimit;
  aiSettingsPublic: {
    featureEnabled: boolean;
    activeModel: string;
    spacedRepetition: PharmacyAISettingsConfig['spacedRepetition'];
  };
  progress: PharmacyLearningProgressSummary;
  topicProgress: Record<string, TopicProgressStatus>;
}

export interface AdminPharmacyOverviewPayload {
  catalog: {
    courses: PharmacyCourseProgram[];
    boards: UniversityBoard[];
    regulations: SyllabusRegulation[];
    semesters: SyllabusSemester[];
    subjects: SyllabusSubject[];
    units: SyllabusUnit[];
  };
  templates: PharmacyNoteTemplateConfig[];
  prompts: PharmacyAIPromptConfig[];
  aiSettings: PharmacyAISettingsConfig;
  sources: PharmacyTrustedSourceConfig[];
  membershipLimits: PharmacyMembershipTierLimit[];
  analytics: {
    totalNotes: number;
    notesByOrigin: Record<string, number>;
    notesByLevel: Record<string, number>;
    totalQuizzes: number;
    totalQuizAttempts: number;
    totalFlashcards: number;
    totalSyllabi: number;
    aiRequestsTotal: number;
    aiRequestsSuccess: number;
    aiRequestsFailed: number;
    totalTokensUsed: number;
    topSubjects: Array<{ subject: string; count: number }>;
    topTopics: Array<{ topic: string; count: number }>;
    recentLogs: any[];
    openFeedbackReports: number;
  };
  notes: GeneratedPharmacyNote[];
  reports: PharmacyNoteFeedbackReport[];
}

async function buildAuthHeaders(includeJsonContentType = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  try {
    const user = auth.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
        return headers;
      }
    }
  } catch {
    // Fallback to admin session token below
  }
  try {
    const raw =
      sessionStorage.getItem('rxscholar_admin_session_v1') ||
      sessionStorage.getItem('rxscholar_admin_session') ||
      localStorage.getItem('rxscholar_admin_session_v1') ||
      localStorage.getItem('rxscholar_admin_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) {
        headers.Authorization = `Bearer ${parsed.token}`;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return headers;
}

async function apiFetch<T = any>(
  url: string,
  options: { method?: string; body?: any } = {}
): Promise<T> {
  const hasBody = options.body !== undefined;
  const headers = await buildAuthHeaders(hasBody);
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });
  let payload: any = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok || (payload && payload.success === false)) {
    const message =
      payload?.error ||
      payload?.message ||
      `Request failed (${res.status} ${res.statusText})`;
    const error: any = new Error(message);
    error.status = res.status;
    error.payload = payload;
    throw error;
  }
  return payload as T;
}

export class PharmacyNotesService {
  // Synchronized runtime cache populated by bootstrap() and mutations
  private static _cache: {
    courses: PharmacyCourseProgram[];
    boards: UniversityBoard[];
    regulations: SyllabusRegulation[];
    semesters: SyllabusSemester[];
    subjects: SyllabusSubject[];
    units: SyllabusUnit[];
    templates: PharmacyNoteTemplateConfig[];
    sources: PharmacyTrustedSourceConfig[];
    tier: PharmacyMembershipTierLimit;
    topicProgress: Record<string, TopicProgressStatus>;
    progressSummary: PharmacyLearningProgressSummary | null;
    notes: GeneratedPharmacyNote[];
    notesLoaded: boolean;
  } = {
    courses: INITIAL_COURSES,
    boards: INITIAL_BOARDS,
    regulations: INITIAL_REGULATIONS,
    semesters: INITIAL_SEMESTERS,
    subjects: INITIAL_SUBJECTS,
    units: INITIAL_UNITS,
    templates: DEFAULT_PHARMACY_NOTE_TEMPLATES,
    sources: DEFAULT_PHARMACY_TRUSTED_SOURCES,
    tier: DEFAULT_PHARMACY_MEMBERSHIP_LIMITS[0],
    topicProgress: {},
    progressSummary: null,
    notes: [SAMPLE_GENERATED_PHARMACY_NOTE],
    notesLoaded: false,
  };

  // ====================================================
  // REAL BACKEND BOOTSTRAP & CACHE SYNC
  // ====================================================

  public static async bootstrap(): Promise<PharmacyBootstrapPayload> {
    const data = await apiFetch<PharmacyBootstrapPayload>('/api/pharmacy-notes/bootstrap');
    if (data?.catalog) {
      this._cache.courses = data.catalog.courses || INITIAL_COURSES;
      this._cache.boards = data.catalog.boards || INITIAL_BOARDS;
      this._cache.regulations = data.catalog.regulations || INITIAL_REGULATIONS;
      this._cache.semesters = data.catalog.semesters || INITIAL_SEMESTERS;
      this._cache.subjects = data.catalog.subjects || INITIAL_SUBJECTS;
      this._cache.units = data.catalog.units || INITIAL_UNITS;
    }
    if (data?.templates) this._cache.templates = data.templates;
    if (data?.sources) this._cache.sources = data.sources;
    if (data?.tier) this._cache.tier = data.tier;
    if (data?.topicProgress) this._cache.topicProgress = data.topicProgress;
    if (data?.progress) this._cache.progressSummary = data.progress;
    return data;
  }

  public static getCachedTemplates(): PharmacyNoteTemplateConfig[] {
    return this._cache.templates;
  }

  public static getCachedSources(): PharmacyTrustedSourceConfig[] {
    return this._cache.sources;
  }

  public static getCachedTier(): PharmacyMembershipTierLimit {
    return this._cache.tier;
  }

  public static getCachedProgressSummary(): PharmacyLearningProgressSummary | null {
    return this._cache.progressSummary;
  }

  public static getCachedTopicProgress(): Record<string, TopicProgressStatus> {
    return this._cache.topicProgress;
  }

  // ====================================================
  // NOTES CRUD, VERSIONS & ANNOTATIONS
  // ====================================================

  public static async fetchNotes(filters?: {
    search?: string;
    originType?: string;
    academicLevel?: string;
    subjectName?: string;
    bookmarkedOnly?: boolean;
    archivedOnly?: boolean;
    folderName?: string;
  }): Promise<GeneratedPharmacyNote[]> {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.originType) params.set('originType', filters.originType);
    if (filters?.academicLevel) params.set('academicLevel', filters.academicLevel);
    if (filters?.subjectName) params.set('subjectName', filters.subjectName);
    if (filters?.bookmarkedOnly) params.set('bookmarkedOnly', 'true');
    if (filters?.archivedOnly) params.set('archivedOnly', 'true');
    if (filters?.folderName) params.set('folderName', filters.folderName);

    const qs = params.toString();
    const res = await apiFetch<{ notes: GeneratedPharmacyNote[] }>(
      `/api/pharmacy-notes/notes${qs ? `?${qs}` : ''}`
    );
    this._cache.notes = res.notes || [];
    this._cache.notesLoaded = true;
    return this._cache.notes;
  }

  public static async createNoteRemote(
    payload: Partial<GeneratedPharmacyNote>
  ): Promise<GeneratedPharmacyNote> {
    const res = await apiFetch<{ note: GeneratedPharmacyNote }>('/api/pharmacy-notes/notes', {
      method: 'POST',
      body: payload,
    });
    this._mergeCachedNote(res.note);
    return res.note;
  }

  public static async getNoteWithMeta(noteId: string): Promise<{
    note: GeneratedPharmacyNote;
    versions: PharmacyNoteVersion[];
    annotations: PharmacyPersonalAnnotation[];
  }> {
    const res = await apiFetch<{
      note: GeneratedPharmacyNote;
      versions: PharmacyNoteVersion[];
      annotations: PharmacyPersonalAnnotation[];
    }>(`/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}`);
    this._mergeCachedNote(res.note);
    return res;
  }

  public static async updateNoteRemote(
    noteId: string,
    patch: Partial<GeneratedPharmacyNote> & { versionLabel?: string }
  ): Promise<{ note: GeneratedPharmacyNote; versions: PharmacyNoteVersion[] }> {
    const res = await apiFetch<{
      note: GeneratedPharmacyNote;
      versions: PharmacyNoteVersion[];
    }>(`/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}`, {
      method: 'PUT',
      body: patch,
    });
    this._mergeCachedNote(res.note);
    return res;
  }

  public static async duplicateNoteRemote(noteId: string): Promise<GeneratedPharmacyNote> {
    const res = await apiFetch<{ note: GeneratedPharmacyNote }>(
      `/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}/duplicate`,
      { method: 'POST' }
    );
    this._mergeCachedNote(res.note);
    return res.note;
  }

  public static async deleteNoteRemote(noteId: string): Promise<void> {
    await apiFetch(`/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}`, {
      method: 'DELETE',
    });
    this._cache.notes = this._cache.notes.filter((n) => n.id !== noteId);
  }

  public static async restoreNoteVersion(
    noteId: string,
    versionNumber: number
  ): Promise<GeneratedPharmacyNote> {
    const res = await apiFetch<{ note: GeneratedPharmacyNote }>(
      `/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}/versions/restore`,
      { method: 'POST', body: { versionNumber } }
    );
    this._mergeCachedNote(res.note);
    return res.note;
  }

  public static async addAnnotation(
    noteId: string,
    payload: {
      sectionId?: string;
      sectionTitle?: string;
      highlightedText?: string;
      comment: string;
      color?: 'amber' | 'teal' | 'rose' | 'sky';
    }
  ): Promise<PharmacyPersonalAnnotation> {
    const res = await apiFetch<{ annotation: PharmacyPersonalAnnotation }>(
      `/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}/annotations`,
      { method: 'POST', body: payload }
    );
    return res.annotation;
  }

  public static async deleteAnnotation(noteId: string, annotationId: string): Promise<void> {
    await apiFetch(
      `/api/pharmacy-notes/notes/${encodeURIComponent(noteId)}/annotations/${encodeURIComponent(annotationId)}`,
      { method: 'DELETE' }
    );
  }

  private static _mergeCachedNote(note: GeneratedPharmacyNote) {
    const idx = this._cache.notes.findIndex((n) => n.id === note.id);
    if (idx >= 0) {
      this._cache.notes[idx] = note;
    } else {
      this._cache.notes = [note, ...this._cache.notes];
    }
  }

  // ====================================================
  // RESUMABLE AI GENERATION, INLINE AI & STUDY TOOLS
  // ====================================================

  public static async startGenerationJob(
    req: NoteGenerationRequest
  ): Promise<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }> {
    const res = await apiFetch<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }>(
      '/api/pharmacy-notes/generate/start',
      { method: 'POST', body: req }
    );
    if (res.note) this._mergeCachedNote(res.note);
    return res;
  }

  public static async resumeGenerationJob(
    jobId: string
  ): Promise<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }> {
    const res = await apiFetch<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }>(
      `/api/pharmacy-notes/generate/resume/${encodeURIComponent(jobId)}`,
      { method: 'POST' }
    );
    if (res.note) this._mergeCachedNote(res.note);
    return res;
  }

  public static async getGenerationJob(jobId: string): Promise<PharmacyAIGenerationJob> {
    const res = await apiFetch<{ job: PharmacyAIGenerationJob }>(
      `/api/pharmacy-notes/jobs/${encodeURIComponent(jobId)}`
    );
    return res.job;
  }

  public static async runInlineAI(payload: {
    action: InlineAIActionType;
    selectedText?: string;
    question?: string;
    noteId?: string;
    noteContext?: string;
    topicName?: string;
    subjectName?: string;
    academicLevel?: string;
  }): Promise<{ answer: string; modelUsed?: string }> {
    return apiFetch('/api/pharmacy-notes/inline-ai', {
      method: 'POST',
      body: payload,
    });
  }

  public static async runStudyTool(payload: {
    toolType: PharmacyStudyToolType;
    noteId?: string;
    topicName?: string;
    compareWithTopic?: string;
    subjectName?: string;
    academicLevel?: string;
    content?: string;
    problemText?: string;
  }): Promise<{ toolType: PharmacyStudyToolType; result: any; modelUsed?: string }> {
    return apiFetch('/api/pharmacy-notes/study-tools', {
      method: 'POST',
      body: payload,
    });
  }

  public static async generateDiagram(payload: {
    noteId?: string;
    diagramType: PharmacyDiagramType;
    topicName: string;
    subjectName?: string;
    context?: string;
  }): Promise<PharmacyNoteDiagram> {
    const res = await apiFetch<{ diagram: PharmacyNoteDiagram }>('/api/pharmacy-notes/diagrams', {
      method: 'POST',
      body: payload,
    });
    return res.diagram;
  }

  public static async generateTable(payload: {
    noteId?: string;
    topicName: string;
    subjectName?: string;
    tableFocus?: string;
    context?: string;
  }): Promise<PharmacyNoteTable> {
    const res = await apiFetch<{ table: PharmacyNoteTable }>('/api/pharmacy-notes/tables', {
      method: 'POST',
      body: payload,
    });
    return res.table;
  }

  public static async lookupPubChem(compoundName: string): Promise<{
    found: boolean;
    compound: ChemicalMoleculeEmbed | null;
  }> {
    return apiFetch('/api/pharmacy-notes/pubchem/lookup', {
      method: 'POST',
      body: { compoundName },
    });
  }

  // ====================================================
  // EXAM PREP (9 FORMATS) & SM-2 FLASHCARDS
  // ====================================================

  public static async fetchQuizzes(): Promise<{
    quizzes: PharmacyQuizSet[];
    attempts: PharmacyQuizAttempt[];
  }> {
    return apiFetch('/api/pharmacy-notes/quizzes');
  }

  public static async generateQuiz(payload: {
    noteId?: string;
    topicName: string;
    subjectName: string;
    academicLevel?: string;
    formats: PharmacyQuestionFormat[];
    questionCount?: number;
    difficulty?: 'Easy' | 'Medium' | 'Hard' | 'Mixed';
    pastedQuestionsOrTopics?: string;
    context?: string;
  }): Promise<PharmacyQuizSet> {
    const res = await apiFetch<{ quiz: PharmacyQuizSet }>('/api/pharmacy-notes/quizzes/generate', {
      method: 'POST',
      body: payload,
    });
    return res.quiz;
  }

  public static async submitQuizAttempt(
    quizId: string,
    answers: Array<{ questionId: string; userAnswer: string }>,
    timeTakenSeconds: number
  ): Promise<{
    attempt: PharmacyQuizAttempt;
    progress: PharmacyLearningProgressSummary;
  }> {
    const res = await apiFetch<{
      attempt: PharmacyQuizAttempt;
      progress: PharmacyLearningProgressSummary;
    }>(`/api/pharmacy-notes/quizzes/${encodeURIComponent(quizId)}/attempt`, {
      method: 'POST',
      body: { answers, timeTakenSeconds },
    });
    if (res.progress) this._cache.progressSummary = res.progress;
    return res;
  }

  public static async fetchFlashcards(filters?: {
    noteId?: string;
    topicName?: string;
    dueOnly?: boolean;
    difficultOnly?: boolean;
  }): Promise<PharmacyFlashcard[]> {
    const params = new URLSearchParams();
    if (filters?.noteId) params.set('noteId', filters.noteId);
    if (filters?.topicName) params.set('topicName', filters.topicName);
    if (filters?.dueOnly) params.set('dueOnly', 'true');
    if (filters?.difficultOnly) params.set('difficultOnly', 'true');
    const qs = params.toString();
    const res = await apiFetch<{ flashcards: PharmacyFlashcard[] }>(
      `/api/pharmacy-notes/flashcards${qs ? `?${qs}` : ''}`
    );
    return res.flashcards || [];
  }

  public static async generateFlashcards(payload: {
    noteId?: string;
    topicName: string;
    subjectName: string;
    count?: number;
    context?: string;
    tableRows?: Array<{ front: string; back: string }>;
  }): Promise<PharmacyFlashcard[]> {
    const res = await apiFetch<{ flashcards: PharmacyFlashcard[] }>(
      '/api/pharmacy-notes/flashcards/generate',
      { method: 'POST', body: payload }
    );
    return res.flashcards || [];
  }

  public static async reviewFlashcard(
    cardId: string,
    rating: FlashcardReviewRating,
    flags?: { isKnown?: boolean; isDifficult?: boolean; isSaved?: boolean }
  ): Promise<{
    flashcard: PharmacyFlashcard;
    progress: PharmacyLearningProgressSummary;
  }> {
    const res = await apiFetch<{
      flashcard: PharmacyFlashcard;
      progress: PharmacyLearningProgressSummary;
    }>(`/api/pharmacy-notes/flashcards/${encodeURIComponent(cardId)}/review`, {
      method: 'POST',
      body: { rating, flags },
    });
    if (res.progress) this._cache.progressSummary = res.progress;
    return res;
  }

  // ====================================================
  // CUSTOM SYLLABUS EXTRACTION & LEARNING PROGRESS
  // ====================================================

  public static async fetchUserSyllabi(): Promise<PharmacyUserSyllabus[]> {
    const res = await apiFetch<{ syllabi: PharmacyUserSyllabus[] }>('/api/pharmacy-notes/syllabi');
    return res.syllabi || [];
  }

  public static async extractSyllabus(payload: {
    fileBase64?: string;
    fileName?: string;
    mimeType?: string;
    pastedText?: string;
    courseName?: string;
    academicLevel?: string;
    institutionName?: string;
    universityOrBoard?: string;
    academicSession?: string;
    semesterOrYear?: string;
  }): Promise<{
    extracted: Partial<PharmacyUserSyllabus>;
    sourceType: PharmacyUserSyllabus['sourceType'];
    rawTextExcerpt: string;
  }> {
    return apiFetch('/api/pharmacy-notes/syllabi/extract', {
      method: 'POST',
      body: payload,
    });
  }

  public static async saveUserSyllabus(
    syllabus: Partial<PharmacyUserSyllabus>
  ): Promise<PharmacyUserSyllabus> {
    const res = await apiFetch<{ syllabus: PharmacyUserSyllabus }>('/api/pharmacy-notes/syllabi', {
      method: 'POST',
      body: syllabus,
    });
    return res.syllabus;
  }

  public static async deleteUserSyllabus(syllabusId: string): Promise<void> {
    await apiFetch(`/api/pharmacy-notes/syllabi/${encodeURIComponent(syllabusId)}`, {
      method: 'DELETE',
    });
  }

  public static async updateTopicProgressRemote(payload: {
    subjectId: string;
    topicId: string;
    status: TopicProgressStatus;
    subjectName?: string;
    topicName?: string;
    userSyllabusId?: string;
  }): Promise<{
    topicProgress: Record<string, TopicProgressStatus>;
    progress: PharmacyLearningProgressSummary;
  }> {
    const res = await apiFetch<{
      topicProgress: Record<string, TopicProgressStatus>;
      progress: PharmacyLearningProgressSummary;
    }>('/api/pharmacy-notes/progress/topic', {
      method: 'POST',
      body: payload,
    });
    if (res.topicProgress) this._cache.topicProgress = res.topicProgress;
    if (res.progress) this._cache.progressSummary = res.progress;
    return res;
  }

  public static async addStudyGoal(payload: {
    title: string;
    targetType: 'notes' | 'topics' | 'quizzes' | 'flashcards';
    targetCount: number;
    dueDate?: string;
  }): Promise<PharmacyLearningProgressSummary> {
    const res = await apiFetch<{ progress: PharmacyLearningProgressSummary }>(
      '/api/pharmacy-notes/progress/goals',
      { method: 'POST', body: payload }
    );
    if (res.progress) this._cache.progressSummary = res.progress;
    return res.progress;
  }

  public static async deleteStudyGoal(goalId: string): Promise<PharmacyLearningProgressSummary> {
    const res = await apiFetch<{ progress: PharmacyLearningProgressSummary }>(
      `/api/pharmacy-notes/progress/goals/${encodeURIComponent(goalId)}`,
      { method: 'DELETE' }
    );
    if (res.progress) this._cache.progressSummary = res.progress;
    return res.progress;
  }

  public static async clearProgressHistory(
    scope: 'activity_and_quizzes' | 'all_progress' = 'activity_and_quizzes'
  ): Promise<PharmacyLearningProgressSummary> {
    const res = await apiFetch<{ progress: PharmacyLearningProgressSummary }>(
      '/api/pharmacy-notes/progress/clear',
      { method: 'POST', body: { scope } }
    );
    if (res.progress) this._cache.progressSummary = res.progress;
    return res.progress;
  }

  public static async auditNoteQuality(
    payload: { noteId?: string; note?: GeneratedPharmacyNote }
  ): Promise<NoteQualityAudit> {
    const res = await apiFetch<{ qualityAudit: NoteQualityAudit }>(
      '/api/pharmacy-notes/quality-audit',
      { method: 'POST', body: payload }
    );
    return res.qualityAudit;
  }

  public static async exportNoteDocument(payload: {
    noteId?: string;
    note?: GeneratedPharmacyNote;
    format: 'docx' | 'html' | 'md' | 'txt';
  }): Promise<{ fileName: string; mimeType: string; contentBase64?: string; textContent?: string }> {
    return apiFetch('/api/pharmacy-notes/export', {
      method: 'POST',
      body: payload,
    });
  }

  public static async submitFeedbackReport(payload: {
    noteId: string;
    noteTitle: string;
    reason: PharmacyNoteFeedbackReport['reason'];
    details: string;
  }): Promise<PharmacyNoteFeedbackReport> {
    const res = await apiFetch<{ report: PharmacyNoteFeedbackReport }>(
      '/api/pharmacy-notes/reports',
      { method: 'POST', body: payload }
    );
    return res.report;
  }

  // ====================================================
  // ADMIN PANEL -> AI PHARMACY NOTES CONSOLE ENDPOINTS
  // ====================================================

  public static async adminGetOverview(): Promise<AdminPharmacyOverviewPayload> {
    return apiFetch('/api/admin/pharmacy-notes/overview');
  }

  public static async adminUpsertCatalogItem(
    entityType: 'courses' | 'boards' | 'regulations' | 'semesters' | 'subjects' | 'units' | 'topics',
    item: any
  ) {
    return apiFetch(`/api/admin/pharmacy-notes/catalogue/${entityType}`, {
      method: 'POST',
      body: item,
    });
  }

  public static async adminDeleteCatalogItem(
    entityType: 'courses' | 'boards' | 'regulations' | 'semesters' | 'subjects' | 'units' | 'topics',
    id: string,
    unitId?: string
  ) {
    const qs = unitId ? `?unitId=${encodeURIComponent(unitId)}` : '';
    return apiFetch(`/api/admin/pharmacy-notes/catalogue/${entityType}/${encodeURIComponent(id)}${qs}`, {
      method: 'DELETE',
    });
  }

  public static async adminSaveTemplate(
    template: Partial<PharmacyNoteTemplateConfig>
  ): Promise<PharmacyNoteTemplateConfig> {
    const res = await apiFetch<{ template: PharmacyNoteTemplateConfig }>(
      '/api/admin/pharmacy-notes/templates',
      { method: 'POST', body: template }
    );
    return res.template;
  }

  public static async adminDuplicateTemplate(id: string): Promise<PharmacyNoteTemplateConfig> {
    const res = await apiFetch<{ template: PharmacyNoteTemplateConfig }>(
      `/api/admin/pharmacy-notes/templates/${encodeURIComponent(id)}/duplicate`,
      { method: 'POST' }
    );
    return res.template;
  }

  public static async adminDeleteTemplate(id: string): Promise<void> {
    await apiFetch(`/api/admin/pharmacy-notes/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  public static async adminSavePrompt(
    prompt: Partial<PharmacyAIPromptConfig> & { changeNote?: string }
  ): Promise<PharmacyAIPromptConfig> {
    const res = await apiFetch<{ prompt: PharmacyAIPromptConfig }>(
      '/api/admin/pharmacy-notes/prompts',
      { method: 'POST', body: prompt }
    );
    return res.prompt;
  }

  public static async adminGetPromptVersions(id: string): Promise<PharmacyAIPromptVersion[]> {
    const res = await apiFetch<{ versions: PharmacyAIPromptVersion[] }>(
      `/api/admin/pharmacy-notes/prompts/${encodeURIComponent(id)}/versions`
    );
    return res.versions || [];
  }

  public static async adminRollbackPrompt(
    id: string,
    versionNumber: number
  ): Promise<PharmacyAIPromptConfig> {
    const res = await apiFetch<{ prompt: PharmacyAIPromptConfig }>(
      `/api/admin/pharmacy-notes/prompts/${encodeURIComponent(id)}/rollback`,
      { method: 'POST', body: { versionNumber } }
    );
    return res.prompt;
  }

  public static async adminUpdateAISettings(
    patch: Partial<PharmacyAISettingsConfig>
  ): Promise<PharmacyAISettingsConfig> {
    const res = await apiFetch<{ aiSettings: PharmacyAISettingsConfig }>(
      '/api/admin/pharmacy-notes/ai-settings',
      { method: 'PUT', body: patch }
    );
    return res.aiSettings;
  }

  public static async adminSaveSource(
    source: Partial<PharmacyTrustedSourceConfig>
  ): Promise<PharmacyTrustedSourceConfig> {
    const res = await apiFetch<{ source: PharmacyTrustedSourceConfig }>(
      '/api/admin/pharmacy-notes/sources',
      { method: 'POST', body: source }
    );
    return res.source;
  }

  public static async adminTestSource(id: string): Promise<{
    success: boolean;
    latencyMs: number;
    statusCode?: number;
    message: string;
    source: PharmacyTrustedSourceConfig;
  }> {
    return apiFetch(`/api/admin/pharmacy-notes/sources/${encodeURIComponent(id)}/test`, {
      method: 'POST',
    });
  }

  public static async adminDeleteSource(id: string): Promise<void> {
    await apiFetch(`/api/admin/pharmacy-notes/sources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  public static async adminUpdateMembership(
    planId: string,
    patch: Partial<PharmacyMembershipTierLimit>
  ): Promise<PharmacyMembershipTierLimit> {
    const res = await apiFetch<{ limit: PharmacyMembershipTierLimit }>(
      `/api/admin/pharmacy-notes/membership/${encodeURIComponent(planId)}`,
      { method: 'PUT', body: patch }
    );
    return res.limit;
  }

  public static async adminModerateNote(
    noteId: string,
    action: 'approve' | 'publish' | 'unpublish' | 'reject',
    reviewNotes?: string,
    edits?: Partial<GeneratedPharmacyNote>
  ): Promise<GeneratedPharmacyNote> {
    const res = await apiFetch<{ note: GeneratedPharmacyNote }>(
      `/api/admin/pharmacy-notes/content/${encodeURIComponent(noteId)}/moderate`,
      { method: 'POST', body: { action, reviewNotes, edits } }
    );
    return res.note;
  }

  public static async adminUpdateReport(
    reportId: string,
    patch: { status: PharmacyNoteFeedbackReport['status']; adminNotes?: string }
  ): Promise<PharmacyNoteFeedbackReport> {
    const res = await apiFetch<{ report: PharmacyNoteFeedbackReport }>(
      `/api/admin/pharmacy-notes/reports/${encodeURIComponent(reportId)}`,
      { method: 'PUT', body: patch }
    );
    return res.report;
  }

  // ====================================================
  // COMPATIBILITY SYNCHRONOUS GETTERS (LIVE CACHE BACKED)
  // ====================================================

  public static getCourses(): PharmacyCourseProgram[] {
    return this._cache.courses;
  }

  public static saveCourses(courses: PharmacyCourseProgram[]): void {
    this._cache.courses = courses;
    try {
      localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(courses));
    } catch {
      // Ignore storage quota issues
    }
  }

  public static getBoards(): UniversityBoard[] {
    return this._cache.boards;
  }

  public static saveBoards(boards: UniversityBoard[]): void {
    this._cache.boards = boards;
    try {
      localStorage.setItem(STORAGE_KEYS.BOARDS, JSON.stringify(boards));
    } catch {
      // Ignore
    }
  }

  public static getRegulations(): SyllabusRegulation[] {
    return this._cache.regulations;
  }

  public static saveRegulations(regulations: SyllabusRegulation[]): void {
    this._cache.regulations = regulations;
    try {
      localStorage.setItem(STORAGE_KEYS.REGULATIONS, JSON.stringify(regulations));
    } catch {
      // Ignore
    }
  }

  public static getSemesters(): SyllabusSemester[] {
    return this._cache.semesters;
  }

  public static saveSemesters(semesters: SyllabusSemester[]): void {
    this._cache.semesters = semesters;
    try {
      localStorage.setItem(STORAGE_KEYS.SEMESTERS, JSON.stringify(semesters));
    } catch {
      // Ignore
    }
  }

  public static getSubjects(): SyllabusSubject[] {
    return this._cache.subjects;
  }

  public static saveSubjects(subjects: SyllabusSubject[]): void {
    this._cache.subjects = subjects;
    try {
      localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
    } catch {
      // Ignore
    }
  }

  public static getUnits(): SyllabusUnit[] {
    return this._cache.units;
  }

  public static saveUnits(units: SyllabusUnit[]): void {
    this._cache.units = units;
    try {
      localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(units));
    } catch {
      // Ignore
    }
  }

  public static getSyllabusCatalog() {
    return {
      courses: this.getCourses(),
      boards: this.getBoards(),
      regulations: this.getRegulations(),
      semesters: this.getSemesters(),
      subjects: this.getSubjects(),
      units: this.getUnits(),
    };
  }

  public static saveSyllabusCatalog(catalog: {
    courses?: PharmacyCourseProgram[];
    boards?: UniversityBoard[];
    regulations?: SyllabusRegulation[];
    semesters?: SyllabusSemester[];
    subjects?: SyllabusSubject[];
    units?: SyllabusUnit[];
  }) {
    if (catalog.courses) {
      this.saveCourses(catalog.courses);
      catalog.courses.forEach((c) => {
        this.adminUpsertCatalogItem('courses', c).catch(() => {});
      });
    }
    if (catalog.boards) {
      this.saveBoards(catalog.boards);
      catalog.boards.forEach((b) => {
        this.adminUpsertCatalogItem('boards', b).catch(() => {});
      });
    }
    if (catalog.regulations) {
      this.saveRegulations(catalog.regulations);
      catalog.regulations.forEach((r) => {
        this.adminUpsertCatalogItem('regulations', r).catch(() => {});
      });
    }
    if (catalog.semesters) {
      this.saveSemesters(catalog.semesters);
      catalog.semesters.forEach((s) => {
        this.adminUpsertCatalogItem('semesters', s).catch(() => {});
      });
    }
    if (catalog.subjects) {
      this.saveSubjects(catalog.subjects);
      catalog.subjects.forEach((s) => {
        this.adminUpsertCatalogItem('subjects', s).catch(() => {});
      });
    }
    if (catalog.units) {
      this.saveUnits(catalog.units);
      catalog.units.forEach((u) => {
        this.adminUpsertCatalogItem('units', u).catch(() => {});
      });
    }
  }

  public static getGeneratedNotes(): GeneratedPharmacyNote[] {
    return this._cache.notes;
  }

  public static saveGeneratedNotes(notes: GeneratedPharmacyNote[]): void {
    this._cache.notes = notes;
    try {
      localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    } catch {
      // Ignore
    }
  }

  public static getAllSavedNotes(): GeneratedPharmacyNote[] {
    return this.getGeneratedNotes();
  }

  public static saveGeneratedNote(note: GeneratedPharmacyNote): void {
    this.upsertGeneratedNote(note);
  }

  public static upsertGeneratedNote(note: GeneratedPharmacyNote): void {
    this._mergeCachedNote(note);
    this.updateNoteRemote(note.id, note).catch(() => {
      // Non-blocking sync for legacy callers
    });
  }

  public static deleteGeneratedNote(id: string): void {
    this._cache.notes = this._cache.notes.filter((n) => n.id !== id);
    this.deleteNoteRemote(id).catch(() => {});
  }

  public static getUserProgress(userId: string = 'student-user'): UserSyllabusProgress {
    const allSubjects = this.getSubjects();
    const allUnits = this.getUnits();
    const topicStatusCache = this._cache.topicProgress;
    const notes = this.getGeneratedNotes();

    const subjectMap: Record<string, SubjectProgressRecord> = {};
    let totalTopicsAll = 0;
    let completedTopicsAll = 0;

    allSubjects.forEach((subj) => {
      const subjUnits = allUnits.filter((u) => u.subjectId === subj.id);
      const initialTopicStatuses: Record<string, TopicProgressStatus> = {};
      let subjTopicsCount = 0;

      subjUnits.forEach((u) => {
        u.topics.forEach((t) => {
          subjTopicsCount++;
          const st =
            topicStatusCache[t.id] ||
            topicStatusCache[t.topicName] ||
            'not-started';
          if (st !== 'not-started') {
            initialTopicStatuses[t.topicName] = st;
          }
        });
      });

      const completedCount = Object.values(initialTopicStatuses).filter(
        (s) => s === 'completed'
      ).length;

      totalTopicsAll += subjTopicsCount;
      completedTopicsAll += completedCount;

      const matchedNotes = notes
        .filter((n) => n.subjectName === subj.subjectName)
        .map((n) => n.id);

      subjectMap[subj.id] = {
        subjectId: subj.id,
        subjectName: subj.subjectName,
        subjectCode: subj.subjectCode,
        completedTopics: completedCount,
        totalTopics: subjTopicsCount,
        topicStatuses: initialTopicStatuses,
        savedNoteIds: matchedNotes,
        lastUpdated: new Date().toISOString(),
      };
    });

    return {
      userId,
      courseId: 'course-bpharm',
      regulationId: 'reg-pci-bpharm-2024',
      semesterId: 'sem-bp-4',
      subjects: subjectMap,
      totalCompletedPercentage:
        totalTopicsAll > 0 ? Math.round((completedTopicsAll / totalTopicsAll) * 100) : 0,
    };
  }

  public static markTopicProgress(
    subjectNameOrId: string,
    topicName: string,
    status: TopicProgressStatus
  ): void {
    const subjects = this.getSubjects();
    const matchedSubj = subjects.find(
      (s) => s.id === subjectNameOrId || s.subjectName.toLowerCase() === subjectNameOrId.toLowerCase()
    );
    const units = this.getUnits();
    let matchedTopicId = topicName;
    for (const u of units) {
      const found = u.topics.find(
        (t) => t.id === topicName || t.topicName.toLowerCase() === topicName.toLowerCase()
      );
      if (found) {
        matchedTopicId = found.id;
        break;
      }
    }
    this._cache.topicProgress[matchedTopicId] = status;
    this._cache.topicProgress[topicName] = status;
    this.updateTopicProgressRemote({
      subjectId: matchedSubj?.id || subjectNameOrId,
      topicId: matchedTopicId,
      status,
      subjectName: matchedSubj?.subjectName || subjectNameOrId,
      topicName,
    }).catch(() => {});
  }

  public static calculateNotePrice(req: NoteGenerationRequest): {
    baseINR: number;
    visualsINR: number;
    academicLevelMultiplier: number;
    discountINR: number;
    totalINR: number;
    estimatedPages: number;
  } {
    const pricingConfig = StudioService.getPricingConfig();
    const basePerPage = pricingConfig.basePricePerPage || 4;
    let estimatedPages = 3;
    switch (req.detailLevel) {
      case 'quick-revision':
        estimatedPages = 1;
        break;
      case 'short-notes':
        estimatedPages = 2;
        break;
      case 'standard-notes':
        estimatedPages = 3;
        break;
      case 'detailed-notes':
        estimatedPages = 5;
        break;
      case 'very-detailed':
        estimatedPages = 8;
        break;
      case 'research-level':
        estimatedPages = 12;
        break;
    }
    let levelMultiplier = 1.0;
    if (req.academicLevel === 'postgraduate') levelMultiplier = 1.25;
    if (req.academicLevel === 'doctoral') levelMultiplier = 1.5;
    if (req.academicLevel === 'competitive') levelMultiplier = 1.2;

    const baseCost = estimatedPages * basePerPage * levelMultiplier;
    let visualsCost = 0;
    if (req.visualOptions.includes('diagrams')) visualsCost += 3;
    if (req.visualOptions.includes('flowcharts')) visualsCost += 3;
    if (req.visualOptions.includes('tables')) visualsCost += 2;
    if (req.visualOptions.includes('scientific-structures')) visualsCost += 5;
    if (req.visualOptions.includes('visual-explanation')) visualsCost += 4;

    const totalINR = Math.max(5, Math.round(baseCost + visualsCost));
    return {
      baseINR: Math.round(baseCost),
      visualsINR: visualsCost,
      academicLevelMultiplier: levelMultiplier,
      discountINR: 0,
      totalINR,
      estimatedPages,
    };
  }

  public static async generatePharmacyNote(
    req: NoteGenerationRequest
  ): Promise<GeneratedPharmacyNote> {
    const { note } = await this.startGenerationJob(req);
    return note;
  }

  public static async transformNote(
    noteId: string,
    action: string,
    options?: any
  ): Promise<{ result: any; structuredData?: any; resultText?: string }> {
    const note = this._cache.notes.find((n) => n.id === noteId);
    const topicName = note?.topicName || 'Pharmacy Topic';
    const subjectName = note?.subjectName || 'Pharmaceutical Sciences';
    const context = options?.noteContent || note?.sections.map((s) => `${s.title}\n${s.content}`).join('\n\n') || '';

    if (action === 'generate-mcqs') {
      const quiz = await this.generateQuiz({
        noteId,
        topicName,
        subjectName,
        academicLevel: note?.academicLevel || 'undergraduate',
        formats: ['mcq', 'short', 'case-based'],
        questionCount: 6,
        difficulty: 'Mixed',
        context,
      });
      return {
        result: {
          items: quiz.questions.map((q) => ({
            question: q.question,
            options: q.options?.map((o) => o.text) || [],
            correctAnswer: q.correctAnswer,
            rationale: q.explanation,
            difficulty: q.difficulty,
          })),
        },
        structuredData: quiz,
      };
    }

    if (action === 'generate-flashcards') {
      const cards = await this.generateFlashcards({
        noteId,
        topicName,
        subjectName,
        count: 8,
        context,
      });
      return {
        result: {
          cards: cards.map((c) => ({
            front: c.front,
            back: c.back,
            highYieldNote: c.memoryHook || c.difficulty,
          })),
        },
        structuredData: { cards },
      };
    }

    const toolMap: Record<string, PharmacyStudyToolType> = {
      summary: 'summarizer',
      simplify: 'important-points',
      expand: 'concept-map',
    };
    const inlineMap: Record<string, InlineAIActionType> = {
      simplify: 'explain-beginner',
      expand: 'deep-explanation',
    };

    if (inlineMap[action]) {
      const res = await this.runInlineAI({
        action: inlineMap[action],
        noteId,
        noteContext: context,
        topicName,
        subjectName,
        academicLevel: note?.academicLevel,
        selectedText: context.slice(0, 1500),
      });
      return { result: { text: res.answer }, resultText: res.answer };
    }

    const res = await this.runStudyTool({
      toolType: toolMap[action] || 'summarizer',
      noteId,
      topicName,
      subjectName,
      academicLevel: note?.academicLevel,
      content: context,
    });
    const text =
      typeof res.result === 'string'
        ? res.result
        : res.result?.summary || JSON.stringify(res.result, null, 2);
    return { result: res.result, structuredData: res.result, resultText: text };
  }
}

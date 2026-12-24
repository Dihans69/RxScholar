import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  ACADEMY_CATEGORIES,
  ACADEMY_GUIDED_PROJECTS,
  ACADEMY_LEVEL_META,
  ACADEMY_RESOURCES,
  ACADEMY_ROADMAP_17_STEPS,
  ACADEMY_SOFTWARE_TOOLS,
} from '../data/researchAcademyCatalog';
import { ACADEMY_COURSES } from '../data/researchAcademyCourses';
import type {
  AcademyAIDraftJob,
  AcademyAIUsageLog,
  AcademyAssessmentAttempt,
  AcademyAuditLog,
  AcademyBookmarkRecord,
  AcademyBootstrapPayload,
  AcademyCertificateRecord,
  AcademyCourse,
  AcademyDifficultyLabel,
  AcademyEnrollmentRecord,
  AcademyLessonNote,
  AcademyMembershipTier,
  AcademyMentorMessage,
  AcademyQuizQuestion,
  AcademyResourceItem,
  AcademySavedRoadmap,
  AcademySettings,
  AcademyUserProgress,
  ResearchTypeTrack,
} from '../types/researchAcademy';
import { IntegrationConfigService } from './integrationConfigService';

export interface AcademyActor {
  uid: string;
  email?: string;
  displayName?: string;
  isAdmin?: boolean;
  tier?: AcademyMembershipTier;
}

export class AcademyValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'AcademyValidationError';
  }
}

export class AcademyAccessError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'AcademyAccessError';
  }
}

export class AcademyNotFoundError extends Error {
  statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'AcademyNotFoundError';
  }
}

export class AcademyQuotaError extends Error {
  statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'AcademyQuotaError';
  }
}

interface PersistedAcademyDb {
  coursesMap: Record<string, AcademyCourse>;
  deletedCourseIds: string[];
  resourcesMap: Record<string, AcademyResourceItem>;
  enrollmentsMap: Record<string, AcademyEnrollmentRecord[]>;
  progressMap: Record<string, AcademyUserProgress>;
  bookmarksMap: Record<string, AcademyBookmarkRecord[]>;
  notesMap: Record<string, AcademyLessonNote[]>;
  roadmapsMap: Record<string, AcademySavedRoadmap[]>;
  attemptsMap: Record<string, AcademyAssessmentAttempt[]>;
  certificatesMap: Record<string, AcademyCertificateRecord>;
  mentorHistoryMap: Record<string, AcademyMentorMessage[]>;
  aiUsageLogs: AcademyAIUsageLog[];
  aiDrafts: AcademyAIDraftJob[];
  auditLogs: AcademyAuditLog[];
  settings: AcademySettings;
}

const DB_FILE = path.join(process.cwd(), '.data', 'research-academy-db.json');

export const DEFAULT_ACADEMY_SETTINGS: AcademySettings = {
  id: 'global',
  academyEnabled: true,
  aiMentorEnabled: true,
  certificatesEnabled: true,
  defaultAiModel: 'gemini-4-hydrogen',
  mentorSystemPrompt:
    'You are the RxScholar Research Academy Mentor. Teach pharmaceutical and scientific research accurately at the learner’s requested depth. Never invent DOIs, PMIDs, citations, or experimental results. Explicitly separate established knowledge, research hypotheses, and educational simplifications.',
  dailyAiQuotaByTier: {
    free: 15,
    premium: 75,
    research: 250,
  },
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

let inMemoryDb: PersistedAcademyDb | null = null;

function ensureDir(dirPath: string) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  } catch {
    // Graceful fallback
  }
}

function buildSeedState(): PersistedAcademyDb {
  const coursesMap: Record<string, AcademyCourse> = {};
  for (const c of ACADEMY_COURSES) {
    coursesMap[c.id] = JSON.parse(JSON.stringify(c));
  }
  const resourcesMap: Record<string, AcademyResourceItem> = {};
  for (const r of ACADEMY_RESOURCES) {
    resourcesMap[r.id] = JSON.parse(JSON.stringify(r));
  }
  return {
    coursesMap,
    deletedCourseIds: [],
    resourcesMap,
    enrollmentsMap: {},
    progressMap: {},
    bookmarksMap: {},
    notesMap: {},
    roadmapsMap: {},
    attemptsMap: {},
    certificatesMap: {},
    mentorHistoryMap: {},
    aiUsageLogs: [],
    aiDrafts: [],
    auditLogs: [],
    settings: { ...DEFAULT_ACADEMY_SETTINGS },
  };
}

function hydrateDb(raw: Partial<PersistedAcademyDb> | null | undefined): PersistedAcademyDb {
  const seed = buildSeedState();
  const parsed = raw || {};
  const deletedSet = new Set(Array.isArray(parsed.deletedCourseIds) ? parsed.deletedCourseIds : []);
  const coursesMap: Record<string, AcademyCourse> = {};

  for (const [id, c] of Object.entries(seed.coursesMap)) {
    if (!deletedSet.has(id)) {
      coursesMap[id] = c;
    }
  }
  if (parsed.coursesMap && typeof parsed.coursesMap === 'object') {
    for (const [id, c] of Object.entries(parsed.coursesMap)) {
      if (!deletedSet.has(id) && c && c.id) {
        coursesMap[id] = c;
      }
    }
  }

  const resourcesMap: Record<string, AcademyResourceItem> = {
    ...seed.resourcesMap,
    ...(parsed.resourcesMap || {}),
  };

  return {
    coursesMap,
    deletedCourseIds: Array.from(deletedSet),
    resourcesMap,
    enrollmentsMap: parsed.enrollmentsMap || {},
    progressMap: parsed.progressMap || {},
    bookmarksMap: parsed.bookmarksMap || {},
    notesMap: parsed.notesMap || {},
    roadmapsMap: parsed.roadmapsMap || {},
    attemptsMap: parsed.attemptsMap || {},
    certificatesMap: parsed.certificatesMap || {},
    mentorHistoryMap: parsed.mentorHistoryMap || {},
    aiUsageLogs: Array.isArray(parsed.aiUsageLogs) ? parsed.aiUsageLogs.slice(-1000) : [],
    aiDrafts: Array.isArray(parsed.aiDrafts) ? parsed.aiDrafts.slice(-200) : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(-500) : [],
    settings: {
      ...DEFAULT_ACADEMY_SETTINGS,
      ...(parsed.settings || {}),
      dailyAiQuotaByTier: {
        ...DEFAULT_ACADEMY_SETTINGS.dailyAiQuotaByTier,
        ...(parsed.settings?.dailyAiQuotaByTier || {}),
      },
    },
  };
}

function loadDb(): PersistedAcademyDb {
  if (inMemoryDb) return inMemoryDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      inMemoryDb = hydrateDb(raw);
      return inMemoryDb;
    }
  } catch {
    // Fallback to seed state
  }
  inMemoryDb = buildSeedState();
  persistDb(inMemoryDb);
  return inMemoryDb;
}

function persistDb(dbState: PersistedAcademyDb) {
  inMemoryDb = dbState;
  try {
    ensureDir(path.dirname(DB_FILE));
    fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), 'utf8');
  } catch {
    // Keep memory state active if disk write unavailable
  }
}

async function mirrorToFirestore(collectionName: string, docId: string, payload: Record<string, unknown>) {
  try {
    const fsDb = IntegrationConfigService.getAdminFirestore();
    if (!fsDb) return;
    await fsDb.collection(collectionName).doc(docId).set(payload, { merge: true });
  } catch {
    // Non-blocking optional Firestore mirror
  }
}

function tierRank(tier: AcademyMembershipTier): number {
  if (tier === 'research') return 3;
  if (tier === 'premium') return 2;
  return 1;
}

function normalizeUserTier(tier?: string): AcademyMembershipTier {
  const lower = (tier || 'free').toLowerCase();
  if (lower.includes('research') || lower.includes('pro_plus') || lower.includes('enterprise')) return 'research';
  if (lower.includes('premium') || lower.includes('pro') || lower.includes('scholar')) return 'premium';
  return 'free';
}

function ensureUserProgress(dbState: PersistedAcademyDb, uid: string): AcademyUserProgress {
  if (!dbState.progressMap[uid]) {
    dbState.progressMap[uid] = {
      userId: uid,
      completedLessonIds: [],
      viewedLessonIds: [],
      trackedMinutesByCourse: {},
      completedProjectTrackIds: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return dbState.progressMap[uid];
}

function collectCourseLessonIds(course: AcademyCourse): string[] {
  const ids: string[] = [];
  for (const m of course.modules || []) {
    for (const l of m.lessons || []) {
      if (l.isEnabled !== false) ids.push(l.id);
    }
  }
  return ids;
}

function collectCourseQuestions(course: AcademyCourse): AcademyQuizQuestion[] {
  const qs: AcademyQuizQuestion[] = [];
  for (const m of course.modules || []) {
    for (const l of m.lessons || []) {
      if (l.isEnabled !== false && Array.isArray(l.quizQuestions)) {
        qs.push(...l.quizQuestions);
      }
    }
  }
  return qs;
}

function computeCourseCompletionPercent(course: AcademyCourse, progress: AcademyUserProgress): number {
  const lessonIds = collectCourseLessonIds(course);
  if (lessonIds.length === 0) return 0;
  const doneSet = new Set(progress.completedLessonIds);
  const completedCount = lessonIds.filter((id) => doneSet.has(id)).length;
  return Math.round((completedCount / lessonIds.length) * 100);
}

function logAudit(
  dbState: PersistedAcademyDb,
  actor: AcademyActor,
  action: string,
  targetType: string,
  targetId: string,
  details: string
) {
  const entry: AcademyAuditLog = {
    id: `acad_aud_${randomUUID().slice(0, 12)}`,
    actorUid: actor.uid,
    actorEmail: actor.email,
    action,
    targetType,
    targetId,
    details,
    timestamp: new Date().toISOString(),
  };
  dbState.auditLogs.push(entry);
  if (dbState.auditLogs.length > 500) {
    dbState.auditLogs = dbState.auditLogs.slice(-500);
  }
  void mirrorToFirestore('academyAuditLogs', entry.id, entry as unknown as Record<string, unknown>);
}

export const ResearchAcademyRepository = {
  async resolveActorTier(actor: AcademyActor): Promise<AcademyMembershipTier> {
    if (actor.isAdmin) return 'research';
    if (actor.tier) return normalizeUserTier(actor.tier);
    if (!actor.uid || actor.uid.startsWith('guest_')) return 'free';
    try {
      const fsDb = IntegrationConfigService.getAdminFirestore();
      if (fsDb) {
        const snap = await fsDb.collection('users').doc(actor.uid).get();
        if (snap.exists) {
          const data = snap.data() as Record<string, any>;
          if (data?.membership?.status === 'active' && data?.membership?.planId) {
            return normalizeUserTier(String(data.membership.planId));
          }
        }
      }
    } catch {
      // Graceful fallback
    }
    return 'free';
  },

  getSettings(): AcademySettings {
    return loadDb().settings;
  },

  listCourses(opts?: { includeUnpublished?: boolean }): AcademyCourse[] {
    const dbState = loadDb();
    const list = Object.values(dbState.coursesMap);
    if (opts?.includeUnpublished) return list;
    return list.filter((c) => c.status === 'published');
  },

  getCourse(courseId: string, opts?: { includeUnpublished?: boolean }): AcademyCourse {
    const dbState = loadDb();
    const course = dbState.coursesMap[courseId];
    if (!course) {
      throw new AcademyNotFoundError(`Course "${courseId}" was not found.`);
    }
    if (!opts?.includeUnpublished && course.status !== 'published') {
      throw new AcademyAccessError('This course is not currently published.');
    }
    return course;
  },

  getRemainingDailyAiQueries(actor: AcademyActor, resolvedTier: AcademyMembershipTier): number {
    const dbState = loadDb();
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const usedToday = dbState.aiUsageLogs.filter(
      (l) => l.userId === actor.uid && l.action === 'mentor_chat' && l.timestamp.startsWith(todayPrefix)
    ).length;
    const limit = actor.isAdmin ? 500 : dbState.settings.dailyAiQuotaByTier[resolvedTier] || 15;
    return Math.max(0, limit - usedToday);
  },

  async getBootstrap(actor: AcademyActor): Promise<AcademyBootstrapPayload> {
    const dbState = loadDb();
    const tier = await this.resolveActorTier(actor);
    const progress = ensureUserProgress(dbState, actor.uid);
    const userCertificates = Object.values(dbState.certificatesMap).filter(
      (c) => c.userId === actor.uid
    );

    return {
      categories: ACADEMY_CATEGORIES,
      courses: this.listCourses({ includeUnpublished: Boolean(actor.isAdmin) }),
      roadmapTemplate: ACADEMY_ROADMAP_17_STEPS,
      resources: Object.values(dbState.resourcesMap).filter(
        (r) => actor.isAdmin || r.isEnabled !== false
      ),
      softwareTools: ACADEMY_SOFTWARE_TOOLS,
      projectTracks: ACADEMY_GUIDED_PROJECTS,
      settings: dbState.settings,
      userState: {
        enrollments: dbState.enrollmentsMap[actor.uid] || [],
        progress,
        bookmarks: dbState.bookmarksMap[actor.uid] || [],
        notes: dbState.notesMap[actor.uid] || [],
        savedRoadmaps: dbState.roadmapsMap[actor.uid] || [],
        assessmentAttempts: dbState.attemptsMap[actor.uid] || [],
        certificates: userCertificates,
        mentorHistory: dbState.mentorHistoryMap[actor.uid] || [],
        remainingDailyAiQueries: this.getRemainingDailyAiQueries(actor, tier),
      },
    };
  },

  async enrollCourse(actor: AcademyActor, courseId: string): Promise<AcademyEnrollmentRecord[]> {
    const dbState = loadDb();
    if (!dbState.settings.academyEnabled && !actor.isAdmin) {
      throw new AcademyAccessError('Research Academy is currently disabled by administrator settings.');
    }
    const course = this.getCourse(courseId, { includeUnpublished: Boolean(actor.isAdmin) });
    const userTier = await this.resolveActorTier(actor);
    if (tierRank(userTier) < tierRank(course.requiredTier)) {
      throw new AcademyAccessError(
        `This course requires ${course.requiredTier.toUpperCase()} membership access.`
      );
    }

    const list = dbState.enrollmentsMap[actor.uid] || [];
    const existing = list.find((e) => e.courseId === courseId);
    const now = new Date().toISOString();
    if (existing) {
      existing.lastAccessedAt = now;
    } else {
      const record: AcademyEnrollmentRecord = {
        id: `enr_${actor.uid}_${courseId}`,
        userId: actor.uid,
        courseId,
        enrolledAt: now,
        status: 'active',
        lastAccessedAt: now,
      };
      list.unshift(record);
      void mirrorToFirestore('academyEnrollments', record.id, record as unknown as Record<string, unknown>);
    }
    dbState.enrollmentsMap[actor.uid] = list;
    persistDb(dbState);
    return list;
  },

  recordLessonActivity(
    actor: AcademyActor,
    payload: {
      courseId: string;
      lessonId?: string;
      markComplete?: boolean;
      completed?: boolean;
      studyMinutesDelta?: number;
      projectTrackId?: string;
    }
  ): AcademyUserProgress {
    const dbState = loadDb();
    const progress = ensureUserProgress(dbState, actor.uid);
    const now = new Date().toISOString();

    if (payload.courseId) {
      this.getCourse(payload.courseId, { includeUnpublished: Boolean(actor.isAdmin) });
      progress.lastVisitedCourseId = payload.courseId;
      if (typeof payload.studyMinutesDelta === 'number' && payload.studyMinutesDelta > 0) {
        const capped = Math.min(180, Math.max(0, Math.round(payload.studyMinutesDelta)));
        progress.trackedMinutesByCourse[payload.courseId] =
          (progress.trackedMinutesByCourse[payload.courseId] || 0) + capped;
      }
    }

    if (payload.lessonId) {
      progress.lastVisitedLessonId = payload.lessonId;
      if (!progress.viewedLessonIds.includes(payload.lessonId)) {
        progress.viewedLessonIds.push(payload.lessonId);
      }
      if (payload.markComplete !== undefined) {
        const shouldComplete = payload.completed !== false;
        if (shouldComplete && !progress.completedLessonIds.includes(payload.lessonId)) {
          progress.completedLessonIds.push(payload.lessonId);
        } else if (!shouldComplete) {
          progress.completedLessonIds = progress.completedLessonIds.filter(
            (id) => id !== payload.lessonId
          );
        }
      }
    }

    if (payload.projectTrackId) {
      if (!progress.completedProjectTrackIds.includes(payload.projectTrackId)) {
        progress.completedProjectTrackIds.push(payload.projectTrackId);
      }
    }

    progress.updatedAt = now;
    dbState.progressMap[actor.uid] = progress;
    persistDb(dbState);
    void mirrorToFirestore('academyProgress', actor.uid, progress as unknown as Record<string, unknown>);
    return progress;
  },

  toggleBookmark(
    actor: AcademyActor,
    payload: {
      itemType: AcademyBookmarkRecord['itemType'];
      itemId: string;
      title: string;
      subtitle?: string;
    }
  ): { bookmarked: boolean; bookmarks: AcademyBookmarkRecord[] } {
    if (!payload.itemId || !payload.title) {
      throw new AcademyValidationError('Bookmark itemId and title are required.');
    }
    const dbState = loadDb();
    const list = dbState.bookmarksMap[actor.uid] || [];
    const idx = list.findIndex((b) => b.itemId === payload.itemId && b.itemType === payload.itemType);
    let bookmarked = false;
    if (idx >= 0) {
      list.splice(idx, 1);
      bookmarked = false;
    } else {
      const rec: AcademyBookmarkRecord = {
        id: `bm_${actor.uid}_${payload.itemType}_${payload.itemId}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
        userId: actor.uid,
        itemType: payload.itemType,
        itemId: payload.itemId,
        title: payload.title.slice(0, 200),
        subtitle: payload.subtitle?.slice(0, 200),
        createdAt: new Date().toISOString(),
      };
      list.unshift(rec);
      bookmarked = true;
      void mirrorToFirestore('academyBookmarks', rec.id, rec as unknown as Record<string, unknown>);
    }
    dbState.bookmarksMap[actor.uid] = list;
    persistDb(dbState);
    return { bookmarked, bookmarks: list };
  },

  saveLessonNote(
    actor: AcademyActor,
    payload: { courseId: string; lessonId: string; content: string }
  ): AcademyLessonNote[] {
    if (!payload.courseId || !payload.lessonId) {
      throw new AcademyValidationError('courseId and lessonId are required.');
    }
    const cleanContent = String(payload.content || '').slice(0, 15000);
    const dbState = loadDb();
    const list = dbState.notesMap[actor.uid] || [];
    const id = `note_${actor.uid}_${payload.lessonId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const existing = list.find((n) => n.lessonId === payload.lessonId);
    const now = new Date().toISOString();
    if (existing) {
      existing.content = cleanContent;
      existing.updatedAt = now;
      void mirrorToFirestore('academyNotes', existing.id, existing as unknown as Record<string, unknown>);
    } else {
      const rec: AcademyLessonNote = {
        id,
        userId: actor.uid,
        courseId: payload.courseId,
        lessonId: payload.lessonId,
        content: cleanContent,
        updatedAt: now,
      };
      list.unshift(rec);
      void mirrorToFirestore('academyNotes', rec.id, rec as unknown as Record<string, unknown>);
    }
    dbState.notesMap[actor.uid] = list;
    persistDb(dbState);
    return list;
  },

  saveRoadmap(
    actor: AcademyActor,
    payload: Partial<AcademySavedRoadmap> & { title: string; researchType: ResearchTypeTrack }
  ): AcademySavedRoadmap[] {
    const title = String(payload.title || '').trim();
    if (title.length < 3 || title.length > 200) {
      throw new AcademyValidationError('Roadmap title must be between 3 and 200 characters.');
    }
    const dbState = loadDb();
    const list = dbState.roadmapsMap[actor.uid] || [];
    const now = new Date().toISOString();
    const id = payload.id && list.some((r) => r.id === payload.id) ? payload.id : `rm_${randomUUID().slice(0, 10)}`;
    const record: AcademySavedRoadmap = {
      id,
      userId: actor.uid,
      title,
      researchType: payload.researchType || 'formulation',
      discipline: String(payload.discipline || 'Pharmaceutical Sciences').slice(0, 120),
      completedStepIds: Array.isArray(payload.completedStepIds) ? payload.completedStepIds : [],
      stepNotes: payload.stepNotes && typeof payload.stepNotes === 'object' ? payload.stepNotes : {},
      customSteps: Array.isArray(payload.customSteps) ? payload.customSteps : [],
      createdAt: payload.createdAt || now,
      updatedAt: now,
    };
    const idx = list.findIndex((r) => r.id === id);
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.unshift(record);
    }
    dbState.roadmapsMap[actor.uid] = list;
    persistDb(dbState);
    void mirrorToFirestore('academyRoadmaps', record.id, record as unknown as Record<string, unknown>);
    return list;
  },

  deleteRoadmap(actor: AcademyActor, roadmapId: string): AcademySavedRoadmap[] {
    const dbState = loadDb();
    const list = (dbState.roadmapsMap[actor.uid] || []).filter((r) => r.id !== roadmapId);
    dbState.roadmapsMap[actor.uid] = list;
    persistDb(dbState);
    return list;
  },

  submitAssessment(
    actor: AcademyActor,
    payload: {
      courseId: string;
      answers: Record<string, unknown>;
      timeTakenSeconds?: number;
    }
  ): { attempt: AcademyAssessmentAttempt; attempts: AcademyAssessmentAttempt[] } {
    const dbState = loadDb();
    const course = this.getCourse(payload.courseId, { includeUnpublished: Boolean(actor.isAdmin) });
    const questions = collectCourseQuestions(course);
    if (questions.length === 0) {
      throw new AcademyValidationError('No assessment questions are configured for this course.');
    }

    const answers = payload.answers || {};
    let scoreEarned = 0;
    let totalPoints = 0;
    const weakTopicsSet = new Set<string>();
    const breakdown: AcademyAssessmentAttempt['questionBreakdown'] = [];

    for (const q of questions) {
      totalPoints += q.points;
      const rawAns = answers[q.id];
      let correct = false;

      if (q.format === 'mcq' || q.format === 'true-false' || q.format === 'case-based') {
        const picked = Number(rawAns);
        correct = Array.isArray(q.correctIndices) && q.correctIndices.includes(picked);
      } else if (q.format === 'multi-select') {
        const pickedArr = Array.isArray(rawAns) ? rawAns.map(Number).sort() : [];
        const expectedArr = [...(q.correctIndices || [])].sort();
        correct =
          pickedArr.length === expectedArr.length &&
          pickedArr.every((v, idx) => v === expectedArr[idx]);
      } else if (q.format === 'match') {
        const pairMap = (rawAns && typeof rawAns === 'object' ? rawAns : {}) as Record<string, string>;
        const pairs = q.matchPairs || [];
        correct =
          pairs.length > 0 &&
          pairs.every((p) => String(pairMap[p.left] || '').trim() === p.right.trim());
      } else if (q.format === 'short-answer') {
        const text = String(rawAns || '').toLowerCase();
        const kws = q.expectedKeywords || [];
        const hits = kws.filter((kw) => text.includes(kw.toLowerCase())).length;
        correct = kws.length > 0 ? hits >= Math.min(2, kws.length) && text.trim().length >= 15 : text.trim().length >= 15;
      }

      const earned = correct ? q.points : 0;
      scoreEarned += earned;
      if (!correct) weakTopicsSet.add(q.topicTag);
      breakdown.push({
        questionId: q.id,
        correct,
        earnedPoints: earned,
        maxPoints: q.points,
        topicTag: q.topicTag,
        feedback: q.explanation,
      });
    }

    const percentage = totalPoints > 0 ? Math.round((scoreEarned / totalPoints) * 100) : 0;
    const passed = percentage >= course.passingScorePercent;

    const attempt: AcademyAssessmentAttempt = {
      id: `att_${randomUUID().slice(0, 12)}`,
      userId: actor.uid,
      courseId: course.id,
      assessmentId: course.finalAssessmentId,
      scoreEarned,
      totalPoints,
      percentage,
      passed,
      timeTakenSeconds: Math.max(1, Math.round(Number(payload.timeTakenSeconds || 60))),
      weakTopics: Array.from(weakTopicsSet),
      questionBreakdown: breakdown,
      submittedAt: new Date().toISOString(),
    };

    const userAttempts = dbState.attemptsMap[actor.uid] || [];
    userAttempts.unshift(attempt);
    dbState.attemptsMap[actor.uid] = userAttempts.slice(0, 100);

    // Update enrollment status if completed & passed
    const enrollments = dbState.enrollmentsMap[actor.uid] || [];
    const progress = ensureUserProgress(dbState, actor.uid);
    const completionPct = computeCourseCompletionPercent(course, progress);
    const enr = enrollments.find((e) => e.courseId === course.id);
    if (enr && passed && completionPct >= course.requiredCompletionPercent) {
      enr.status = 'completed';
    }

    persistDb(dbState);
    return { attempt, attempts: dbState.attemptsMap[actor.uid] };
  },

  issueCertificate(
    actor: AcademyActor,
    payload: { courseId: string; recipientName?: string }
  ): AcademyCertificateRecord {
    const dbState = loadDb();
    if (!dbState.settings.certificatesEnabled) {
      throw new AcademyAccessError('Certificate issuance is currently disabled by administrator settings.');
    }
    const course = this.getCourse(payload.courseId, { includeUnpublished: Boolean(actor.isAdmin) });
    if (!course.certificateEnabled) {
      throw new AcademyAccessError('Certificates are disabled for this course.');
    }

    const progress = ensureUserProgress(dbState, actor.uid);
    const completionPercent = computeCourseCompletionPercent(course, progress);
    if (completionPercent < course.requiredCompletionPercent) {
      throw new AcademyAccessError(
        `Complete at least ${course.requiredCompletionPercent}% of course lessons before claiming a certificate (current: ${completionPercent}%).`
      );
    }

    const attempts = (dbState.attemptsMap[actor.uid] || []).filter((a) => a.courseId === course.id);
    const bestAttempt = attempts.reduce<AcademyAssessmentAttempt | null>(
      (best, cur) => (!best || cur.percentage > best.percentage ? cur : best),
      null
    );
    if (!bestAttempt || bestAttempt.percentage < course.passingScorePercent) {
      throw new AcademyAccessError(
        `Pass the course assessment with at least ${course.passingScorePercent}% to unlock the certificate.`
      );
    }

    // Reuse existing valid certificate for same user + course if already issued
    const existing = Object.values(dbState.certificatesMap).find(
      (c) => c.userId === actor.uid && c.courseId === course.id && c.status === 'valid'
    );
    if (existing) {
      return existing;
    }

    const recipientName = String(payload.recipientName || actor.displayName || actor.email || 'RxScholar Learner')
      .trim()
      .slice(0, 120);
    const certId = `RXA-CERT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const verificationPath = `/api/academy/certificates/verify/${certId}`;
    const cert: AcademyCertificateRecord = {
      certificateId: certId,
      userId: actor.uid,
      recipientName,
      recipientEmail: actor.email,
      courseId: course.id,
      courseTitle: course.title,
      specialtyTrack: course.specialtyTrack,
      levelLabel: ACADEMY_LEVEL_META[course.level]?.label || course.level,
      assessmentScorePercent: bestAttempt.percentage,
      completionPercent,
      issuedAt: new Date().toISOString(),
      status: 'valid',
      verificationPath,
      qrPayload: `RXSCHOLAR_VERIFY|${certId}|${course.id}|${bestAttempt.percentage}%`,
      disclaimer:
        'Educational Course Completion Certificate issued by RxScholar Research Academy. Demonstrates structured online module & assessment completion; does not confer university degree credit, clinical licensure, or external regulatory accreditation.',
    };

    dbState.certificatesMap[certId] = cert;
    persistDb(dbState);
    void mirrorToFirestore('academyCertificates', certId, cert as unknown as Record<string, unknown>);
    void mirrorToFirestore('academyCertificateVerifications', certId, {
      certificateId: cert.certificateId,
      recipientName: cert.recipientName,
      courseTitle: cert.courseTitle,
      issuedAt: cert.issuedAt,
      status: cert.status,
      assessmentScorePercent: cert.assessmentScorePercent,
    });
    return cert;
  },

  verifyCertificate(certificateId: string): AcademyCertificateRecord {
    const dbState = loadDb();
    const cleanId = String(certificateId || '').trim().toUpperCase();
    const found =
      dbState.certificatesMap[cleanId] ||
      Object.values(dbState.certificatesMap).find((c) => c.certificateId.toUpperCase() === cleanId);
    if (!found) {
      throw new AcademyNotFoundError(`No RxScholar Research Academy certificate found for ID "${cleanId}".`);
    }
    return found;
  },

  async checkAndLogAiQuery(
    actor: AcademyActor,
    courseId: string | undefined,
    action: AcademyAIUsageLog['action'],
    modelUsed: string
  ): Promise<void> {
    const dbState = loadDb();
    if (!dbState.settings.aiMentorEnabled && action === 'mentor_chat' && !actor.isAdmin) {
      throw new AcademyAccessError('AI Research Mentor is currently paused by administrator settings.');
    }
    if (action === 'mentor_chat' && !actor.isAdmin) {
      const tier = await this.resolveActorTier(actor);
      const remaining = this.getRemainingDailyAiQueries(actor, tier);
      if (remaining <= 0) {
        throw new AcademyQuotaError(
          `Daily AI Research Mentor quota reached for ${tier.toUpperCase()} tier (${dbState.settings.dailyAiQuotaByTier[tier]} queries/day).`
        );
      }
    }
    const log: AcademyAIUsageLog = {
      id: `acad_ai_${randomUUID().slice(0, 12)}`,
      userId: actor.uid,
      action,
      courseId,
      modelUsed,
      success: true,
      timestamp: new Date().toISOString(),
    };
    dbState.aiUsageLogs.push(log);
    persistDb(dbState);
    void mirrorToFirestore('academyAIUsageLogs', log.id, log as unknown as Record<string, unknown>);
  },

  appendMentorMessages(
    actor: AcademyActor,
    userMessage: AcademyMentorMessage,
    assistantMessage: AcademyMentorMessage
  ): AcademyMentorMessage[] {
    const dbState = loadDb();
    const history = dbState.mentorHistoryMap[actor.uid] || [];
    history.push(userMessage, assistantMessage);
    dbState.mentorHistoryMap[actor.uid] = history.slice(-60);
    persistDb(dbState);
    return dbState.mentorHistoryMap[actor.uid];
  },

  exportUserProgressSummary(actor: AcademyActor): {
    generatedAt: string;
    totalLessonsCompleted: number;
    totalStudyMinutes: number;
    enrolledCoursesCount: number;
    certificatesCount: number;
    markdownReport: string;
  } {
    const dbState = loadDb();
    const progress = ensureUserProgress(dbState, actor.uid);
    const enrollments = dbState.enrollmentsMap[actor.uid] || [];
    const attempts = dbState.attemptsMap[actor.uid] || [];
    const certs = Object.values(dbState.certificatesMap).filter((c) => c.userId === actor.uid);
    const totalMinutes = Object.values(progress.trackedMinutesByCourse).reduce((s, n) => s + n, 0);

    const courseLines = enrollments.map((e) => {
      const course = dbState.coursesMap[e.courseId];
      if (!course) return `- ${e.courseId} (Course archived)`;
      const pct = computeCourseCompletionPercent(course, progress);
      const mins = progress.trackedMinutesByCourse[e.courseId] || 0;
      return `- **${course.title}**: ${pct}% lessons completed · ${mins} tracked minutes`;
    });

    const markdownReport = [
      `# RxScholar Research Academy — Learning Progress Report`,
      `Generated: ${new Date().toISOString()}`,
      `Scholar ID: ${actor.email || actor.uid}`,
      ``,
      `## Tracked Summary`,
      `- Enrolled Courses: ${enrollments.length}`,
      `- Lessons Completed: ${progress.completedLessonIds.length}`,
      `- Tracked Study Minutes: ${totalMinutes} mins`,
      `- Assessments Submitted: ${attempts.length}`,
      `- Certificates Issued: ${certs.length}`,
      ``,
      `## Course Breakdown`,
      ...(courseLines.length > 0 ? courseLines : ['- No courses enrolled yet.']),
      ``,
      `_Note: Metrics reflect only verified session activity recorded in RxScholar Research Academy._`,
    ].join('\n');

    return {
      generatedAt: new Date().toISOString(),
      totalLessonsCompleted: progress.completedLessonIds.length,
      totalStudyMinutes: totalMinutes,
      enrolledCoursesCount: enrollments.length,
      certificatesCount: certs.length,
      markdownReport,
    };
  },

  // ---------------- ADMIN CMS METHODS ----------------
  upsertCourse(payload: Partial<AcademyCourse>, actor: AcademyActor): AcademyCourse {
    const title = String(payload.title || '').trim();
    if (title.length < 3 || title.length > 240) {
      throw new AcademyValidationError('Course title must be between 3 and 240 characters.');
    }
    const dbState = loadDb();
    const id = payload.id?.trim() || `course-${randomUUID().slice(0, 8)}`;
    const existing = dbState.coursesMap[id];
    const now = new Date().toISOString();

    const course: AcademyCourse = {
      id,
      slug: payload.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80),
      title,
      subtitle: String(payload.subtitle || existing?.subtitle || '').trim() || 'Structured pharmaceutical research curriculum.',
      category: payload.category || existing?.category || 'explore-courses',
      specialtyTrack: payload.specialtyTrack || existing?.specialtyTrack || 'Pharmaceutics & Formulation',
      level: payload.level || existing?.level || 'level-3-pharmaceutical-core',
      targetAudiences: Array.isArray(payload.targetAudiences) && payload.targetAudiences.length > 0
        ? payload.targetAudiences
        : existing?.targetAudiences || ['B.Pharm', 'M.Pharm'],
      requiredTier: payload.requiredTier || existing?.requiredTier || 'free',
      status: payload.status || existing?.status || 'published',
      prerequisites: Array.isArray(payload.prerequisites) ? payload.prerequisites : existing?.prerequisites || [],
      learningOutcomes: Array.isArray(payload.learningOutcomes) ? payload.learningOutcomes : existing?.learningOutcomes || [],
      estimatedHours: Math.max(1, Number(payload.estimatedHours ?? existing?.estimatedHours ?? 8)),
      passingScorePercent: Math.min(100, Math.max(40, Number(payload.passingScorePercent ?? existing?.passingScorePercent ?? 70))),
      requiredCompletionPercent: Math.min(100, Math.max(10, Number(payload.requiredCompletionPercent ?? existing?.requiredCompletionPercent ?? 100))),
      certificateEnabled: payload.certificateEnabled ?? existing?.certificateEnabled ?? true,
      tags: Array.isArray(payload.tags) ? payload.tags : existing?.tags || [],
      modules: Array.isArray(payload.modules) ? payload.modules : existing?.modules || [],
      finalAssessmentId: payload.finalAssessmentId || existing?.finalAssessmentId || `assess-${id}`,
      updatedAt: now,
      updatedBy: actor.email || actor.uid,
    };

    dbState.coursesMap[id] = course;
    dbState.deletedCourseIds = dbState.deletedCourseIds.filter((d) => d !== id);
    logAudit(dbState, actor, existing ? 'course.update' : 'course.create', 'course', id, `Saved course "${course.title}" (${course.status})`);
    persistDb(dbState);
    void mirrorToFirestore('academyCourses', id, course as unknown as Record<string, unknown>);
    return course;
  },

  deleteCourse(courseId: string, actor: AcademyActor): void {
    const dbState = loadDb();
    const existing = dbState.coursesMap[courseId];
    if (!existing) {
      throw new AcademyNotFoundError(`Course "${courseId}" not found.`);
    }
    delete dbState.coursesMap[courseId];
    if (!dbState.deletedCourseIds.includes(courseId)) {
      dbState.deletedCourseIds.push(courseId);
    }
    logAudit(dbState, actor, 'course.delete', 'course', courseId, `Deleted course "${existing.title}"`);
    persistDb(dbState);
  },

  upsertResource(payload: Partial<AcademyResourceItem>, actor: AcademyActor): AcademyResourceItem {
    const title = String(payload.title || '').trim();
    if (title.length < 3) {
      throw new AcademyValidationError('Resource title is required.');
    }
    const dbState = loadDb();
    const id = payload.id?.trim() || `res-${randomUUID().slice(0, 8)}`;
    const existing = dbState.resourcesMap[id];
    const rec: AcademyResourceItem = {
      id,
      title,
      category: payload.category || existing?.category || 'Protocol Checklist',
      specialty: String(payload.specialty || existing?.specialty || 'General Research'),
      description: String(payload.description || existing?.description || ''),
      attribution: String(payload.attribution || existing?.attribution || 'RxScholar Curriculum'),
      officialUrl: payload.officialUrl ?? existing?.officialUrl,
      downloadableMarkdown: String(payload.downloadableMarkdown || existing?.downloadableMarkdown || `# ${title}\n`),
      tier: payload.tier || existing?.tier || 'free',
      isEnabled: payload.isEnabled ?? existing?.isEnabled ?? true,
    };
    dbState.resourcesMap[id] = rec;
    logAudit(dbState, actor, existing ? 'resource.update' : 'resource.create', 'resource', id, `Saved resource "${rec.title}"`);
    persistDb(dbState);
    void mirrorToFirestore('academyResources', id, rec as unknown as Record<string, unknown>);
    return rec;
  },

  updateSettings(patch: Partial<AcademySettings>, actor: AcademyActor): AcademySettings {
    const dbState = loadDb();
    const next: AcademySettings = {
      ...dbState.settings,
      ...patch,
      id: 'global',
      dailyAiQuotaByTier: {
        ...dbState.settings.dailyAiQuotaByTier,
        ...(patch.dailyAiQuotaByTier || {}),
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actor.email || actor.uid,
    };
    dbState.settings = next;
    logAudit(dbState, actor, 'settings.update', 'academySettings', 'global', 'Updated Research Academy settings');
    persistDb(dbState);
    void mirrorToFirestore('academySettings', 'global', next as unknown as Record<string, unknown>);
    return next;
  },

  saveAIDraft(draft: Omit<AcademyAIDraftJob, 'id' | 'createdAt' | 'status'>, actor: AcademyActor): AcademyAIDraftJob {
    const dbState = loadDb();
    const job: AcademyAIDraftJob = {
      id: `draft_${randomUUID().slice(0, 10)}`,
      ...draft,
      status: 'draft',
      createdAt: new Date().toISOString(),
    };
    dbState.aiDrafts.unshift(job);
    logAudit(dbState, actor, 'ai_draft.generate', 'academyAIJobs', job.id, `Generated ${job.draftType} draft for "${job.topic}"`);
    persistDb(dbState);
    void mirrorToFirestore('academyAIJobs', job.id, job as unknown as Record<string, unknown>);
    return job;
  },

  reviewAIDraft(
    draftId: string,
    decision: 'approved' | 'rejected',
    actor: AcademyActor
  ): AcademyAIDraftJob {
    const dbState = loadDb();
    const job = dbState.aiDrafts.find((d) => d.id === draftId);
    if (!job) {
      throw new AcademyNotFoundError(`AI Draft "${draftId}" not found.`);
    }
    job.status = decision;
    job.reviewedBy = actor.email || actor.uid;
    job.reviewedAt = new Date().toISOString();
    logAudit(dbState, actor, `ai_draft.${decision}`, 'academyAIJobs', draftId, `${decision.toUpperCase()} AI draft "${job.topic}"`);
    persistDb(dbState);
    return job;
  },

  getAdminOverview() {
    const dbState = loadDb();
    const courses = Object.values(dbState.coursesMap);
    const totalEnrollments = Object.values(dbState.enrollmentsMap).reduce((s, list) => s + list.length, 0);
    const totalAttempts = Object.values(dbState.attemptsMap).reduce((s, list) => s + list.length, 0);
    const totalPassedAttempts = Object.values(dbState.attemptsMap)
      .flat()
      .filter((a) => a.passed).length;
    const totalCertificates = Object.keys(dbState.certificatesMap).length;

    return {
      courses,
      resources: Object.values(dbState.resourcesMap),
      settings: dbState.settings,
      aiDrafts: dbState.aiDrafts,
      auditLogs: [...dbState.auditLogs].reverse().slice(0, 80),
      certificates: Object.values(dbState.certificatesMap),
      analytics: {
        totalCourses: courses.length,
        publishedCourses: courses.filter((c) => c.status === 'published').length,
        draftCourses: courses.filter((c) => c.status === 'draft').length,
        totalEnrollments,
        activeLearnersCount: Object.keys(dbState.progressMap).length,
        totalAssessmentsSubmitted: totalAttempts,
        assessmentPassRate: totalAttempts > 0 ? Math.round((totalPassedAttempts / totalAttempts) * 100) : 0,
        totalCertificatesIssued: totalCertificates,
        aiMentorQueriesCount: dbState.aiUsageLogs.filter((l) => l.action === 'mentor_chat').length,
      },
    };
  },
};

import { getAuth } from 'firebase/auth';
import type {
  AcademyAIDraftJob,
  AcademyAcademicLevel,
  AcademyAssessmentAttempt,
  AcademyAuditLog,
  AcademyBookmarkRecord,
  AcademyBootstrapPayload,
  AcademyCertificateRecord,
  AcademyCourse,
  AcademyDifficultyLabel,
  AcademyEnrollmentRecord,
  AcademyLessonNote,
  AcademyMentorMessage,
  AcademyResourceItem,
  AcademySavedRoadmap,
  AcademySettings,
  AcademyUserProgress,
  ResearchTypeTrack,
} from '../types/researchAcademy';

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const adminToken = localStorage.getItem('rxscholar_admin_session_token');
    if (adminToken) {
      headers.Authorization = `Bearer ${adminToken}`;
      return headers;
    }
    const auth = getAuth();
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    }
  } catch {
    // Fallback to anonymous header
  }
  return headers;
}

async function parseJsonOrThrow(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const researchAcademyService = {
  async fetchBootstrap(): Promise<AcademyBootstrapPayload> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/bootstrap', { headers });
    return parseJsonOrThrow(res);
  },

  async enrollCourse(courseId: string): Promise<AcademyEnrollmentRecord[]> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/enroll', {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId }),
    });
    const data = await parseJsonOrThrow(res);
    return data.enrollments || [];
  },

  async recordProgress(payload: {
    courseId: string;
    lessonId?: string;
    markComplete?: boolean;
    completed?: boolean;
    studyMinutesDelta?: number;
    projectTrackId?: string;
  }): Promise<AcademyUserProgress> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/progress', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow(res);
    return data.progress;
  },

  async toggleBookmark(payload: {
    itemType: AcademyBookmarkRecord['itemType'];
    itemId: string;
    title: string;
    subtitle?: string;
  }): Promise<{ bookmarked: boolean; bookmarks: AcademyBookmarkRecord[] }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/bookmarks/toggle', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  async saveLessonNote(courseId: string, lessonId: string, content: string): Promise<AcademyLessonNote[]> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/notes', {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId, lessonId, content }),
    });
    const data = await parseJsonOrThrow(res);
    return data.notes || [];
  },

  async saveRoadmap(payload: Partial<AcademySavedRoadmap> & { title: string; researchType: ResearchTypeTrack }): Promise<AcademySavedRoadmap[]> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/roadmaps', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow(res);
    return data.roadmaps || [];
  },

  async deleteRoadmap(roadmapId: string): Promise<AcademySavedRoadmap[]> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/academy/roadmaps/${encodeURIComponent(roadmapId)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await parseJsonOrThrow(res);
    return data.roadmaps || [];
  },

  async submitAssessment(
    courseId: string,
    answers: Record<string, unknown>,
    timeTakenSeconds: number
  ): Promise<{ attempt: AcademyAssessmentAttempt; attempts: AcademyAssessmentAttempt[] }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/assessments/submit', {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId, answers, timeTakenSeconds }),
    });
    return parseJsonOrThrow(res);
  },

  async issueCertificate(courseId: string, recipientName?: string): Promise<AcademyCertificateRecord> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/certificates/issue', {
      method: 'POST',
      headers,
      body: JSON.stringify({ courseId, recipientName }),
    });
    const data = await parseJsonOrThrow(res);
    return data.certificate;
  },

  async verifyCertificate(certificateId: string): Promise<{ verified: boolean; certificate: AcademyCertificateRecord }> {
    const res = await fetch(`/api/academy/certificates/verify/${encodeURIComponent(certificateId.trim())}`);
    return parseJsonOrThrow(res);
  },

  async exportProgressReport(): Promise<{ markdownReport: string; totalLessonsCompleted: number; totalStudyMinutes: number }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/analytics/export', { headers });
    return parseJsonOrThrow(res);
  },

  async askMentor(payload: {
    question: string;
    academicLevel: AcademyDifficultyLabel;
    courseId?: string;
    lessonId?: string;
    projectContext?: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  }): Promise<{
    answer: string;
    modelUsed: string;
    scientificBasis: string;
    followUpSuggestions: string[];
    disclaimer: string;
    history: AcademyMentorMessage[];
    remainingDailyAiQueries: number;
  }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/academy/mentor', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow(res);
  },

  // ---------------- ADMIN CMS APIs ----------------
  async fetchAdminOverview(): Promise<{
    courses: AcademyCourse[];
    resources: AcademyResourceItem[];
    settings: AcademySettings;
    aiDrafts: AcademyAIDraftJob[];
    auditLogs: AcademyAuditLog[];
    certificates: AcademyCertificateRecord[];
    analytics: Record<string, number>;
  }> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/academy/overview', { headers });
    return parseJsonOrThrow(res);
  },

  async saveAdminCourse(course: Partial<AcademyCourse>): Promise<AcademyCourse> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/academy/courses', {
      method: 'POST',
      headers,
      body: JSON.stringify(course),
    });
    const data = await parseJsonOrThrow(res);
    return data.course;
  },

  async deleteAdminCourse(courseId: string): Promise<void> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/academy/courses/${encodeURIComponent(courseId)}`, {
      method: 'DELETE',
      headers,
    });
    await parseJsonOrThrow(res);
  },

  async saveAdminResource(resource: Partial<AcademyResourceItem>): Promise<AcademyResourceItem> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/academy/resources', {
      method: 'POST',
      headers,
      body: JSON.stringify(resource),
    });
    const data = await parseJsonOrThrow(res);
    return data.resource;
  },

  async updateAdminSettings(settings: Partial<AcademySettings>): Promise<AcademySettings> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/academy/settings', {
      method: 'PUT',
      headers,
      body: JSON.stringify(settings),
    });
    const data = await parseJsonOrThrow(res);
    return data.settings;
  },

  async generateAdminDraft(payload: {
    draftType: AcademyAIDraftJob['draftType'];
    topic: string;
    specialty: string;
    level: AcademyAcademicLevel;
  }): Promise<AcademyAIDraftJob> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/academy/ai-generate', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await parseJsonOrThrow(res);
    return data.draft;
  },

  async reviewAdminDraft(draftId: string, decision: 'approved' | 'rejected'): Promise<AcademyAIDraftJob> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/academy/ai-drafts/${encodeURIComponent(draftId)}/review`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ decision }),
    });
    const data = await parseJsonOrThrow(res);
    return data.draft;
  },
};

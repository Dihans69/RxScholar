import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AcademyAccessError,
  AcademyNotFoundError,
  AcademyValidationError,
  ResearchAcademyRepository,
} from '../../src/server/researchAcademyRepository';
import { ACADEMY_COURSES } from '../../src/data/researchAcademyCourses';

const FREE_STUDENT = {
  uid: `test_free_student_${Date.now()}`,
  email: 'free.scholar@rxscholar.edu',
  displayName: 'Aarav Sharma',
  isAdmin: false,
  tier: 'free' as const,
};

const PREMIUM_SCHOLAR = {
  uid: `test_premium_scholar_${Date.now()}`,
  email: 'premium.scholar@rxscholar.edu',
  displayName: 'Priya Nair',
  isAdmin: false,
  tier: 'premium' as const,
};

const ADMIN_ACTOR = {
  uid: `test_admin_${Date.now()}`,
  email: 'admin@rxscholar.edu',
  displayName: 'Admin Curator',
  isAdmin: true,
  tier: 'research' as const,
};

describe('RxScholar AI Research Academy', () => {
  it('bootstraps 20 dashboard categories, 5-level courses, 17 roadmap steps, software tools & resources', async () => {
    const boot = await ResearchAcademyRepository.getBootstrap(FREE_STUDENT);
    expect(boot.categories).toHaveLength(20);
    expect(boot.roadmapTemplate).toHaveLength(17);
    expect(boot.courses.length).toBeGreaterThanOrEqual(8);
    expect(boot.softwareTools.length).toBeGreaterThanOrEqual(5);
    expect(boot.projectTracks.length).toBeGreaterThanOrEqual(6);
    expect(boot.resources.length).toBeGreaterThanOrEqual(4);
    expect(boot.settings.id).toBe('global');
  });

  it('enforces membership tiers on premium courses while allowing free courses', async () => {
    await expect(
      ResearchAcademyRepository.enrollCourse(FREE_STUDENT, 'course-drug-discovery')
    ).rejects.toThrowError(AcademyAccessError);

    const freeEnr = await ResearchAcademyRepository.enrollCourse(
      FREE_STUDENT,
      'course-research-fundamentals'
    );
    expect(freeEnr.some((e) => e.courseId === 'course-research-fundamentals')).toBe(true);

    const premEnr = await ResearchAcademyRepository.enrollCourse(
      PREMIUM_SCHOLAR,
      'course-drug-discovery'
    );
    expect(premEnr.some((e) => e.courseId === 'course-drug-discovery')).toBe(true);
  });

  it('tracks lesson progress, study minutes, bookmarks, personal notes, and custom roadmaps', () => {
    const prog1 = ResearchAcademyRepository.recordLessonActivity(FREE_STUDENT, {
      courseId: 'course-research-fundamentals',
      lessonId: 'les-fund-1-1',
      markComplete: true,
      studyMinutesDelta: 22,
    });
    expect(prog1.completedLessonIds).toContain('les-fund-1-1');
    expect(prog1.trackedMinutesByCourse['course-research-fundamentals']).toBeGreaterThanOrEqual(22);

    const bmRes = ResearchAcademyRepository.toggleBookmark(FREE_STUDENT, {
      itemType: 'course',
      itemId: 'course-research-fundamentals',
      title: 'Foundations of Pharmaceutical & Scientific Research',
    });
    expect(bmRes.bookmarked).toBe(true);

    const notes = ResearchAcademyRepository.saveLessonNote(FREE_STUDENT, {
      courseId: 'course-research-fundamentals',
      lessonId: 'les-fund-1-1',
      content: 'Always verify vehicle control and randomization statement in Pass 2.',
    });
    expect(notes.some((n) => n.lessonId === 'les-fund-1-1')).toBe(true);

    const savedList = ResearchAcademyRepository.saveRoadmap(FREE_STUDENT, {
      title: 'M.Pharm Lipid Nanoparticle Dissertation Plan',
      researchType: 'formulation',
      completedStepIds: ['step-01-topic', 'step-02-literature'],
      stepNotes: { 'step-01-topic': 'Focus on BCS Class II poorly soluble API' },
      customSteps: [{ id: 'cs-1', title: 'DSC excipient compatibility', notes: '', completed: false }],
    });
    expect(savedList.length).toBeGreaterThanOrEqual(1);
    const createdId = savedList[0].id;

    const afterDelete = ResearchAcademyRepository.deleteRoadmap(FREE_STUDENT, createdId);
    expect(afterDelete.some((r) => r.id === createdId)).toBe(false);
  });

  it('grades 6 assessment formats server-side and blocks certificates until completed & passed', async () => {
    const course = ACADEMY_COURSES.find((c) => c.id === 'course-research-fundamentals')!;
    const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));

    // Only 1 lesson completed & no assessment passed -> certificate MUST fail
    expect(() =>
      ResearchAcademyRepository.issueCertificate(FREE_STUDENT, {
        courseId: 'course-research-fundamentals',
        recipientName: 'Aarav Sharma',
      })
    ).toThrowError(AcademyAccessError);

    // Complete all lessons in course-research-fundamentals
    for (const lid of lessonIds) {
      ResearchAcademyRepository.recordLessonActivity(FREE_STUDENT, {
        courseId: 'course-research-fundamentals',
        lessonId: lid,
        markComplete: true,
        studyMinutesDelta: 10,
      });
    }

    // Submit failing answers first -> verify weakTopics populated and certificate still denied
    const failRes = ResearchAcademyRepository.submitAssessment(FREE_STUDENT, {
      courseId: 'course-research-fundamentals',
      answers: {},
      timeTakenSeconds: 45,
    });
    expect(failRes.attempt.passed).toBe(false);
    expect(failRes.attempt.weakTopics.length).toBeGreaterThan(0);

    expect(() =>
      ResearchAcademyRepository.issueCertificate(FREE_STUDENT, {
        courseId: 'course-research-fundamentals',
        recipientName: 'Aarav Sharma',
      })
    ).toThrowError(AcademyAccessError);

    // Build correct answers map dynamically across all formats in course
    const questions = course.modules.flatMap((m) => m.lessons.flatMap((l) => l.quizQuestions));
    const passingAnswers: Record<string, unknown> = {};
    for (const q of questions) {
      if (q.format === 'mcq' || q.format === 'true-false' || q.format === 'case-based') {
        passingAnswers[q.id] = q.correctIndices?.[0] ?? 0;
      } else if (q.format === 'multi-select') {
        passingAnswers[q.id] = q.correctIndices ?? [];
      } else if (q.format === 'match') {
        const pairObj: Record<string, string> = {};
        (q.matchPairs || []).forEach((p) => {
          pairObj[p.left] = p.right;
        });
        passingAnswers[q.id] = pairObj;
      } else if (q.format === 'short-answer') {
        const kws = (q.expectedKeywords || []).join(' ');
        passingAnswers[q.id] = `Structured scientific answer demonstrating ${kws} with clear justification.`;
      }
    }

    const passRes = ResearchAcademyRepository.submitAssessment(FREE_STUDENT, {
      courseId: 'course-research-fundamentals',
      answers: passingAnswers,
      timeTakenSeconds: 180,
    });
    expect(passRes.attempt.passed).toBe(true);
    expect(passRes.attempt.percentage).toBe(100);

    // Now certificate issuance succeeds & public verification works
    const cert = ResearchAcademyRepository.issueCertificate(FREE_STUDENT, {
      courseId: 'course-research-fundamentals',
      recipientName: 'Aarav Sharma',
    });
    expect(cert.certificateId).toMatch(/^RXA-CERT-\d{4}-/);
    expect(cert.status).toBe('valid');
    expect(cert.disclaimer.toLowerCase()).toContain('does not confer');

    const verified = ResearchAcademyRepository.verifyCertificate(cert.certificateId);
    expect(verified.certificateId).toBe(cert.certificateId);
    expect(verified.recipientName).toBe('Aarav Sharma');

    expect(() =>
      ResearchAcademyRepository.verifyCertificate('RXA-CERT-0000-NONEXISTENT')
    ).toThrowError(AcademyNotFoundError);

    const report = ResearchAcademyRepository.exportUserProgressSummary(FREE_STUDENT);
    expect(report.totalLessonsCompleted).toBeGreaterThanOrEqual(lessonIds.length);
    expect(report.certificatesCount).toBeGreaterThanOrEqual(1);
    expect(report.markdownReport).toContain('RxScholar Research Academy');
  });

  it('supports Admin CMS CRUD, draft-first AI queue, settings updates, and audit logs', () => {
    const created = ResearchAcademyRepository.upsertCourse(
      {
        title: 'Test Polymeric Micelles Workshop',
        subtitle: 'Draft workshop for testing',
        specialtyTrack: 'Nanotechnology & Cancer Nanomedicine',
        level: 'level-4-computational-data',
        requiredTier: 'free',
        status: 'draft',
      },
      ADMIN_ACTOR
    );
    expect(created.id).toBeTruthy();
    expect(created.status).toBe('draft');

    // Invalid short title rejected
    expect(() =>
      ResearchAcademyRepository.upsertCourse({ title: 'ab' }, ADMIN_ACTOR)
    ).toThrowError(AcademyValidationError);

    const draft = ResearchAcademyRepository.saveAIDraft(
      {
        createdBy: ADMIN_ACTOR.uid,
        draftType: 'course-outline',
        topic: 'Liposomal Doxorubicin Scale-Up',
        specialty: 'Nanotechnology & Cancer Nanomedicine',
        level: 'level-4-computational-data',
        generatedContent: { title: 'Liposomal Scale-Up', modules: [] },
      },
      ADMIN_ACTOR
    );
    expect(draft.status).toBe('draft');

    const reviewed = ResearchAcademyRepository.reviewAIDraft(draft.id, 'approved', ADMIN_ACTOR);
    expect(reviewed.status).toBe('approved');

    const prevSettings = ResearchAcademyRepository.getSettings();
    const updatedSettings = ResearchAcademyRepository.updateSettings(
      { defaultAiModel: prevSettings.defaultAiModel },
      ADMIN_ACTOR
    );
    expect(updatedSettings.id).toBe('global');

    ResearchAcademyRepository.deleteCourse(created.id, ADMIN_ACTOR);
    const overview = ResearchAcademyRepository.getAdminOverview();
    expect(overview.auditLogs.length).toBeGreaterThan(0);
    expect(overview.courses.some((c) => c.id === created.id)).toBe(false);
  });

  it('contains zero hardcoded Gemini API keys or fabricated DOIs/PMIDs in Academy source files', () => {
    const coursesFile = fs.readFileSync(
      path.join(process.cwd(), 'src', 'data', 'researchAcademyCourses.ts'),
      'utf8'
    );
    expect(coursesFile).not.toMatch(/10\.1000\//);
    expect(coursesFile).not.toMatch(/PMID:\s*12345/);

    const serviceFile = fs.readFileSync(
      path.join(process.cwd(), 'src', 'services', 'researchAcademyService.ts'),
      'utf8'
    );
    expect(serviceFile).not.toMatch(/AIzaSy/);
  });
});

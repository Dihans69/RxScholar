import { describe, it, expect } from 'vitest';
import {
  PharmacyNotesRepository,
  PharmacyQuotaError,
  PharmacyAccessError,
  type PharmacyActor,
} from '../../src/server/pharmacyNotesRepository';
import {
  PharmacyNotesEngine,
  detectAdaptiveTopicProfile,
} from '../../src/server/pharmacyNotesEngine';
import { DEFAULT_PHARMACY_AI_SETTINGS } from '../../src/data/pharmacySyllabusData';
import type { GeneratedPharmacyNote, PharmacyFlashcard, PharmacyQuizSet } from '../../src/types/pharmacyNotesTypes';

const studentA: PharmacyActor = {
  uid: `student_test_a_${Date.now()}`,
  email: 'student.a@rxscholar.edu',
  isAdmin: false,
};

const studentB: PharmacyActor = {
  uid: `student_test_b_${Date.now()}`,
  email: 'student.b@rxscholar.edu',
  isAdmin: false,
};

const adminActor: PharmacyActor = {
  uid: 'admin_test_super',
  email: 'admin@rxscholar.edu',
  isAdmin: true,
};

describe('RxScholar AI Pharmacy Notes Studio — End-to-End Backend & Security Suite', () => {
  it('enforces NO deprecated AI models in Admin settings baseline', () => {
    expect(DEFAULT_PHARMACY_AI_SETTINGS.activeModel).not.toMatch(/gemini-1\.5|gemini-2\.0/);
    expect(DEFAULT_PHARMACY_AI_SETTINGS.fallbackModel).not.toMatch(/gemini-1\.5|gemini-2\.0/);
    const settings = PharmacyNotesRepository.getAISettings();
    expect(settings.models.some((m) => /gemini-1\.5|gemini-2\.0/.test(m.modelId))).toBe(false);
  });

  it('dynamically manages academic catalog, templates, prompt versions, and 1-click rollback', () => {
    const courseId = `course_vitest_${Date.now()}`;
    const catalog = PharmacyNotesRepository.upsertCatalogItem('courses', {
      id: courseId,
      name: 'M.Pharm Regulatory Affairs (Test)',
      shortCode: 'MRA',
      level: 'postgraduate',
      durationYears: 2,
      description: 'Test postgraduate track',
      category: 'Pharmaceutical Sciences',
      enabled: true,
    });
    expect(catalog.courses.some((c) => c.id === courseId)).toBe(true);

    const tmplId = `tmpl_vitest_${Date.now()}`;
    const savedTmpl = PharmacyNotesRepository.upsertTemplate(
      {
        id: tmplId,
        name: 'Vitest Instrument Template',
        noteType: 'practical-lab',
        defaultExplanationLevel: 'detailed-scientific',
        defaultLengthWords: 900,
        enabled: true,
      },
      adminActor.uid
    );
    expect(savedTmpl.id).toBe(tmplId);

    const dup = PharmacyNotesRepository.duplicateTemplate(tmplId, adminActor.uid);
    expect(dup.id).not.toBe(tmplId);
    expect(dup.name).toContain('(Copy)');

    // Prompt versioning + rollback
    const promptId = `prompt_vitest_${Date.now()}`;
    const p1 = PharmacyNotesRepository.upsertPrompt(
      {
        id: promptId,
        name: 'Test Pharmacology Prompt',
        featureKey: 'note_generation',
        systemInstruction: 'V1 System Prompt',
        userPromptTemplate: 'Explain {{topicName}} clearly',
        changeNote: 'Initial v1',
      },
      adminActor.uid
    );
    expect(p1.currentVersion).toBe(1);

    const p2 = PharmacyNotesRepository.upsertPrompt(
      {
        id: promptId,
        systemInstruction: 'V2 Updated System Prompt',
        changeNote: 'Updated to v2',
      },
      adminActor.uid
    );
    expect(p2.currentVersion).toBe(2);

    const versions = PharmacyNotesRepository.getPromptVersions(promptId);
    expect(versions.length).toBeGreaterThanOrEqual(2);

    const rolled = PharmacyNotesRepository.rollbackPromptVersion(promptId, 1, adminActor.uid);
    expect(rolled.systemInstruction).toBe('V1 System Prompt');
    expect(rolled.currentVersion).toBe(3);

    // Cleanup catalog & template
    PharmacyNotesRepository.deleteCatalogItem('courses', courseId);
    PharmacyNotesRepository.deleteTemplate(tmplId);
    PharmacyNotesRepository.deleteTemplate(dup.id);
  });

  it('isolates private notes, transitions ai-generated -> hybrid-edited on student edits, and supports version restore', () => {
    const created = PharmacyNotesRepository.createNote(
      {
        id: `note_vitest_${Date.now()}`,
        ownerId: studentA.uid,
        userId: studentA.uid,
        originType: 'ai-generated',
        publicationStatus: 'private',
        title: 'Tablet Film Coating Defects & Solutions',
        courseId: 'course-bpharm',
        courseName: 'B.Pharm',
        academicLevel: 'undergraduate',
        universityBoardId: 'board-pci',
        universityBoardName: 'PCI',
        regulationId: 'reg-pci',
        regulationName: 'PCI Uniform',
        semesterName: 'Semester 5',
        subjectName: 'Industrial Pharmacy I',
        subjectCode: 'BP502T',
        topicName: 'Tablet Coating',
        selectedTopics: ['Tablet Coating'],
        scope: 'topic',
        detailLevel: 'detailed-notes',
        englishLevel: 'standard',
        includedSections: ['definition', 'mechanism'],
        visualOptions: ['tables'],
        sections: [
          {
            id: 'sec_1',
            type: 'definition',
            title: '1. Film Coating Definition',
            content: 'Film coating applies a thin polymer layer (20–100 µm) onto compressed tablets.',
            isAiGenerated: true,
          },
        ],
        tables: [
          {
            id: 'tbl_1',
            tableNumber: 'Table 1',
            title: 'Coating Defects Matrix',
            headers: ['Defect', 'Cause', 'Remedy'],
            rows: [['Picking', 'Over-wetting', 'Increase drying air temperature']],
          },
        ],
        rawMarkdown: '',
        userPersonalNotes: '',
        scientificStructures: [],
        verifiedSources: [],
        informationSourcesAudit: [],
        qualityAudit: {
          hasMissingSections: false,
          repetitiveScore: 0,
          complexityFit: 'B.Pharm',
          unsupportedClaimsCount: 0,
          passedChecks: true,
          auditNotes: [],
        },
        relatedSyllabus: {
          relatedTopics: [],
          recommendedNotes: [],
          relatedResearchTopics: [],
          relatedCompoundNames: [],
        },
        wordCount: 15,
        estimatedReadingMinutes: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      studentA
    );

    // Other student cannot read or modify private note
    expect(() => PharmacyNotesRepository.getNoteForUser(created.id, studentB)).toThrow(
      PharmacyAccessError
    );

    // Student A edits section -> origin automatically transitions to hybrid-edited
    const edited = PharmacyNotesRepository.updateNote(
      created.id,
      {
        sections: [
          {
            id: 'sec_1',
            type: 'definition',
            title: '1. Film Coating Definition',
            content: 'Film coating uses HPMC polymers with plasticizers like PEG 400.',
            isAiGenerated: true,
            userModified: true,
          },
        ],
      },
      studentA,
      'Student HPMC edit'
    );
    expect(edited.originType).toBe('hybrid-edited');
    expect(edited.revisionNumber).toBe(2);

    const restored = PharmacyNotesRepository.restoreNoteVersion(created.id, 1, studentA);
    expect(restored.sections[0].content).toContain('20–100 µm');

    PharmacyNotesRepository.deleteNote(created.id, studentA);
  });

  it('persists resumable generation job state when sections pause/fail', () => {
    const job = PharmacyNotesRepository.saveAIJob({
      id: `job_vitest_${Date.now()}`,
      ownerId: studentA.uid,
      noteId: `note_partial_${Date.now()}`,
      status: 'paused',
      request: {
        courseId: 'course-bpharm',
        courseName: 'B.Pharm',
        academicLevel: 'undergraduate',
        universityBoardId: 'board-pci',
        universityBoardName: 'PCI',
        regulationId: 'reg-pci',
        regulationName: 'PCI',
        semesterId: 'sem-bp-4',
        semesterName: 'Sem 4',
        subjectId: 'subj-bp404t',
        subjectName: 'Pharmacology I',
        subjectCode: 'BP404T',
        topicName: 'Cholinergic Agonists',
        scope: 'topic',
        detailLevel: 'detailed-notes',
        englishLevel: 'standard',
        includedSections: ['definition', 'mechanism'],
        visualOptions: ['diagrams'],
      },
      plannedSections: [
        { type: 'definition', title: '1. Definition' },
        { type: 'mechanism', title: '2. Mechanism' },
      ],
      completedSections: [
        { id: 'sec-1', type: 'definition', title: '1. Definition', content: 'Preserved section 1', isAiGenerated: true },
      ],
      currentSectionIndex: 1,
      totalSections: 2,
      progressPercent: 50,
      retryCount: 1,
      lastError: 'Simulated transient timeout at section 2',
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const fetched = PharmacyNotesRepository.getAIJob(job.id, studentA);
    expect(fetched.status).toBe('paused');
    expect(fetched.completedSections.length).toBe(1);
    expect(fetched.currentSectionIndex).toBe(1);
    expect(() => PharmacyNotesRepository.getAIJob(job.id, studentB)).toThrow(PharmacyAccessError);
  });

  it('grades 9-format quizzes accurately, computes real weak topics, and applies Admin-configured SM-2 intervals', () => {
    const quiz: PharmacyQuizSet = {
      id: `quiz_vitest_${Date.now()}`,
      ownerId: studentA.uid,
      title: 'HPLC & Clearance Practice Quiz',
      subjectName: 'Pharmaceutical Analysis',
      topicName: 'HPLC Validation',
      academicLevel: 'undergraduate',
      sourceLabel: 'AI-Generated Practice Questions (Study Aid)',
      aiGeneratedPracticeOnly: true,
      createdAt: new Date().toISOString(),
      questions: [
        {
          id: 'q1',
          format: 'mcq',
          question: 'Minimum baseline resolution Rs in USP HPLC?',
          options: [
            { id: 'A', text: '0.5' },
            { id: 'B', text: '1.5' },
          ],
          correctAnswer: 'B',
          explanation: 'USP <621> mandates Rs >= 1.5.',
          difficulty: 'Medium',
          topic: 'Resolution Factor',
          aiGeneratedPracticeOnly: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'q2',
          format: 'numerical',
          question: 'Calculate half-life t1/2 if k = 0.3465 hr^-1',
          correctAnswer: '2.0',
          units: 'hours',
          explanation: 't1/2 = 0.693 / 0.3465 = 2.0 hours',
          difficulty: 'Medium',
          topic: 'Elimination Half-Life',
          aiGeneratedPracticeOnly: true,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    PharmacyNotesRepository.saveQuizSet(quiz);
    const attempt = PharmacyNotesRepository.submitQuizAttempt(
      quiz.id,
      [
        { questionId: 'q1', userAnswer: 'B' },
        { questionId: 'q2', userAnswer: '5.5' },
      ],
      45,
      studentA
    );
    expect(attempt.correctCount).toBe(1);
    expect(attempt.scorePercent).toBe(50);
    expect(attempt.weakTopics).toContain('Elimination Half-Life');

    // SM-2 flashcards governed by Admin settings
    const settings = PharmacyNotesRepository.getAISettings();
    const card: PharmacyFlashcard = {
      id: `fc_vitest_${Date.now()}`,
      ownerId: studentA.uid,
      subjectName: 'Pharmacology',
      topicName: 'Cholinergic Drugs',
      front: 'Antidote for organophosphate poisoning?',
      back: 'Atropine + Pralidoxime (2-PAM)',
      difficulty: 'Medium',
      isKnown: false,
      isDifficult: false,
      isSaved: true,
      easeFactor: settings.spacedRepetition.defaultEaseFactor,
      intervalDays: 0,
      repetitions: 0,
      masteryLevel: 0,
      nextReviewDate: new Date().toISOString(),
      reviewCount: 0,
      correctCount: 0,
      reviewHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    PharmacyNotesRepository.saveFlashcards([card]);

    const r1 = PharmacyNotesRepository.reviewFlashcard(card.id, 'good', studentA);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(settings.spacedRepetition.firstIntervalDays);

    const r2 = PharmacyNotesRepository.reviewFlashcard(card.id, 'good', studentA);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(settings.spacedRepetition.secondIntervalDays);

    const rFail = PharmacyNotesRepository.reviewFlashcard(card.id, 'again', studentA);
    expect(rFail.repetitions).toBe(0);
    expect(rFail.intervalDays).toBe(1);
  });

  it('enforces custom user syllabus upload quotas cleanly', () => {
    PharmacyNotesRepository.updateMembershipLimit('free', { maxUserSyllabi: 1 });
    const syl1 = PharmacyNotesRepository.saveUserSyllabus(
      {
        title: 'My Sem 4 Syllabus',
        courseName: 'B.Pharm',
        academicLevel: 'undergraduate',
        institutionName: 'Test Pharmacy Institute',
        academicSession: '2025-26',
        semesterOrYear: 'Sem 4',
        sourceType: 'manual',
        subjects: [],
        origin: 'user-uploaded',
        topicStatuses: {},
        generatedNoteIds: [],
      },
      studentB
    );
    expect(syl1.id).toBeTruthy();

    expect(() =>
      PharmacyNotesRepository.saveUserSyllabus(
        {
          title: 'Second Syllabus',
          courseName: 'B.Pharm',
          academicLevel: 'undergraduate',
          institutionName: 'Test Pharmacy Institute',
          academicSession: '2025-26',
          semesterOrYear: 'Sem 5',
          sourceType: 'manual',
          subjects: [],
          origin: 'user-uploaded',
          topicStatuses: {},
          generatedNoteIds: [],
        },
        studentB
      )
    ).toThrow(PharmacyQuotaError);

    PharmacyNotesRepository.updateMembershipLimit('free', { maxUserSyllabi: 5 });
    PharmacyNotesRepository.deleteUserSyllabus(syl1.id, studentB);
  });

  it('detects adaptive profiles, executes scientific quality audit, handles feedback reports, and exports real DOCX buffers', async () => {
    expect(detectAdaptiveTopicProfile('Tablet Compression Machine & Defects')).toBe('tablet-formulation');
    expect(detectAdaptiveTopicProfile('RP-HPLC Method Validation ICH Q2')).toBe('analytical-instrument');
    expect(detectAdaptiveTopicProfile('Liposomal Targeted Drug Delivery Systems')).toBe('pharmaceutics-research');

    const sampleNote = PharmacyNotesRepository.listNotesForUser(adminActor)[0] as GeneratedPharmacyNote;
    expect(sampleNote).toBeTruthy();

    const audit = await PharmacyNotesEngine.auditNoteQuality(sampleNote, adminActor);
    expect(audit.disclaimerNotice).toContain('Educational Notice');
    expect(audit.relevanceScore).toBeGreaterThan(50);

    const exported = await PharmacyNotesEngine.exportPharmacyNote(sampleNote, 'docx');
    expect(exported.fileName.endsWith('.docx')).toBe(true);
    expect(exported.contentBase64).toBeTruthy();
    const buf = Buffer.from(exported.contentBase64!, 'base64');
    expect(buf.subarray(0, 2).toString('utf8')).toBe('PK'); // Valid OOXML ZIP header

    const rep = PharmacyNotesRepository.submitFeedbackReport(
      {
        noteId: sampleNote.id,
        noteTitle: sampleNote.title,
        reason: 'missing-citation',
        details: 'Please attach latest IP monograph edition.',
      },
      studentA
    );
    expect(rep.status).toBe('open');
    const resolved = PharmacyNotesRepository.updateFeedbackReport(rep.id, {
      status: 'resolved',
      adminNotes: 'Verified against IP 2022.',
    });
    expect(resolved.status).toBe('resolved');
  });
});

import { randomUUID } from 'node:crypto';
import { IntegrationConfigService } from './integrationConfigService';
import {
  ResearchAcademyRepository,
  AcademyValidationError,
  type AcademyActor,
} from './researchAcademyRepository';
import type {
  AcademyAcademicLevel,
  AcademyAIDraftJob,
  AcademyDifficultyLabel,
  AcademyMentorMessage,
} from '../types/researchAcademy';

export interface AcademyMentorRequest {
  question: string;
  academicLevel?: AcademyDifficultyLabel;
  courseId?: string;
  lessonId?: string;
  projectContext?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

export interface AcademyMentorResponse {
  answer: string;
  modelUsed: string;
  scientificBasis: string;
  followUpSuggestions: string[];
  disclaimer: string;
  history: AcademyMentorMessage[];
  remainingDailyAiQueries: number;
}

export interface AcademyAdminDraftRequest {
  draftType: AcademyAIDraftJob['draftType'];
  topic: string;
  specialty: string;
  level: AcademyAcademicLevel;
}

async function runGeminiTextPrompt(model: string, prompt: string, systemInstruction: string): Promise<string> {
  const ai = IntegrationConfigService.getGeminiClient() as any;

  // Prefer modern Interactions API per @google/genai 3.x SDK
  if (ai?.interactions && typeof ai.interactions.create === 'function') {
    const interaction = await ai.interactions.create({
      model,
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: {
        temperature: 0.25,
        max_output_tokens: 1600,
      },
    });
    const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
    const textPart = outputs.find((o: any) => o?.type === 'text' && typeof o?.text === 'string');
    if (textPart?.text?.trim()) {
      return textPart.text.trim();
    }
    if (typeof interaction?.text === 'string' && interaction.text.trim()) {
      return interaction.text.trim();
    }
  }

  // Fallback to generateContent if interactions output was non-text
  const res = await ai.models.generateContent({
    model,
    contents: `${systemInstruction}\n\n${prompt}`,
    config: {
      temperature: 0.25,
      maxOutputTokens: 1600,
    },
  });
  return String(res?.text || '').trim();
}

export const ResearchAcademyAIService = {
  async answerMentorQuestion(
    payload: AcademyMentorRequest,
    actor: AcademyActor
  ): Promise<AcademyMentorResponse> {
    const question = String(payload.question || '').trim();
    if (question.length < 3 || question.length > 3000) {
      throw new AcademyValidationError('Please enter a research question between 3 and 3000 characters.');
    }

    const settings = ResearchAcademyRepository.getSettings();
    const model = settings.defaultAiModel || 'gemini-4-hydrogen';
    const academicLevel: AcademyDifficultyLabel = payload.academicLevel || 'Undergraduate';

    await ResearchAcademyRepository.checkAndLogAiQuery(actor, payload.courseId, 'mentor_chat', model);

    let courseContext: Record<string, unknown> | null = null;
    if (payload.courseId) {
      try {
        const course = ResearchAcademyRepository.getCourse(payload.courseId, {
          includeUnpublished: Boolean(actor.isAdmin),
        });
        let activeLesson = null;
        if (payload.lessonId) {
          for (const mod of course.modules) {
            const found = mod.lessons.find((l) => l.id === payload.lessonId);
            if (found) {
              activeLesson = {
                title: found.title,
                objectives: found.learningObjectives,
                chapters: found.chapters.map((c) => `${c.heading}: ${c.body.slice(0, 350)}`),
                references: found.references.map((r) => r.citation),
              };
              break;
            }
          }
        }
        courseContext = {
          courseTitle: course.title,
          specialtyTrack: course.specialtyTrack,
          level: course.level,
          activeLesson,
        };
      } catch {
        courseContext = null;
      }
    }

    const depthInstruction =
      academicLevel === 'Simple explanation'
        ? 'Use crystal-clear everyday scientific intuition, plain definitions, and step-by-step analogies without heavy jargon.'
        : academicLevel === 'Undergraduate'
        ? 'Target B.Pharm/D.Pharm level: clear mechanisms, standard pharmacopoeial/methodological terms, study controls, and practical steps.'
        : academicLevel === 'Postgraduate'
        ? 'Target M.Pharm/Pharm.D level: include experimental design matrices (DoE/ICH guidelines), statistical assumptions, and mechanistic trade-offs.'
        : 'Target PhD/Postdoctoral level: include rigorous methodological pitfalls, validation boundaries, translational constraints, and bias/confounding audits.';

    const recentHistory = (payload.history || [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Scholar' : 'Mentor'}: ${m.text}`)
      .join('\n');

    const prompt = [
      `Requested Explanation Depth: ${academicLevel} (${depthInstruction})`,
      courseContext ? `Active Academy Course Context:\n${JSON.stringify(courseContext, null, 2)}` : '',
      payload.projectContext ? `Learner Project Context:\n${payload.projectContext.slice(0, 1500)}` : '',
      recentHistory ? `Recent Conversation:\n${recentHistory}` : '',
      `Scholar Question:\n${question}`,
      `Structure your response clearly with:`,
      `1. Direct Answer (adapted to ${academicLevel})`,
      `2. Epistemic Distinction: clearly label Established Scientific Knowledge vs Testable Research Hypotheses vs Educational Simplifications`,
      `3. Practical Next Checkpoints (2–3 concrete research steps)`,
      `4. Never fabricate DOIs, PMIDs, journal citations, or experimental results.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const systemInstruction = `${settings.mentorSystemPrompt}\nAlways remain scientifically responsible and never claim simulated/in-silico outputs confirm biological or clinical efficacy.`;

    const answer = await runGeminiTextPrompt(model, prompt, systemInstruction);
    if (!answer) {
      throw new Error('Gemini returned an empty response for the Research Academy Mentor.');
    }

    const now = new Date().toISOString();
    const userMsg: AcademyMentorMessage = {
      id: `msg_${randomUUID().slice(0, 10)}`,
      role: 'user',
      text: question,
      academicLevel,
      courseId: payload.courseId,
      lessonId: payload.lessonId,
      createdAt: now,
    };
    const scientificBasis = courseContext
      ? 'Grounded in RxScholar Academy Curriculum + Gemini Synthesis'
      : 'General Pharmaceutical Research Knowledge + Gemini Synthesis';

    const assistantMsg: AcademyMentorMessage = {
      id: `msg_${randomUUID().slice(0, 10)}`,
      role: 'assistant',
      text: answer,
      academicLevel,
      courseId: payload.courseId,
      lessonId: payload.lessonId,
      scientificBasis,
      createdAt: new Date().toISOString(),
    };

    const history = ResearchAcademyRepository.appendMentorMessages(actor, userMsg, assistantMsg);
    const tier = await ResearchAcademyRepository.resolveActorTier(actor);
    const remainingDailyAiQueries = ResearchAcademyRepository.getRemainingDailyAiQueries(actor, tier);

    return {
      answer,
      modelUsed: model,
      scientificBasis,
      followUpSuggestions: [
        'Which negative, vehicle, and positive controls should I include to validate this?',
        'What are the top methodological pitfalls or statistical assumptions to verify here?',
      ],
      disclaimer:
        'Educational research mentorship powered by Gemini. Always verify primary regulatory guidelines (ICH/USP/OECD/PRISMA) and institutional ethics protocols before laboratory or clinical execution.',
      history,
      remainingDailyAiQueries,
    };
  },

  async generateAdminDraft(
    payload: AcademyAdminDraftRequest,
    actor: AcademyActor
  ): Promise<AcademyAIDraftJob> {
    const topic = String(payload.topic || '').trim();
    const specialty = String(payload.specialty || 'Pharmaceutics & Formulation').trim();
    if (topic.length < 3 || topic.length > 300) {
      throw new AcademyValidationError('Topic must be between 3 and 300 characters.');
    }

    const settings = ResearchAcademyRepository.getSettings();
    const model = settings.defaultAiModel || 'gemini-4-hydrogen';

    const actionMap: Record<AcademyAIDraftJob['draftType'], 'admin_outline_draft' | 'admin_lesson_draft' | 'admin_quiz_draft'> = {
      'course-outline': 'admin_outline_draft',
      'lesson-draft': 'admin_lesson_draft',
      'practical-tutorial': 'admin_lesson_draft',
      'mcq-set': 'admin_quiz_draft',
      'viva-questions': 'admin_quiz_draft',
    };

    await ResearchAcademyRepository.checkAndLogAiQuery(actor, undefined, actionMap[payload.draftType], model);

    const prompt = [
      `Generate a structured JSON draft for an RxScholar Research Academy "${payload.draftType}".`,
      `Topic: "${topic}"`,
      `Specialty Track: "${specialty}"`,
      `Academic Level: "${payload.level}"`,
      `CRITICAL INTEGRITY RULES:`,
      `- Output valid JSON ONLY (no markdown code fences).`,
      `- Do NOT fabricate DOIs, PMIDs, page numbers, or synthetic lab measurements.`,
      `- For references, cite only verifiable textbook/guideline names (e.g., ICH Q8, USP, PRISMA 2020) or leave "[Verify Primary Citation]" where an author reference must be confirmed by an educator.`,
      payload.draftType === 'mcq-set'
        ? `Return JSON: { "questions": [{ "prompt": "...", "options": ["A","B","C","D"], "correctIndex": 0, "explanation": "...", "topicTag": "..." }] }`
        : payload.draftType === 'viva-questions'
        ? `Return JSON: { "vivaQuestions": [{ "question": "...", "keyExpectedPoints": ["..."], "commonStudentMistake": "..." }] }`
        : `Return JSON: { "title": "...", "subtitle": "...", "learningOutcomes": ["..."], "modules": [{ "title": "...", "lessons": [{ "title": "...", "durationMinutes": 35, "chapters": [{ "heading": "...", "body": "...", "keyTakeaway": "..." }], "practicalExercise": "..." }] }], "suggestedReferences": ["..."] }`,
    ].join('\n');

    const rawText = await runGeminiTextPrompt(
      model,
      prompt,
      'You are an academic curriculum author creating structured research drafts that require human educator verification before publishing.'
    );

    let generatedContent: Record<string, unknown>;
    try {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      generatedContent = JSON.parse(cleaned);
    } catch {
      generatedContent = { rawDraftText: rawText };
    }

    return ResearchAcademyRepository.saveAIDraft(
      {
        createdBy: actor.email || actor.uid,
        draftType: payload.draftType,
        topic,
        specialty,
        level: payload.level,
        generatedContent,
      },
      actor
    );
  },
};

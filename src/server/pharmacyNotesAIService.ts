import type {
  GeneratedPharmacyNote,
  NoteGenerationRequest,
} from '../types/pharmacyNotesTypes';
import { PharmacyNotesEngine } from './pharmacyNotesEngine';
import { type PharmacyActor } from './pharmacyNotesRepository';

/**
 * Legacy compatibility facade preserving existing `/api/notes/*` callers
 * while delegating directly to the production `PharmacyNotesEngine` without mock fallbacks.
 */
export class PharmacyNotesAIService {
  private static instance: PharmacyNotesAIService;

  private constructor() {}

  public static getInstance(): PharmacyNotesAIService {
    if (!PharmacyNotesAIService.instance) {
      PharmacyNotesAIService.instance = new PharmacyNotesAIService();
    }
    return PharmacyNotesAIService.instance;
  }

  public async generatePharmacyNote(
    req: NoteGenerationRequest,
    actor: PharmacyActor = { uid: 'legacy-api-user', isAdmin: false }
  ): Promise<GeneratedPharmacyNote> {
    const result = await PharmacyNotesEngine.startGenerationJob(req, actor);
    return result.note;
  }

  public async transformNote(
    params: {
      action: 'simplify' | 'expand' | 'summary' | 'mcqs' | 'flashcards' | 'presentation' | 'regenerate-section';
      noteContent: string;
      sectionType?: string;
      targetLevel?: string;
      topicName?: string;
      subjectName?: string;
    },
    actor: PharmacyActor = { uid: 'legacy-api-user', isAdmin: false }
  ): Promise<{ resultText: string; structuredData?: any }> {
    const topicName = params.topicName || 'Pharmacy Study Topic';
    const subjectName = params.subjectName || 'Pharmaceutical Sciences';

    if (params.action === 'simplify') {
      const res = await PharmacyNotesEngine.runInlineAIAction(
        {
          action: 'explain-beginner',
          selectedText: params.noteContent,
          topicName,
          subjectName,
          academicLevel: 'undergraduate',
        },
        actor
      );
      return { resultText: res.markdown };
    }

    if (params.action === 'expand') {
      const res = await PharmacyNotesEngine.runInlineAIAction(
        {
          action: 'deep-explanation',
          selectedText: params.noteContent,
          topicName,
          subjectName,
          academicLevel: 'postgraduate',
        },
        actor
      );
      return { resultText: res.markdown };
    }

    if (params.action === 'summary') {
      const res = await PharmacyNotesEngine.runStudyTool(
        {
          toolType: 'summarizer',
          topicName,
          subjectName,
          academicLevel: 'undergraduate',
          noteContext: params.noteContent,
        },
        actor
      );
      return { resultText: res.markdown, structuredData: res.items };
    }

    if (params.action === 'mcqs') {
      const quiz = await PharmacyNotesEngine.generateQuestionsSet(
        {
          topicName,
          subjectName,
          academicLevel: 'undergraduate',
          formats: ['mcq'],
          count: 5,
          difficulty: 'Medium',
          context: params.noteContent,
        },
        actor
      );
      return {
        resultText: `Generated ${quiz.questions.length} practice MCQs.`,
        structuredData: {
          mcqs: quiz.questions.map((q) => ({
            question: q.question,
            options: q.options || [],
            correctOptionId: q.correctAnswer,
            explanation: q.explanation,
          })),
        },
      };
    }

    if (params.action === 'flashcards') {
      const cards = await PharmacyNotesEngine.generateFlashcardsDeck(
        {
          topicName,
          subjectName,
          count: 6,
          context: params.noteContent,
        },
        actor
      );
      return {
        resultText: `Generated ${cards.length} flashcards.`,
        structuredData: {
          flashcards: cards.map((c) => ({
            front: c.front,
            back: c.back,
            category: c.subjectName,
          })),
        },
      };
    }

    const res = await PharmacyNotesEngine.runInlineAIAction(
      {
        action: 'step-by-step',
        selectedText: params.noteContent,
        question: `Transform as ${params.action}${params.sectionType ? ` for section ${params.sectionType}` : ''}`,
        topicName,
        subjectName,
        academicLevel: 'undergraduate',
      },
      actor
    );
    return { resultText: res.markdown };
  }
}

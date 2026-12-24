import React, { useEffect, useState } from 'react';
import { AcademyProject, ResearchStageTutorial } from '../../types';
import type {
  AcademyCourse,
  AcademyDifficultyLabel,
  AcademyLesson,
  AcademyMentorMessage,
} from '../../types/researchAcademy';
import { researchAcademyService } from '../../services/researchAcademyService';
import {
  Bot,
  X,
  Send,
  Sparkles,
  Copy,
  Check,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';

interface AIResearchMentorModalProps {
  isOpen: boolean;
  onClose?: () => void;
  embedded?: boolean;
  activeProject?: AcademyProject | null;
  currentStage?: ResearchStageTutorial | null;
  activeCourse?: AcademyCourse | null;
  activeLesson?: AcademyLesson | null;
  initialPrompt?: string;
  initialHistory?: AcademyMentorMessage[];
  remainingQuota?: number;
  onHistoryUpdated?: (history: AcademyMentorMessage[], remaining: number) => void;
}

const DIFFICULTY_LEVELS: AcademyDifficultyLabel[] = [
  'Simple explanation',
  'Undergraduate',
  'Postgraduate',
  'Advanced research',
];

export const AIResearchMentorModal: React.FC<AIResearchMentorModalProps> = ({
  isOpen,
  onClose,
  embedded = false,
  activeProject,
  currentStage,
  activeCourse,
  activeLesson,
  initialPrompt,
  initialHistory = [],
  remainingQuota,
  onHistoryUpdated,
}) => {
  const [difficultyLevel, setDifficultyLevel] = useState<AcademyDifficultyLabel>('Undergraduate');
  const [messages, setMessages] = useState<AcademyMentorMessage[]>(() =>
    initialHistory.length > 0
      ? initialHistory
      : [
          {
            id: 'msg-welcome',
            role: 'assistant',
            academicLevel: 'Undergraduate',
            text: `Hello! I am your RxScholar AI Research Mentor powered by Gemini.\n\nI adapt explanations to your chosen academic depth (Simple explanation, Undergraduate, Postgraduate, or Advanced research) and distinguish established scientific knowledge from testable hypotheses. I will never fabricate DOIs, PMIDs, citations, or experimental results.`,
            scientificBasis: 'RxScholar Research Academy Grounded Mentor',
            createdAt: new Date().toISOString(),
          },
        ]
  );

  const [input, setInput] = useState(initialPrompt || '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([
    'How do I frame a FINER / PICO research question without bias?',
    'Which negative, vehicle, and positive controls should my study include?',
    'Which statistical test fits 4 independent formulation groups vs a control?',
    'How should I structure my Discussion and Limitations sections?',
  ]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
  }, [initialPrompt]);

  useEffect(() => {
    if (initialHistory.length > 0) {
      setMessages(initialHistory);
    }
  }, [initialHistory]);

  if (!isOpen && !embedded) return null;

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || isLoading) return;

    setErrorMsg(null);
    const optimisticUser: AcademyMentorMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      text: query,
      academicLevel: difficultyLevel,
      courseId: activeCourse?.id,
      lessonId: activeLesson?.id,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    if (!textToSend) setInput('');
    setIsLoading(true);

    try {
      const projectSummary = activeProject
        ? `Project "${activeProject.title}" (${activeProject.discipline}, stage: ${
            currentStage?.name || activeProject.currentStage
          }). Gap: ${activeProject.fields?.researchGap || 'Not yet defined'}`
        : undefined;

      const res = await researchAcademyService.askMentor({
        question: query,
        academicLevel: difficultyLevel,
        courseId: activeCourse?.id,
        lessonId: activeLesson?.id,
        projectContext: projectSummary,
        history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
      });

      const assistantMsg: AcademyMentorMessage = {
        id: `srv-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        academicLevel: difficultyLevel,
        courseId: activeCourse?.id,
        lessonId: activeLesson?.id,
        scientificBasis: `${res.scientificBasis} · Model: ${res.modelUsed}`,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (Array.isArray(res.followUpSuggestions) && res.followUpSuggestions.length > 0) {
        setFollowUps(res.followUpSuggestions);
      }
      if (onHistoryUpdated) {
        onHistoryUpdated(res.history || [], res.remainingDailyAiQueries);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Unable to reach Gemini AI Research Mentor. Check Admin Panel → API & Integrations (GEMINI_API_KEY).'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyMessage = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const containerBody = (
    <div
      className={
        embedded
          ? 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden h-[720px]'
          : 'bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full h-[86vh] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center font-bold shadow-xs shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-white">RxScholar AI Research Mentor</h3>
              {typeof remainingQuota === 'number' && (
                <span className="text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded bg-slate-800 text-teal-300 border border-slate-700">
                  {remainingQuota} queries left today
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 truncate max-w-md">
              {activeCourse
                ? `Course Context: ${activeCourse.title}${activeLesson ? ` · ${activeLesson.title}` : ''}`
                : activeProject
                ? `Project Context: ${activeProject.title}`
                : 'Grounded in ICH, USP, OECD & PRISMA research methodology'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-700">
            <SlidersHorizontal className="w-3.5 h-3.5 text-teal-400" />
            <select
              aria-label="Explanation Depth"
              value={difficultyLevel}
              onChange={(e) => setDifficultyLevel(e.target.value as AcademyDifficultyLabel)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-hidden cursor-pointer"
            >
              {DIFFICULTY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl} className="bg-slate-900 text-white">
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {!embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition"
              aria-label="Close AI Mentor"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Scientific Responsibility Banner */}
      <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/60 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
        <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          Outputs separate established scientific facts from hypotheses and educational simplifications. Verify primary references before publication.
        </span>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-slate-50 dark:bg-slate-950">
        {messages.map((m) => {
          const isUser = m.role === 'user';
          return (
            <div key={m.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
              {!isUser && (
                <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-2xl p-4 rounded-2xl text-xs space-y-1.5 relative ${
                  isUser
                    ? 'bg-blue-600 text-white rounded-tr-none'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none shadow-xs'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/50 dark:border-slate-800 text-[10px] opacity-75">
                  <span>
                    {m.academicLevel}
                    {m.scientificBasis && !isUser ? ` · ${m.scientificBasis}` : ''}
                  </span>
                  {!isUser && (
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(m.text, m.id)}
                      className="hover:opacity-100 flex items-center gap-1 font-semibold"
                    >
                      {copiedId === m.id ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pl-10">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce" />
            <span>Synthesizing research guidance with Gemini...</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">AI Research Mentor Unavailable</div>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}
      </div>

      {/* Follow-up Suggestions */}
      <div className="p-2.5 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
        <span className="text-[10px] font-bold text-slate-500 uppercase px-1 shrink-0">
          Prompts:
        </span>
        {followUps.map((qp, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend(qp)}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300 transition whitespace-nowrap shrink-0"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask a ${difficultyLevel.toLowerCase()} research question...`}
          className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition shrink-0"
        >
          <Send className="w-4 h-4" />
          <span>Ask Mentor</span>
        </button>
      </form>
    </div>
  );

  if (embedded) return containerBody;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      {containerBody}
    </div>
  );
};

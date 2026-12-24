import React, { useEffect, useMemo, useState } from 'react';
import {
  HelpCircle,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  RotateCw,
  Shuffle,
  AlertTriangle,
  Loader2,
  Award,
  Bookmark,
  Flag,
} from 'lucide-react';
import type {
  GeneratedPharmacyNote,
  PharmacyQuestionFormat,
  PharmacyQuizSet,
  PharmacyQuizAttempt,
  PharmacyFlashcard,
  FlashcardReviewRating,
} from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface ExamPrepAndRevisionViewProps {
  notes: GeneratedPharmacyNote[];
  initialMode?: 'exam-prep' | 'flashcards';
  preSelectedNoteId?: string;
  onProgressUpdated?: () => void;
}

const QUESTION_FORMATS: Array<{ id: PharmacyQuestionFormat; label: string }> = [
  { id: 'mcq', label: 'MCQs (GPAT/University)' },
  { id: 'very-short', label: 'Very Short (1-2 Mark)' },
  { id: 'short', label: 'Short Answer (5 Mark)' },
  { id: 'long', label: 'Long Answer (10 Mark)' },
  { id: 'fill-blank', label: 'Fill in the Blank' },
  { id: 'true-false', label: 'True / False' },
  { id: 'match-following', label: 'Match the Following' },
  { id: 'case-based', label: 'Case-Based / Clinical' },
  { id: 'numerical', label: 'Numerical Problems' },
];

export const ExamPrepAndRevisionView: React.FC<ExamPrepAndRevisionViewProps> = ({
  notes,
  initialMode = 'exam-prep',
  preSelectedNoteId,
  onProgressUpdated,
}) => {
  const [mode, setMode] = useState<'exam-prep' | 'flashcards'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Quiz State
  const [quizzes, setQuizzes] = useState<PharmacyQuizSet[]>([]);
  const [attempts, setAttempts] = useState<PharmacyQuizAttempt[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string>(preSelectedNoteId || notes[0]?.id || '');
  const [topicInput, setTopicInput] = useState<string>(notes[0]?.topicName || '');
  const [subjectInput, setSubjectInput] = useState<string>(notes[0]?.subjectName || 'Pharmacology');
  const [selectedFormats, setSelectedFormats] = useState<PharmacyQuestionFormat[]>(['mcq', 'short', 'numerical']);
  const [questionCount, setQuestionCount] = useState<number>(6);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard' | 'Mixed'>('Mixed');
  const [pastedQuestions, setPastedQuestions] = useState<string>('');
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  // Active Quiz Runner
  const [activeQuiz, setActiveQuiz] = useState<PharmacyQuizSet | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [quizStartTime, setQuizStartTime] = useState<number>(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [latestAttempt, setLatestAttempt] = useState<PharmacyQuizAttempt | null>(null);
  const [submittingAttempt, setSubmittingAttempt] = useState(false);

  // Flashcard State
  const [flashcards, setFlashcards] = useState<PharmacyFlashcard[]>([]);
  const [cardFilter, setCardFilter] = useState<'all' | 'due' | 'difficult'>('all');
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [generatingCards, setGeneratingCards] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);

  const loadExamData = async () => {
    try {
      const [qz, fc] = await Promise.all([
        PharmacyNotesService.fetchQuizzes(),
        PharmacyNotesService.fetchFlashcards(),
      ]);
      setQuizzes(qz.quizzes || []);
      setAttempts(qz.attempts || []);
      setFlashcards(fc || []);
      if (!activeQuiz && qz.quizzes?.length > 0) {
        setActiveQuiz(qz.quizzes[0]);
      }
    } catch (err) {
      console.warn('Failed to load exam prep data:', err);
    }
  };

  useEffect(() => {
    loadExamData();
  }, []);

  useEffect(() => {
    if (!activeQuiz || latestAttempt) return;
    const timer = setInterval(() => {
      setElapsedSeconds(Math.round((Date.now() - quizStartTime) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, latestAttempt, quizStartTime]);

  const handleNotePick = (id: string) => {
    setSelectedNoteId(id);
    const n = notes.find((item) => item.id === id);
    if (n) {
      setTopicInput(n.topicName);
      setSubjectInput(n.subjectName);
    }
  };

  const toggleFormat = (fmt: PharmacyQuestionFormat) => {
    setSelectedFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((f) => f !== fmt) : prev) : [...prev, fmt]
    );
  };

  const handleGenerateQuiz = async () => {
    setGeneratingQuiz(true);
    setQuizError(null);
    try {
      const note = notes.find((n) => n.id === selectedNoteId);
      const qz = await PharmacyNotesService.generateQuiz({
        noteId: note?.id,
        topicName: topicInput || note?.topicName || 'Pharmaceutical Topic',
        subjectName: subjectInput || note?.subjectName || 'Pharmaceutical Sciences',
        academicLevel: note?.academicLevel || 'undergraduate',
        formats: selectedFormats,
        questionCount,
        difficulty,
        pastedQuestionsOrTopics: pastedQuestions.trim() || undefined,
        context: note?.sections.map((s) => `${s.title}\n${s.content}`).join('\n\n').slice(0, 6000),
      });
      setQuizzes((prev) => [qz, ...prev]);
      setActiveQuiz(qz);
      setUserAnswers({});
      setLatestAttempt(null);
      setQuizStartTime(Date.now());
      setElapsedSeconds(0);
    } catch (err: any) {
      setQuizError(err?.message || 'Failed to generate practice questions.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setSubmittingAttempt(true);
    try {
      const payload = activeQuiz.questions.map((q) => ({
        questionId: q.id,
        userAnswer: userAnswers[q.id] || '',
      }));
      const res = await PharmacyNotesService.submitQuizAttempt(
        activeQuiz.id,
        payload,
        elapsedSeconds
      );
      setLatestAttempt(res.attempt);
      setAttempts((prev) => [res.attempt, ...prev]);
      onProgressUpdated?.();
    } catch (err: any) {
      setQuizError(err?.message || 'Failed to submit quiz attempt.');
    } finally {
      setSubmittingAttempt(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    setGeneratingCards(true);
    setCardError(null);
    try {
      const note = notes.find((n) => n.id === selectedNoteId);
      const cards = await PharmacyNotesService.generateFlashcards({
        noteId: note?.id,
        topicName: topicInput || note?.topicName || 'Pharmaceutical Topic',
        subjectName: subjectInput || note?.subjectName || 'Pharmaceutical Sciences',
        count: 10,
        context: note?.sections.map((s) => `${s.title}\n${s.content}`).join('\n\n').slice(0, 5500),
      });
      setFlashcards((prev) => [...cards, ...prev]);
      setCardIndex(0);
      setIsFlipped(false);
    } catch (err: any) {
      setCardError(err?.message || 'Failed to generate flashcard deck.');
    } finally {
      setGeneratingCards(false);
    }
  };

  const filteredCards = useMemo(() => {
    const now = Date.now();
    return flashcards.filter((c) => {
      if (cardFilter === 'due') return new Date(c.nextReviewDate).getTime() <= now;
      if (cardFilter === 'difficult') return c.isDifficult;
      return true;
    });
  }, [flashcards, cardFilter]);

  const currentCard = filteredCards[cardIndex] || filteredCards[0] || null;

  const handleReviewCard = async (
    rating: FlashcardReviewRating,
    flags?: { isKnown?: boolean; isDifficult?: boolean }
  ) => {
    if (!currentCard) return;
    try {
      const res = await PharmacyNotesService.reviewFlashcard(currentCard.id, rating, flags);
      setFlashcards((prev) => prev.map((c) => (c.id === res.flashcard.id ? res.flashcard : c)));
      setIsFlipped(false);
      setCardIndex((i) => (filteredCards.length > 1 ? (i + 1) % filteredCards.length : 0));
      onProgressUpdated?.();
    } catch (err: any) {
      setCardError(err?.message || 'Failed to record flashcard review.');
    }
  };

  const handleShuffleCards = () => {
    setFlashcards((prev) => [...prev].sort(() => Math.random() - 0.5));
    setCardIndex(0);
    setIsFlipped(false);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('exam-prep')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
              mode === 'exam-prep'
                ? 'bg-teal-500 text-slate-950'
                : 'bg-slate-950 text-slate-300 border border-slate-800'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            9-Format Exam Prep & Mock Quizzes
          </button>
          <button
            type="button"
            onClick={() => setMode('flashcards')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
              mode === 'flashcards'
                ? 'bg-teal-500 text-slate-950'
                : 'bg-slate-950 text-slate-300 border border-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            SM-2 Spaced Repetition Flashcards ({flashcards.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={selectedNoteId}
            onChange={(e) => handleNotePick(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white max-w-xs"
          >
            <option value="">Custom Topic / Independent Study</option>
            {notes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.topicName} ({n.subjectName})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* MODE 1: EXAM PREP */}
      {mode === 'exam-prep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Generator Sidebar */}
          <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-400" />
              Generate Exam Question Set
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Subject</label>
                <input
                  type="text"
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Topic Focus</label>
                <input
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Question Formats (All 9 Supported)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUESTION_FORMATS.map((f) => {
                    const active = selectedFormats.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFormat(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          active
                            ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Count</label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value) || 6)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="Mixed">Mixed</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard / GPAT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Paste Past Exam Questions or Topics (Optional)
                </label>
                <textarea
                  rows={3}
                  value={pastedQuestions}
                  onChange={(e) => setPastedQuestions(e.target.value)}
                  placeholder="Paste university question paper prompts or model bank topics to convert into solved practice tests..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              {quizError && (
                <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300">
                  {quizError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateQuiz}
                disabled={generatingQuiz}
                className="w-full py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 font-bold flex items-center justify-center gap-1.5"
              >
                {generatingQuiz ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate Practice Quiz
              </button>
            </div>

            {quizzes.length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase">Saved Practice Quizzes</div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {quizzes.map((qz) => (
                    <button
                      key={qz.id}
                      type="button"
                      onClick={() => {
                        setActiveQuiz(qz);
                        setUserAnswers({});
                        setLatestAttempt(null);
                        setQuizStartTime(Date.now());
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs ${
                        activeQuiz?.id === qz.id
                          ? 'bg-teal-500/15 border-teal-500/40 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="font-semibold truncate">{qz.title}</div>
                      <div className="text-[10px] text-slate-400">
                        {qz.questions.length} Qs • {qz.subjectName}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Quiz Runner */}
          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            {!activeQuiz ? (
              <div className="py-16 text-center text-xs text-slate-400">
                <HelpCircle className="w-10 h-10 mx-auto text-slate-600 mb-3" />
                Select or generate an AI Practice Quiz on the left to start practicing across all 9 pharmacy exam formats.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      AI-Generated Practice Questions (Study Aid)
                    </span>
                    <h3 className="text-base font-bold text-white mt-1.5">{activeQuiz.title}</h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-teal-400" />
                      {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
                    </span>
                    {latestAttempt && (
                      <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                        Score: {latestAttempt.scorePercent}% ({latestAttempt.correctCount}/{latestAttempt.totalQuestions})
                      </span>
                    )}
                  </div>
                </div>

                {latestAttempt && latestAttempt.weakTopics.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-700/40 text-xs text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Weak topics flagged from this attempt: {latestAttempt.weakTopics.join(', ')}</span>
                  </div>
                )}

                <div className="space-y-4">
                  {activeQuiz.questions.map((q, idx) => {
                    const attemptAns = latestAttempt?.answers.find((a) => a.questionId === q.id);
                    return (
                      <div key={q.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-teal-300">Q{idx + 1}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                              {q.format}
                            </span>
                            <span className="text-slate-400">{q.difficulty}</span>
                          </div>
                          <span className="text-slate-500">AI-Generated Practice Question (Study Aid)</span>
                        </div>

                        <p className="text-sm font-semibold text-white whitespace-pre-wrap">{q.question}</p>

                        {/* MCQ or True/False */}
                        {(q.format === 'mcq' || q.format === 'true-false' || (q.options && q.options.length > 0)) ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(q.options && q.options.length > 0
                              ? q.options
                              : [
                                  { id: 'True', text: 'True' },
                                  { id: 'False', text: 'False' },
                                ]
                            ).map((opt) => {
                              const picked = userAnswers[q.id] === opt.id || userAnswers[q.id] === opt.text;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={Boolean(latestAttempt)}
                                  onClick={() => setUserAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                                  className={`text-left p-2.5 rounded-xl border text-xs transition ${
                                    picked
                                      ? 'bg-teal-500/20 border-teal-400 text-white font-semibold'
                                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  <span className="font-mono text-teal-300 mr-1.5">{opt.id})</span>
                                  {opt.text}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {q.matchPairs && q.matchPairs.length > 0 && (
                              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs space-y-1">
                                {q.matchPairs.map((pair, pi) => (
                                  <div key={pi} className="flex justify-between gap-4 text-slate-300">
                                    <span>{pi + 1}. {pair.left}</span>
                                    <span className="text-teal-300">{String.fromCharCode(65 + pi)}. {pair.right}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <textarea
                              rows={q.format === 'long' || q.format === 'case-based' ? 4 : 2}
                              disabled={Boolean(latestAttempt)}
                              value={userAnswers[q.id] || ''}
                              onChange={(e) => setUserAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                              placeholder={
                                q.units ? `Enter numerical answer (units: ${q.units})...` : 'Type your response for grading & self-check...'
                              }
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                            />
                          </div>
                        )}

                        {latestAttempt && (
                          <div className="pt-2 border-t border-slate-800 text-xs space-y-1.5">
                            <div className="flex items-center gap-1.5 font-bold">
                              {attemptAns?.isCorrect ? (
                                <span className="text-emerald-400 flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                                </span>
                              ) : (
                                <span className="text-rose-400 flex items-center gap-1">
                                  <XCircle className="w-3.5 h-3.5" /> Model Answer: {q.correctAnswer}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-300">{q.explanation}</p>
                            {q.stepByStepSolution && (
                              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-teal-200 whitespace-pre-wrap">
                                {q.stepByStepSolution}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!latestAttempt && (
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    disabled={submittingAttempt}
                    className="w-full py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm"
                  >
                    {submittingAttempt ? 'Grading Attempt...' : 'Submit Quiz & Calculate Mastery'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: SM-2 FLASHCARDS */}
      {mode === 'flashcards' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: `All Cards (${flashcards.length})` },
                {
                  id: 'due',
                  label: `Due Now (${flashcards.filter((c) => new Date(c.nextReviewDate).getTime() <= Date.now()).length})`,
                },
                { id: 'difficult', label: `Difficult (${flashcards.filter((c) => c.isDifficult).length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setCardFilter(f.id as any);
                    setCardIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    cardFilter === f.id
                      ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleShuffleCards}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateFlashcards}
              disabled={generatingCards}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              {generatingCards ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Generate Flashcards from Topic
            </button>
          </div>

          {cardError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
              {cardError}
            </div>
          )}

          {!currentCard ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-xs text-slate-400">
              <Layers className="w-10 h-10 mx-auto text-slate-600 mb-3" />
              No flashcards in this filter yet. Click &ldquo;Generate Flashcards from Topic&rdquo; to create a spaced-repetition deck.
            </div>
          ) : (
            <div className="max-w-2xl mx-auto space-y-4">
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="bg-slate-900 border border-slate-700 hover:border-teal-500/50 rounded-3xl p-8 min-h-[260px] flex flex-col justify-between cursor-pointer shadow-2xl transition"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-mono text-teal-300">
                    Card {cardIndex + 1} of {filteredCards.length} • {currentCard.topicName}
                  </span>
                  <span className="flex items-center gap-1 text-slate-400">
                    <RotateCw className="w-3.5 h-3.5" />
                    Click card to flip ({isFlipped ? 'Back / Answer' : 'Front / Prompt'})
                  </span>
                </div>

                <div className="py-6 text-center space-y-3">
                  <div className="text-lg font-bold text-white whitespace-pre-wrap">
                    {isFlipped ? currentCard.back : currentCard.front}
                  </div>
                  {isFlipped && currentCard.memoryHook && (
                    <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 inline-block">
                      Memory Hook: {currentCard.memoryHook}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums pt-3 border-t border-slate-800">
                  <span>Ease: {currentCard.easeFactor.toFixed(2)} • Interval: {currentCard.intervalDays}d</span>
                  <span>Reps: {currentCard.repetitions} • Mastery: {currentCard.masteryLevel}%</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="grid grid-cols-4 gap-2 flex-1">
                  {[
                    { rating: 'again', label: 'Again', cls: 'bg-rose-950/70 hover:bg-rose-900 border-rose-700 text-rose-200' },
                    { rating: 'hard', label: 'Hard', cls: 'bg-amber-950/70 hover:bg-amber-900 border-amber-700 text-amber-200' },
                    { rating: 'good', label: 'Good', cls: 'bg-teal-950/70 hover:bg-teal-900 border-teal-700 text-teal-200' },
                    { rating: 'easy', label: 'Easy', cls: 'bg-emerald-950/70 hover:bg-emerald-900 border-emerald-700 text-emerald-200' },
                  ].map((btn) => (
                    <button
                      key={btn.rating}
                      type="button"
                      onClick={() => handleReviewCard(btn.rating as FlashcardReviewRating)}
                      className={`py-2.5 rounded-xl border text-xs font-bold ${btn.cls}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleReviewCard('good', { isDifficult: !currentCard.isDifficult })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 ${
                    currentCard.isDifficult
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  {currentCard.isDifficult ? 'Difficult' : 'Flag Difficult'}
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewCard('easy', { isKnown: true, isDifficult: false })}
                  className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-500 text-xs font-semibold text-emerald-300 flex items-center gap-1"
                >
                  <Award className="w-3.5 h-3.5" />
                  Mark Known
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import type {
  AcademyBookmarkRecord,
  AcademyCourse,
  AcademyLesson,
  AcademyLessonNote,
  AcademyUserProgress,
} from '../../types/researchAcademy';
import { AcademyDiagramRenderer } from './AcademyDiagramRenderer';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronLeft,
  Clock,
  ExternalLink,
  FileEdit,
  FlaskConical,
  HelpCircle,
  StickyNote,
  Type,
  Video,
} from 'lucide-react';

interface InteractiveCoursePlayerProps {
  course: AcademyCourse;
  initialLessonId?: string;
  progress: AcademyUserProgress;
  bookmarks: AcademyBookmarkRecord[];
  notes: AcademyLessonNote[];
  onBackToCatalog: () => void;
  onRecordProgress: (payload: {
    courseId: string;
    lessonId?: string;
    markComplete?: boolean;
    completed?: boolean;
    studyMinutesDelta?: number;
  }) => Promise<void>;
  onSaveNote: (courseId: string, lessonId: string, content: string) => Promise<void>;
  onToggleBookmark: (
    itemType: AcademyBookmarkRecord['itemType'],
    itemId: string,
    title: string,
    subtitle?: string
  ) => Promise<void>;
  onAskMentorOnLesson: (course: AcademyCourse, lesson: AcademyLesson) => void;
  onOpenWritingStudio?: () => void;
  onOpenCourseAssessment: (courseId: string) => void;
}

export const InteractiveCoursePlayer: React.FC<InteractiveCoursePlayerProps> = ({
  course,
  initialLessonId,
  progress,
  bookmarks,
  notes,
  onBackToCatalog,
  onRecordProgress,
  onSaveNote,
  onToggleBookmark,
  onAskMentorOnLesson,
  onOpenWritingStudio,
  onOpenCourseAssessment,
}) => {
  const flatLessons = useMemo(
    () =>
      course.modules.flatMap((mod) =>
        mod.lessons.filter((l) => l.isEnabled !== false).map((l) => ({ moduleTitle: mod.title, lesson: l }))
      ),
    [course]
  );

  const [activeLessonId, setActiveLessonId] = useState<string>(
    initialLessonId || flatLessons[0]?.lesson.id || ''
  );
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);
  const [quickQuizPicked, setQuickQuizPicked] = useState<Record<string, number>>({});
  const [markingComplete, setMarkingComplete] = useState(false);

  const currentIdx = flatLessons.findIndex((x) => x.lesson.id === activeLessonId);
  const currentEntry = currentIdx >= 0 ? flatLessons[currentIdx] : flatLessons[0];
  const currentLesson = currentEntry?.lesson;

  // Record lesson view when lesson changes
  useEffect(() => {
    if (currentLesson) {
      void onRecordProgress({ courseId: course.id, lessonId: currentLesson.id });
    }
  }, [course.id, currentLesson?.id]);

  // Load saved personal note for active lesson
  useEffect(() => {
    if (!currentLesson) return;
    const found = notes.find((n) => n.lessonId === currentLesson.id);
    setNoteDraft(found?.content || '');
    setNoteSavedFeedback(false);
  }, [currentLesson?.id, notes]);

  if (!currentLesson) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-800 dark:text-white">
          This course currently has no enabled lessons.
        </p>
        <button
          type="button"
          onClick={onBackToCatalog}
          className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const isCompleted = progress.completedLessonIds.includes(currentLesson.id);
  const isBookmarked = bookmarks.some(
    (b) => b.itemType === 'lesson' && b.itemId === currentLesson.id
  );
  const totalLessons = flatLessons.length;
  const completedInCourse = flatLessons.filter((x) =>
    progress.completedLessonIds.includes(x.lesson.id)
  ).length;
  const coursePct = totalLessons > 0 ? Math.round((completedInCourse / totalLessons) * 100) : 0;

  const hasValidVideo = Boolean(
    currentLesson.videoUrl &&
      (currentLesson.videoUrl.startsWith('https://') || currentLesson.videoUrl.startsWith('/'))
  );

  const proseClass =
    fontSize === 'sm' ? 'text-xs leading-relaxed' : fontSize === 'lg' ? 'text-base leading-loose' : 'text-sm leading-relaxed';

  const handleToggleComplete = async () => {
    setMarkingComplete(true);
    try {
      await onRecordProgress({
        courseId: course.id,
        lessonId: currentLesson.id,
        markComplete: true,
        completed: !isCompleted,
        studyMinutesDelta: !isCompleted ? currentLesson.durationMinutes : 0,
      });
    } finally {
      setMarkingComplete(false);
    }
  };

  const handleSaveNote = async () => {
    setSavingNote(true);
    try {
      await onSaveNote(course.id, currentLesson.id, noteDraft);
      setNoteSavedFeedback(true);
      setTimeout(() => setNoteSavedFeedback(false), 2500);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Catalog</span>
          </button>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-300 truncate">
              {course.title}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedInCourse}/{totalLessons} lessons completed ({coursePct}%)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Font Size Control */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-xl text-xs">
            <Type className="w-3.5 h-3.5 text-slate-500 mr-1" />
            {(['sm', 'md', 'lg'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                  fontSize === sz
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onToggleBookmark('lesson', currentLesson.id, currentLesson.title, course.title)
            }
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
              isBookmarked
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </button>

          <button
            type="button"
            onClick={() => setNotesOpen(!notesOpen)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
              notesOpen
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Personal Notes</span>
          </button>

          <button
            type="button"
            onClick={() => onAskMentorOnLesson(course, currentLesson)}
            className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Ask AI Mentor</span>
          </button>
        </div>
      </div>

      {/* Main Split: Sidebar + Content + Optional Notes Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Curriculum Sidebar */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="space-y-3">
            {course.modules.map((mod) => (
              <div key={mod.id} className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {mod.title}
                </div>
                <div className="space-y-1">
                  {mod.lessons
                    .filter((l) => l.isEnabled !== false)
                    .map((les) => {
                      const active = les.id === currentLesson.id;
                      const done = progress.completedLessonIds.includes(les.id);
                      return (
                        <button
                          key={les.id}
                          type="button"
                          onClick={() => {
                            setActiveLessonId(les.id);
                            setQuickQuizPicked({});
                          }}
                          className={`w-full text-left p-2.5 rounded-xl text-xs transition flex items-start gap-2 ${
                            active
                              ? 'bg-teal-50 dark:bg-teal-950/50 border border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-100 font-semibold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="line-clamp-2">{les.title}</div>
                            <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                              {les.durationMinutes} min
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onOpenCourseAssessment(course.id)}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition"
            >
              Take Course Assessment &amp; Earn Certificate
            </button>
          </div>
        </div>

        {/* Lesson Reading Area */}
        <div
          className={`${
            notesOpen ? 'lg:col-span-6' : 'lg:col-span-9'
          } bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6`}
        >
          <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{currentEntry.moduleTitle}</span>
              <span>•</span>
              <span className="flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {currentLesson.durationMinutes} mins
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold font-serif text-slate-900 dark:text-white">
              {currentLesson.title}
            </h1>
          </div>

          {/* Learning Objectives */}
          <div className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/60 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
              Lesson Learning Objectives
            </div>
            <ul className="space-y-1">
              {currentLesson.learningObjectives.map((obj, idx) => (
                <li key={idx} className="text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                  <span className="font-bold text-teal-600">{idx + 1}.</span>
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Conditional Video Player (Shown ONLY when valid videoUrl exists) */}
          {hasValidVideo && (
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Video className="w-4 h-4 text-teal-400" />
                <span>Instructor Video Walkthrough</span>
              </div>
              <video controls className="w-full rounded-lg max-h-80" src={currentLesson.videoUrl} />
            </div>
          )}

          {/* Structured Lesson Chapters */}
          <div className="space-y-5">
            {currentLesson.chapters.map((ch, idx) => (
              <section key={idx} className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{ch.heading}</h2>
                <p className={`${proseClass} text-slate-700 dark:text-slate-300 whitespace-pre-line`}>
                  {ch.body}
                </p>
                {ch.keyTakeaway && (
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200">
                    <strong className="text-teal-700 dark:text-teal-300">Key Principle: </strong>
                    {ch.keyTakeaway}
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Scientific Diagram */}
          {currentLesson.diagram && <AcademyDiagramRenderer diagram={currentLesson.diagram} />}

          {/* Practical Exercise */}
          {currentLesson.practicalExercise && (
            <div className="p-5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Practical Research Exercise: {currentLesson.practicalExercise.title}</span>
                </h3>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {currentLesson.practicalExercise.instructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <div className="text-xs text-indigo-800 dark:text-indigo-300">
                <strong>Deliverable:</strong> {currentLesson.practicalExercise.expectedDeliverable}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {currentLesson.practicalExercise.disclaimer}
              </div>
            </div>
          )}

          {/* Quick Interactive Lesson Knowledge Check */}
          {currentLesson.quizQuestions.length > 0 && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-teal-600" />
                  <span>Lesson Concept Check</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenCourseAssessment(course.id)}
                  className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
                >
                  Open Graded Assessment →
                </button>
              </div>
              {currentLesson.quizQuestions.slice(0, 1).map((q) => (
                <div key={q.id} className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{q.prompt}</p>
                  {q.options && (
                    <div className="space-y-1.5">
                      {q.options.map((opt, oIdx) => {
                        const picked = quickQuizPicked[q.id];
                        const isPicked = picked === oIdx;
                        const isCorrect = q.correctIndices?.includes(oIdx);
                        const showFeedback = picked !== undefined;
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setQuickQuizPicked({ ...quickQuizPicked, [q.id]: oIdx })}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                              showFeedback && isCorrect
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-900 dark:text-emerald-200'
                                : showFeedback && isPicked && !isCorrect
                                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-900 dark:text-rose-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {(quickQuizPicked[q.id] !== undefined || !q.options) && (
                    <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                      <strong>Explanation: </strong>
                      {q.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Verified References */}
          {currentLesson.references.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Verified Curriculum References</span>
              </h3>
              <ul className="space-y-1.5">
                {currentLesson.references.map((ref) => (
                  <li key={ref.id} className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
                    <span>• {ref.citation}</span>
                    {ref.officialUrl && (
                      <a
                        href={ref.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 font-semibold hover:underline"
                      >
                        <span>Official Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Writing Studio Bridge & Footer Navigation */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => {
                  const prev = flatLessons[currentIdx - 1];
                  if (prev) setActiveLessonId(prev.lesson.id);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={currentIdx >= flatLessons.length - 1}
                onClick={() => {
                  const nxt = flatLessons[currentIdx + 1];
                  if (nxt) setActiveLessonId(nxt.lesson.id);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
              >
                <span>Next Lesson</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenWritingStudio && (
                <button
                  type="button"
                  onClick={onOpenWritingStudio}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <FileEdit className="w-3.5 h-3.5 text-blue-600" />
                  <span>Open in Writing Studio</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleComplete}
                disabled={markingComplete}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  isCompleted
                    ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                    : 'bg-teal-600 hover:bg-teal-700 text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isCompleted ? 'Completed' : 'Mark Lesson Complete'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Personal Notes Drawer */}
        {notesOpen && (
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <StickyNote className="w-4 h-4 text-blue-600" />
                <span>Lesson Study Notes</span>
              </h3>
              {noteSavedFeedback && (
                <span className="text-[10px] font-bold text-emerald-600">Saved</span>
              )}
            </div>
            <textarea
              rows={12}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write observations, protocol ideas, formula derivations, or exercise deliverables here..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={savingNote}
              className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              {savingNote ? 'Saving...' : 'Save Lesson Notes'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

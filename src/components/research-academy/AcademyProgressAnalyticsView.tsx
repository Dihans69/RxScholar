import React, { useMemo, useState } from 'react';
import type {
  AcademyAssessmentAttempt,
  AcademyBookmarkRecord,
  AcademyCertificateRecord,
  AcademyCourse,
  AcademyEnrollmentRecord,
  AcademyLessonNote,
  AcademySavedRoadmap,
  AcademyUserProgress,
} from '../../types/researchAcademy';
import { researchAcademyService } from '../../services/researchAcademyService';
import {
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  FileText,
  PlayCircle,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AcademyProgressAnalyticsViewProps {
  courses: AcademyCourse[];
  enrollments: AcademyEnrollmentRecord[];
  progress: AcademyUserProgress;
  bookmarks: AcademyBookmarkRecord[];
  notes: AcademyLessonNote[];
  savedRoadmaps: AcademySavedRoadmap[];
  attempts: AcademyAssessmentAttempt[];
  certificates: AcademyCertificateRecord[];
  onOpenCoursePlayer: (courseId: string, lessonId?: string) => void;
  onToggleBookmark: (
    itemType: AcademyBookmarkRecord['itemType'],
    itemId: string,
    title: string,
    subtitle?: string
  ) => Promise<void>;
  onNavigateCategory: (categoryId: string) => void;
}

export const AcademyProgressAnalyticsView: React.FC<AcademyProgressAnalyticsViewProps> = ({
  courses,
  enrollments,
  progress,
  bookmarks,
  notes,
  savedRoadmaps,
  attempts,
  certificates,
  onOpenCoursePlayer,
  onToggleBookmark,
  onNavigateCategory,
}) => {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const totalStudyMinutes = useMemo(() => {
    return Object.values(progress.trackedMinutesByCourse || {}).reduce(
      (sum, min) => sum + (Number(min) || 0),
      0
    );
  }, [progress.trackedMinutesByCourse]);

  const averageScore = useMemo(() => {
    if (attempts.length === 0) return null;
    const sum = attempts.reduce((acc, a) => acc + a.percentage, 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const courseStats = useMemo(() => {
    return enrollments
      .map((enr) => {
        const course = courses.find((c) => c.id === enr.courseId);
        if (!course) return null;
        const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
        const completedCount = lessonIds.filter((id) =>
          progress.completedLessonIds.includes(id)
        ).length;
        const completionPercent =
          lessonIds.length > 0 ? Math.round((completedCount / lessonIds.length) * 100) : 0;
        const courseAttempts = attempts.filter((a) => a.courseId === course.id);
        const bestScore =
          courseAttempts.length > 0
            ? Math.max(...courseAttempts.map((a) => a.percentage))
            : null;
        const minutes = progress.trackedMinutesByCourse?.[course.id] || 0;
        return {
          enrollment: enr,
          course,
          totalLessons: lessonIds.length,
          completedCount,
          completionPercent,
          bestScore,
          minutes,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [enrollments, courses, progress, attempts]);

  const weakTopicCounts = useMemo(() => {
    const counts = new Map<string, number>();
    attempts.forEach((a) => {
      (a.weakTopics || []).forEach((topic) => {
        counts.set(topic, (counts.get(topic) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [attempts]);

  const chartData = useMemo(() => {
    return courseStats.map((item) => ({
      name: item.course.title.length > 22 ? `${item.course.title.slice(0, 22)}...` : item.course.title,
      completion: item.completionPercent,
      bestScore: item.bestScore ?? 0,
    }));
  }, [courseStats]);

  const handleDownloadMarkdownReport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const res = await researchAcademyService.exportProgressReport();
      const blob = new Blob([res.markdownReport], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rxscholar-academy-progress-${new Date().toISOString().slice(0, 10)}.md`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setExportError(err?.message || 'Unable to export progress report right now.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      progress,
      enrollments,
      attempts,
      certificates,
      bookmarks,
      notes,
      savedRoadmaps,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rxscholar-academy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Actions */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            My Research Academy Progress &amp; Notes
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All metrics reflect tracked lessons completed, study minutes recorded, submitted assessments, and issued certificates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadMarkdownReport}
            disabled={exporting}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export Report (.md)'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Backup JSON</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {exportError}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Enrolled Courses</span>
            <BookOpen className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {enrollments.length}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Lessons Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {progress.completedLessonIds.length}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Tracked Study Time</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {totalStudyMinutes}m
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Assessment Avg</span>
            <BarChart3 className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {averageScore !== null ? `${averageScore}%` : '—'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Certificates Earned</span>
            <Award className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {certificates.length}
          </div>
        </div>
      </div>

      {/* Course Progress Chart + Weak Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Course Completion vs. Best Assessment Score
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real percentage across your enrolled Academy tracks
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateCategory('explore-courses')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Browse Courses
            </button>
          </div>

          {chartData.length === 0 ? (
            <div className="h-56 rounded-xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-6 text-center">
              <BookOpen className="w-7 h-7 text-slate-400 mb-2" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                No courses enrolled yet
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Enroll in any level inside Explore Courses to start tracking completion and assessment scores.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completion" name="Lesson Completion (%)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="bestScore" name="Best Assessment (%)" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Weak Topics & Saved Roadmaps */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Assessment Revision Focus Areas
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Topics flagged from missed assessment questions
            </p>
            {weakTopicCounts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950">
                Complete any course assessment to surface targeted revision topics here.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {weakTopicCounts.map(([topic, count]) => (
                  <div
                    key={topic}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-xs"
                  >
                    <span className="font-medium text-amber-900 dark:text-amber-200">{topic}</span>
                    <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                      {count}x
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-blue-500" />
                <span>Saved Roadmaps ({savedRoadmaps.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigateCategory('research-roadmaps')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Open Builder
              </button>
            </div>
            {savedRoadmaps.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No custom roadmaps saved yet.
              </p>
            ) : (
              <div className="space-y-2">
                {savedRoadmaps.slice(0, 3).map((rm) => (
                  <div
                    key={rm.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {rm.title}
                      </div>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {rm.researchType} · {rm.completedStepIds.length}/17 steps
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Enrolled Courses Detail Cards */}
      {courseStats.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Enrolled Course Progress
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {courseStats.map((item) => (
              <div
                key={item.course.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {item.course.specialtyTrack}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {item.course.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCoursePlayer(item.course.id)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    <span>
                      {item.completedCount} / {item.totalLessons} lessons completed ({item.completionPercent}%)
                    </span>
                    <span>
                      {item.minutes} min · Best exam: {item.bestScore !== null ? `${item.bestScore}%` : 'Not taken'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${item.completionPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Personal Bookmarks & Saved Lesson Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-amber-500" />
            <span>Saved Bookmarks ({bookmarks.length})</span>
          </h3>
          {bookmarks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              Bookmark any course, lesson, or protocol resource to access it quickly here.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                      {bm.itemType}
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {bm.title}
                    </div>
                    {bm.subtitle && (
                      <div className="text-[11px] text-slate-500 truncate">{bm.subtitle}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {bm.itemType === 'course' && (
                      <button
                        type="button"
                        onClick={() => onOpenCoursePlayer(bm.itemId)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Open
                      </button>
                    )}
                    {bm.itemType === 'resource' && (
                      <button
                        type="button"
                        onClick={() => onNavigateCategory('research-resources')}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(bm.itemType, bm.itemId, bm.title, bm.subtitle)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      title="Remove bookmark"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-emerald-500" />
            <span>Saved Lesson Notes ({notes.length})</span>
          </h3>
          {notes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              Notes saved inside the Interactive Course Player appear here for exam and thesis revision.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {notes.map((note) => {
                const course = courses.find((c) => c.id === note.courseId);
                const lesson = course?.modules
                  .flatMap((m) => m.lessons)
                  .find((l) => l.id === note.lessonId);
                return (
                  <div
                    key={note.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {lesson?.title || note.lessonId}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenCoursePlayer(note.courseId, note.lessonId)}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                      >
                        Open Lesson
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap line-clamp-3">
                      {note.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

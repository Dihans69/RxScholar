import React, { useMemo, useState } from 'react';
import type {
  AcademyAcademicLevel,
  AcademyBookmarkRecord,
  AcademyCourse,
  AcademyEnrollmentRecord,
  AcademyUserProgress,
} from '../../types/researchAcademy';
import { ACADEMY_LEVEL_META } from '../../data/researchAcademyCatalog';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  Lock,
  PlayCircle,
  Search,
  Sparkles,
  X,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';

interface AcademyCourseCatalogViewProps {
  courses: AcademyCourse[];
  enrollments: AcademyEnrollmentRecord[];
  progress: AcademyUserProgress;
  bookmarks: AcademyBookmarkRecord[];
  initialCategoryFilter?: string;
  onEnrollCourse: (courseId: string) => Promise<void>;
  onOpenCoursePlayer: (courseId: string, lessonId?: string) => void;
  onToggleBookmark: (itemType: AcademyBookmarkRecord['itemType'], itemId: string, title: string, subtitle?: string) => Promise<void>;
}

const LEVELS_ORDER: AcademyAcademicLevel[] = [
  'level-1-fundamentals',
  'level-2-design-methodology',
  'level-3-pharmaceutical-core',
  'level-4-computational-data',
  'level-5-advanced-professional',
];

export const AcademyCourseCatalogView: React.FC<AcademyCourseCatalogViewProps> = ({
  courses,
  enrollments,
  progress,
  bookmarks,
  initialCategoryFilter = 'all',
  onEnrollCourse,
  onOpenCoursePlayer,
  onToggleBookmark,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<AcademyAcademicLevel | 'all'>('all');
  const [specialtyFilter, setSpecialtyFilter] = useState<string>(initialCategoryFilter);
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'premium'>('all');
  const [selectedCourse, setSelectedCourse] = useState<AcademyCourse | null>(null);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const specialties = useMemo(
    () => Array.from(new Set(courses.map((c) => c.specialtyTrack))),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (levelFilter !== 'all' && c.level !== levelFilter) return false;
      if (tierFilter !== 'all' && c.requiredTier !== tierFilter) return false;
      if (
        specialtyFilter !== 'all' &&
        c.category !== specialtyFilter &&
        c.specialtyTrack !== specialtyFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${c.title} ${c.subtitle} ${c.specialtyTrack} ${c.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, levelFilter, tierFilter, specialtyFilter, searchQuery]);

  const getCourseStats = (course: AcademyCourse) => {
    const lessonIds = course.modules.flatMap((m) => m.lessons.filter((l) => l.isEnabled !== false).map((l) => l.id));
    const doneCount = lessonIds.filter((id) => progress.completedLessonIds.includes(id)).length;
    const pct = lessonIds.length > 0 ? Math.round((doneCount / lessonIds.length) * 100) : 0;
    return { totalLessons: lessonIds.length, doneCount, pct };
  };

  const handleEnrollAndStart = async (course: AcademyCourse) => {
    setEnrollError(null);
    setEnrollingId(course.id);
    try {
      await onEnrollCourse(course.id);
      setSelectedCourse(null);
      onOpenCoursePlayer(course.id);
    } catch (err: any) {
      setEnrollError(err?.message || 'Unable to enroll in this course.');
    } finally {
      setEnrollingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 5 Progressive Learning Levels Band */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <span>Progressive 5-Level Research Curriculum</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Filter courses from D.Pharm &amp; B.Pharm foundations to M.Pharm, PhD, and publication mastery.
            </p>
          </div>
          {levelFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setLevelFilter('all')}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline self-start sm:self-auto"
            >
              Show All 5 Levels
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {LEVELS_ORDER.map((lvlKey) => {
            const meta = ACADEMY_LEVEL_META[lvlKey];
            const active = levelFilter === lvlKey;
            return (
              <button
                key={lvlKey}
                type="button"
                onClick={() => setLevelFilter(active ? 'all' : lvlKey)}
                className={`p-3 rounded-xl border text-left transition ${
                  active
                    ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                }`}
              >
                <div className={`text-[11px] font-bold ${active ? 'text-teal-100' : 'text-teal-700 dark:text-teal-300'}`}>
                  {meta.shortLabel}
                </div>
                <div className={`text-xs font-semibold mt-1 line-clamp-2 ${active ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {meta.label.replace(/^Level \d:\s*/, '')}
                </div>
                <div className={`text-[10px] mt-1.5 ${active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {meta.audience}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search courses, ICH Q2/Q8, PRISMA, nanomedicine, docking, biostatistics..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <select
          aria-label="Filter by Specialty"
          value={specialtyFilter}
          onChange={(e) => setSpecialtyFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
        >
          <option value="all">All Research Disciplines</option>
          {specialties.map((sp) => (
            <option key={sp} value={sp}>
              {sp}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Tier"
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as any)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
        >
          <option value="all">All Access Tiers</option>
          <option value="free">Free Open Courses</option>
          <option value="premium">Premium Specialization</option>
        </select>
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-white">No courses match the active filters</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setLevelFilter('all');
              setSpecialtyFilter('all');
              setTierFilter('all');
            }}
            className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCourses.map((course) => {
            const isEnrolled = enrollments.some((e) => e.courseId === course.id);
            const isSaved = bookmarks.some((b) => b.itemType === 'course' && b.itemId === course.id);
            const stats = getCourseStats(course);
            const lvlMeta = ACADEMY_LEVEL_META[course.level];

            return (
              <div
                key={course.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 hover:border-teal-500 transition shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                      {lvlMeta?.shortLabel || course.level}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                          course.requiredTier === 'free'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        }`}
                      >
                        {course.requiredTier === 'free' ? 'Free' : course.requiredTier}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleBookmark('course', course.id, course.title, course.specialtyTrack)
                        }
                        aria-label={`Bookmark ${course.title}`}
                        className={`p-1 rounded-lg border transition ${
                          isSaved
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {course.specialtyTrack}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 line-clamp-2">
                      {course.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2">
                      {course.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      {stats.totalLessons} Lessons
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {course.estimatedHours} hrs
                    </span>
                    {isEnrolled && (
                      <span className="text-teal-700 dark:text-teal-300 font-semibold">
                        {stats.pct}% Done
                      </span>
                    )}
                  </div>

                  {isEnrolled && (
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full transition-all"
                        style={{ width: `${stats.pct}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setEnrollError(null);
                      setSelectedCourse(course);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    Syllabus
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      isEnrolled ? onOpenCoursePlayer(course.id) : handleEnrollAndStart(course)
                    }
                    disabled={enrollingId === course.id}
                    className="flex-1 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    {isEnrolled ? (
                      <>
                        <PlayCircle className="w-4 h-4" />
                        <span>{stats.pct > 0 ? 'Continue' : 'Open Player'}</span>
                      </>
                    ) : course.requiredTier !== 'free' ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Enroll ({course.requiredTier})</span>
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>{enrollingId === course.id ? 'Enrolling...' : 'Enroll & Start'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Course Detail Modal */}
      {selectedCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[88vh] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase text-teal-700 dark:text-teal-300">
                  {selectedCourse.specialtyTrack} · {ACADEMY_LEVEL_META[selectedCourse.level]?.label}
                </div>
                <h3 className="text-lg font-bold font-serif text-slate-900 dark:text-white mt-1">
                  {selectedCourse.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{selectedCourse.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 custom-scrollbar">
              {enrollError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                  {enrollError}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-semibold text-slate-500">Estimated Time</div>
                  <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {selectedCourse.estimatedHours} Hours
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-semibold text-slate-500">Pass Threshold</div>
                  <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {selectedCourse.passingScorePercent}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-semibold text-slate-500">Target Audience</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {selectedCourse.targetAudiences.join(', ')}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Learning Outcomes
                </h4>
                <ul className="space-y-1.5">
                  {selectedCourse.learningOutcomes.map((out, i) => (
                    <li key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span>{out}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedCourse.prerequisites.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Prerequisites
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {selectedCourse.prerequisites.join(' · ')}
                  </p>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Curriculum Modules &amp; Lessons
                </h4>
                <div className="space-y-2">
                  {selectedCourse.modules.map((mod) => (
                    <div
                      key={mod.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{mod.title}</div>
                      <div className="space-y-1">
                        {mod.lessons.map((les) => (
                          <div
                            key={les.id}
                            className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300"
                          >
                            <span>• {les.title}</span>
                            <span className="text-[10px] tabular-nums text-slate-400">
                              {les.durationMinutes} min
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleEnrollAndStart(selectedCourse)}
                disabled={enrollingId === selectedCourse.id}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>{enrollingId === selectedCourse.id ? 'Enrolling...' : 'Enroll & Launch Course Player'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

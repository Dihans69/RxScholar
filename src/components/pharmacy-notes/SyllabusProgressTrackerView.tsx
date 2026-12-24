import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Award,
  ChevronRight,
  TrendingUp,
  FileText,
  Layers,
  GraduationCap,
  ArrowRight,
  Check,
} from 'lucide-react';
import {
  UserSyllabusProgress,
  SubjectProgressRecord,
  TopicProgressStatus,
  PharmacyCourseProgram,
  SyllabusSubject,
  SyllabusUnit,
} from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface SyllabusProgressTrackerViewProps {
  progress: UserSyllabusProgress;
  courses: PharmacyCourseProgram[];
  subjects: SyllabusSubject[];
  units: SyllabusUnit[];
  onRefreshProgress: () => void;
  onSelectTopicForGeneration: (data: any) => void;
  onOpenSavedNote: (noteId: string) => void;
}

export const SyllabusProgressTrackerView: React.FC<SyllabusProgressTrackerViewProps> = ({
  progress,
  courses,
  subjects,
  units,
  onRefreshProgress,
  onSelectTopicForGeneration,
  onOpenSavedNote,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');

  const activeCourse = courses.find((c) => c.id === progress.courseId) || courses[0];

  // Aggregate Stats
  const stats = useMemo(() => {
    let totalTopics = 0;
    let completedTopics = 0;
    let learningTopics = 0;
    let needsRevisionTopics = 0;
    let totalSavedNotes = 0;

    Object.values(progress.subjects).forEach((s: SubjectProgressRecord) => {
      totalTopics += s.totalTopics;
      completedTopics += s.completedTopics;
      totalSavedNotes += s.savedNoteIds?.length || 0;

      Object.values(s.topicStatuses).forEach((status: TopicProgressStatus) => {
        if (status === 'learning') learningTopics++;
        if (status === 'needs-revision') needsRevisionTopics++;
      });
    });

    const completionRate = Math.round((completedTopics / (totalTopics || 1)) * 100);

    return {
      totalTopics,
      completedTopics,
      learningTopics,
      needsRevisionTopics,
      totalSavedNotes,
      completionRate,
      pendingTopics: totalTopics - completedTopics,
    };
  }, [progress]);

  const handleStatusChange = (
    subjectId: string,
    topicName: string,
    newStatus: TopicProgressStatus
  ) => {
    PharmacyNotesService.markTopicProgress(subjectId, topicName, newStatus);
    onRefreshProgress();
  };

  return (
    <div className="space-y-6">
      {/* Overview Stats Bento */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 font-medium mb-1">Overall Progress</div>
          <div className="text-2xl font-bold text-teal-400 font-mono">
            {stats.completionRate}%
          </div>
          <div className="text-[10px] text-slate-500 mt-1">PCI B.Pharm Sem 4</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 font-medium mb-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Completed
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {stats.completedTopics}
          </div>
          <div className="text-[10px] text-emerald-400 mt-1">Mastered Topics</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 font-medium mb-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Learning
          </div>
          <div className="text-2xl font-bold text-amber-400 font-mono">
            {stats.learningTopics}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">In Active Study</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 font-medium mb-1 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            Needs Revision
          </div>
          <div className="text-2xl font-bold text-rose-400 font-mono">
            {stats.needsRevisionTopics}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Flagged for Exam</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 font-medium mb-1 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-blue-400" />
            Saved Notes
          </div>
          <div className="text-2xl font-bold text-blue-400 font-mono">
            {stats.totalSavedNotes}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">AI Generated</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 font-medium mb-1 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-purple-400" />
            Pending Topics
          </div>
          <div className="text-2xl font-bold text-purple-400 font-mono">
            {stats.pendingTopics}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">To Cover</div>
        </div>
      </div>

      {/* Progress Card by Subjects */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between flex-wrap gap-4 pb-4 border-b border-slate-800 mb-6">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-teal-400" />
              Syllabus Completion Breakdown
            </h3>
            <p className="text-xs text-slate-400">
              Track your topic mastery and set revision queues across every syllabus unit.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subjectName} ({s.subjectCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Subjects List */}
        <div className="space-y-6">
          {subjects
            .filter((s) => selectedSubjectId === 'all' || s.id === selectedSubjectId)
            .map((subj) => {
              const subjProgress = progress.subjects[subj.id] || {
                completedTopics: 0,
                totalTopics: 4,
                topicStatuses: {},
                savedNoteIds: [],
              };
              const subjUnits = units.filter((u) => u.subjectId === subj.id);
              const percentage = Math.round(
                (subjProgress.completedTopics / (subjProgress.totalTopics || 1)) * 100
              );

              return (
                <div
                  key={subj.id}
                  className="bg-slate-950/60 border border-slate-800 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold font-mono text-xs">
                        {subj.subjectCode}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white">{subj.subjectName}</h4>
                        <div className="text-xs text-slate-400">
                          {subjProgress.completedTopics} of {subjProgress.totalTopics} Topics Completed ({percentage}%)
                        </div>
                      </div>
                    </div>

                    <div className="w-48 bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                      <div
                        className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, percentage)}%` }}
                      />
                    </div>
                  </div>

                  {/* Units Drilldown */}
                  <div className="space-y-3 pt-2">
                    {subjUnits.map((u) => (
                      <div key={u.id} className="space-y-2">
                        <div className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                          <span className="text-teal-400 font-mono">Unit {u.unitNumber}:</span>
                          {u.unitTitle}
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {u.topics.map((top) => {
                            const status =
                              subjProgress.topicStatuses[top.topicName] || 'not-started';

                            return (
                              <div
                                key={top.id}
                                className="bg-slate-900 border border-slate-800/80 rounded-xl p-3 flex items-center justify-between flex-wrap gap-2 hover:border-slate-700 transition-all"
                              >
                                <div className="space-y-0.5">
                                  <div className="text-xs font-medium text-white">
                                    {top.topicName}
                                  </div>
                                  {top.subtopics && (
                                    <div className="text-[10px] text-slate-500">
                                      {top.subtopics.slice(0, 2).join(' • ')}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  {/* Status Selector Dropdown */}
                                  <select
                                    value={status}
                                    onChange={(e) =>
                                      handleStatusChange(
                                        subj.id,
                                        top.topicName,
                                        e.target.value as TopicProgressStatus
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all focus:outline-none ${
                                      status === 'completed'
                                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                        : status === 'learning'
                                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                        : status === 'needs-revision'
                                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                                        : 'bg-slate-950 border-slate-800 text-slate-400'
                                    }`}
                                  >
                                    <option value="not-started">Not Started</option>
                                    <option value="learning">In Learning</option>
                                    <option value="completed">Completed ✓</option>
                                    <option value="needs-revision">Needs Revision ⚠️</option>
                                  </select>

                                  {/* Note Generation / Saved Note Trigger */}
                                  {subjProgress.savedNoteIds.length > 0 && status === 'completed' ? (
                                    <button
                                      onClick={() => onOpenSavedNote(subjProgress.savedNoteIds[0])}
                                      className="px-3 py-1 rounded-lg bg-teal-500/20 hover:bg-teal-500 text-teal-300 hover:text-slate-950 font-bold text-xs flex items-center gap-1 border border-teal-500/30 transition-all"
                                    >
                                      <FileText className="w-3 h-3" />
                                      View Note
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() =>
                                        onSelectTopicForGeneration({
                                          courseId: progress.courseId,
                                          semesterId: progress.semesterId,
                                          subjectId: subj.id,
                                          unitId: u.id,
                                          topicName: top.topicName,
                                        })
                                      }
                                      className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-teal-500 text-slate-300 hover:text-slate-950 font-semibold text-xs flex items-center gap-1 border border-slate-700 transition-all"
                                    >
                                      <Sparkles className="w-3 h-3 text-teal-400" />
                                      Study Note
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

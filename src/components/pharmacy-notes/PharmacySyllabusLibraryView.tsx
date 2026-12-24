import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Sparkles,
  FileText,
} from 'lucide-react';
import type {
  PharmacyCourseProgram,
  UniversityBoard,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusUnit,
  GeneratedPharmacyNote,
} from '../../types/pharmacyNotesTypes';

interface PharmacySyllabusLibraryViewProps {
  courses: PharmacyCourseProgram[];
  boards: UniversityBoard[];
  regulations: SyllabusRegulation[];
  semesters: SyllabusSemester[];
  subjects: SyllabusSubject[];
  units: SyllabusUnit[];
  publishedNotes?: GeneratedPharmacyNote[];
  onOpenPublishedNote?: (note: GeneratedPharmacyNote) => void;
  onSelectTopicForGeneration: (data: {
    courseId: string;
    boardId: string;
    regulationId: string;
    semesterId: string;
    subjectId: string;
    unitId: string;
    topicName: string;
  }) => void;
}

export const PharmacySyllabusLibraryView: React.FC<PharmacySyllabusLibraryViewProps> = ({
  courses,
  boards,
  regulations,
  semesters,
  subjects,
  units,
  publishedNotes = [],
  onOpenPublishedNote,
  onSelectTopicForGeneration,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [selectedBoardId, setSelectedBoardId] = useState<string>('all');
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(subjects[0]?.id || null);

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return subjects.filter((subj) => {
      const sem = semesters.find((s) => s.id === subj.semesterId);
      const reg = regulations.find((r) => r.id === sem?.regulationId);
      const crs = courses.find((c) => c.id === reg?.courseId);

      const matchesCourse = selectedCourseId === 'all' || crs?.id === selectedCourseId;
      const matchesBoard = selectedBoardId === 'all' || reg?.universityBoardId === selectedBoardId;
      const subjUnits = units.filter((u) => u.subjectId === subj.id);
      const matchesSearch =
        !q ||
        subj.subjectName.toLowerCase().includes(q) ||
        subj.subjectCode.toLowerCase().includes(q) ||
        subjUnits.some(
          (u) =>
            u.unitTitle.toLowerCase().includes(q) ||
            u.topics.some((t) => t.topicName.toLowerCase().includes(q))
        );

      return matchesCourse && matchesBoard && matchesSearch;
    });
  }, [subjects, semesters, regulations, courses, units, selectedCourseId, selectedBoardId, searchQuery]);

  const curatedNotes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return publishedNotes.filter(
      (n) =>
        (n.originType === 'admin-published' || n.publicationStatus === 'published') &&
        (!q ||
          n.title.toLowerCase().includes(q) ||
          n.topicName.toLowerCase().includes(q) ||
          n.subjectName.toLowerCase().includes(q))
    );
  }, [publishedNotes, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Filter Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-teal-500/15 text-teal-300 border border-teal-500/30 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Official Curriculum & Curated Notes Explorer
            </span>
            <h2 className="text-xl font-bold text-white mt-1.5">
              Explore Pharmacy Subjects, Syllabi & Published Study Notes
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subjects, units, topics, or published notes..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
            />
          </div>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          >
            <option value="all">All Program Levels (D.Pharm to Ph.D / GPAT)</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.shortCode})
              </option>
            ))}
          </select>
          <select
            value={selectedBoardId}
            onChange={(e) => setSelectedBoardId(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          >
            <option value="all">All Regulatory Boards / Universities</option>
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.shortCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Curated Admin-Published Notes */}
      {curatedNotes.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-400" />
            Admin-Verified & Curated Study Notes ({curatedNotes.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {curatedNotes.map((note) => (
              <div
                key={note.id}
                className="bg-slate-900 border border-slate-800 hover:border-teal-500/40 rounded-2xl p-4 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                      Admin-Published
                    </span>
                    <span className="text-slate-400">{note.courseName}</span>
                  </div>
                  <h4 className="text-sm font-bold text-white line-clamp-2">{note.title}</h4>
                  <p className="text-xs text-slate-400">
                    {note.subjectName} ({note.subjectCode})
                  </p>
                </div>
                {onOpenPublishedNote && (
                  <button
                    type="button"
                    onClick={() => onOpenPublishedNote(note)}
                    className="w-full py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    Open Published Study Note <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subject -> Unit -> Topic Catalog Tree */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-teal-400" />
          Syllabus Curriculum Directory ({filteredSubjects.length} Subjects)
        </h3>

        {filteredSubjects.map((subj) => {
          const sem = semesters.find((s) => s.id === subj.semesterId);
          const reg = regulations.find((r) => r.id === sem?.regulationId);
          const crs = courses.find((c) => c.id === reg?.courseId);
          const subjUnits = units.filter((u) => u.subjectId === subj.id);
          const isOpen = expandedSubjectId === subj.id;

          return (
            <div key={subj.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div
                onClick={() => setExpandedSubjectId(isOpen ? null : subj.id)}
                className="px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-teal-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold text-teal-300">
                        {subj.subjectCode}
                      </span>
                      <span className="text-sm font-bold text-white">{subj.subjectName}</span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {crs?.name || 'Pharmacy'} • {sem?.semesterName || 'Core'} • {subjUnits.length} Units
                    </div>
                  </div>
                </div>
              </div>

              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-slate-800 space-y-3">
                  {subjUnits.length === 0 ? (
                    <p className="text-xs text-slate-500">No units mapped under this subject yet.</p>
                  ) : (
                    subjUnits.map((unit) => (
                      <div key={unit.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                        <div className="text-xs font-bold text-slate-200">
                          Unit {unit.unitNumber}: {unit.unitTitle}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {unit.topics.map((topic) => (
                            <div
                              key={topic.id}
                              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-slate-200 truncate">{topic.topicName}</div>
                                {topic.gpatWeightage && (
                                  <div className="text-[10px] text-slate-400">
                                    GPAT Weightage: {topic.gpatWeightage}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectTopicForGeneration({
                                    courseId: crs?.id || courses[0]?.id || '',
                                    boardId: reg?.universityBoardId || boards[0]?.id || '',
                                    regulationId: reg?.id || '',
                                    semesterId: sem?.id || '',
                                    subjectId: subj.id,
                                    unitId: unit.id,
                                    topicName: topic.topicName,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 shrink-0"
                              >
                                <Sparkles className="w-3 h-3" />
                                Generate
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

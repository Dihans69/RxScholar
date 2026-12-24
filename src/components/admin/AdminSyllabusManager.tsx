import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Save,
  RotateCcw,
  School,
  GraduationCap,
  Layers,
  FileText,
  Clock,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import {
  PharmacyCourseProgram,
  UniversityBoard,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusUnit,
  SyllabusVerificationStatus,
} from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface AdminSyllabusManagerProps {
  courses: PharmacyCourseProgram[];
  boards: UniversityBoard[];
  regulations: SyllabusRegulation[];
  semesters: SyllabusSemester[];
  subjects: SyllabusSubject[];
  units: SyllabusUnit[];
  readOnly?: boolean;
  onRefreshCatalog: () => void;
}

export const AdminSyllabusManager: React.FC<AdminSyllabusManagerProps> = ({
  courses,
  boards,
  regulations,
  semesters,
  subjects,
  units,
  readOnly = false,
  onRefreshCatalog,
}) => {
  const [activeTab, setActiveTab] = useState<'courses' | 'boards' | 'regulations' | 'subjects'>('courses');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Course Form
  const [newCourseName, setNewCourseName] = useState<string>('');
  const [newCourseLevel, setNewCourseLevel] = useState<any>('undergraduate');
  const [newCourseDesc, setNewCourseDesc] = useState<string>('');

  // Board Form
  const [newBoardName, setNewBoardName] = useState<string>('');
  const [newBoardCountry, setNewBoardCountry] = useState<string>('India');
  const [newBoardIsOfficial, setNewBoardIsOfficial] = useState<boolean>(true);

  // Subject Form
  const [newSubjectName, setNewSubjectName] = useState<string>('');
  const [newSubjectCode, setNewSubjectCode] = useState<string>('');
  const [newSubjectSemId, setNewSubjectSemId] = useState<string>(semesters[0]?.id || '');
  const [newSubjectHours, setNewSubjectHours] = useState<number>(45);

  const handleAddCourse = () => {
    if (!newCourseName.trim()) return;
    const newCourse: PharmacyCourseProgram = {
      id: `course-${Date.now()}`,
      name: newCourseName,
      shortCode: newCourseName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase(),
      level: newCourseLevel,
      durationYears: newCourseLevel === 'diploma' ? 2 : newCourseLevel === 'undergraduate' ? 4 : 2,
      description: newCourseDesc || 'Official curriculum track for pharmacy learners.',
      category: 'Pharmaceutical Sciences',
    };
    PharmacyNotesService.saveSyllabusCatalog({
      courses: [...courses, newCourse],
    });
    setNewCourseName('');
    setNewCourseDesc('');
    setSuccessMsg('New academic course programme added successfully.');
    setTimeout(() => setSuccessMsg(''), 3000);
    onRefreshCatalog();
  };

  const handleAddBoard = () => {
    if (!newBoardName.trim()) return;
    const newBoard: UniversityBoard = {
      id: `board-${Date.now()}`,
      name: newBoardName,
      shortCode: newBoardName.split(' ').map(w => w[0]).join('').slice(0, 6).toUpperCase() || 'UNIV',
      country: newBoardCountry,
      isOfficialRegulatoryBody: newBoardIsOfficial,
    };
    PharmacyNotesService.saveSyllabusCatalog({
      boards: [...boards, newBoard],
    });
    setNewBoardName('');
    setSuccessMsg('New regulatory board / university added.');
    setTimeout(() => setSuccessMsg(''), 3000);
    onRefreshCatalog();
  };

  const handleAddSubject = () => {
    if (!newSubjectName.trim() || !newSubjectCode.trim()) return;
    const newSubj: SyllabusSubject = {
      id: `subj-${Date.now()}`,
      semesterId: newSubjectSemId,
      subjectCode: newSubjectCode.toUpperCase(),
      subjectName: newSubjectName,
      subjectCategory: 'pharmacology' as any,
      theoryHours: newSubjectHours,
      description: 'Curriculum course subject with standard learning outcomes.',
    };
    PharmacyNotesService.saveSyllabusCatalog({
      subjects: [...subjects, newSubj],
    });
    setNewSubjectName('');
    setNewSubjectCode('');
    setSuccessMsg('New curriculum subject added successfully.');
    setTimeout(() => setSuccessMsg(''), 3000);
    onRefreshCatalog();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-mono">
              Admin Console
            </span>
            <span className="text-xs text-slate-400">Dynamic Syllabus Engine</span>
          </div>
          <h2 className="text-xl font-bold text-white">Syllabus & Curriculum Management</h2>
          <p className="text-xs text-slate-400">
            Configure academic courses, regulatory boards (PCI, NIPER), regulation versions, subjects, and verification statuses without hardcoding.
          </p>
        </div>

        {successMsg && (
          <div className="bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            {successMsg}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-4">
        {[
          { id: 'courses', label: `Courses (${courses.length})`, icon: GraduationCap },
          { id: 'boards', label: `Universities & Boards (${boards.length})`, icon: School },
          { id: 'regulations', label: `Regulations (${regulations.length})`, icon: ShieldCheck },
          { id: 'subjects', label: `Subjects (${subjects.length})`, icon: BookOpen },
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`pb-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all ${
                isActive
                  ? 'border-teal-500 text-teal-400'
                  : 'border-transparent text-slate-400 hover:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: COURSES */}
      {activeTab === 'courses' && (
        <div className="space-y-6">
          {!readOnly && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-400" />
              Add New Academic Programme / Level
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Course Name</label>
                <input
                  type="text"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  placeholder="e.g. Pharm.D (Post Baccalaureate)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Academic Level</label>
                <select
                  value={newCourseLevel}
                  onChange={(e) => setNewCourseLevel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                >
                  <option value="diploma">Diploma Level</option>
                  <option value="undergraduate">Undergraduate (UG)</option>
                  <option value="postgraduate">Postgraduate (PG)</option>
                  <option value="doctorate">Doctorate / Ph.D</option>
                  <option value="competitive">Competitive / Exam Track</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Description</label>
                <input
                  type="text"
                  value={newCourseDesc}
                  onChange={(e) => setNewCourseDesc(e.target.value)}
                  placeholder="e.g. 3-year clinical residency program"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <button
              onClick={handleAddCourse}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              Save Academic Course
            </button>
          </div>
          )}

          {/* Current Courses List */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.map((c) => (
              <div
                key={c.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 text-teal-400">
                    {c.level}
                  </span>
                  <span className="text-xs font-mono text-slate-500">{c.id}</span>
                </div>
                <h4 className="font-bold text-sm text-white">{c.name}</h4>
                <p className="text-xs text-slate-400">{c.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: BOARDS */}
      {activeTab === 'boards' && (
        <div className="space-y-6">
          {!readOnly && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-400" />
              Add Regulatory Board / University
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Board / University Name</label>
                <input
                  type="text"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder="e.g. AICTE / NIPER Academic Council"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Country / Region</label>
                <input
                  type="text"
                  value={newBoardCountry}
                  onChange={(e) => setNewBoardCountry(e.target.value)}
                  placeholder="e.g. India"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-6">
                <input
                  type="checkbox"
                  id="isOfficial"
                  checked={newBoardIsOfficial}
                  onChange={(e) => setNewBoardIsOfficial(e.target.checked)}
                  className="rounded bg-slate-950 border-slate-800 text-teal-500"
                />
                <label htmlFor="isOfficial" className="text-xs text-slate-300 cursor-pointer">
                  Official Statutory Regulatory Body
                </label>
              </div>
            </div>

            <button
              onClick={handleAddBoard}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              Save Board / University
            </button>
          </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {boards.map((b) => (
              <div
                key={b.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                    {b.isOfficialRegulatoryBody ? 'Official Regulatory Body' : 'University'}
                  </span>
                  <span className="text-xs text-slate-400">{b.country}</span>
                </div>
                <h4 className="font-bold text-sm text-white">{b.name}</h4>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: REGULATIONS */}
      {activeTab === 'regulations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {regulations.map((r) => (
            <div
              key={r.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-300">{r.academicYear}</span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                  {r.verificationStatus}
                </span>
              </div>
              <h4 className="font-bold text-base text-white">{r.regulationName}</h4>
              <div className="text-xs text-slate-400">
                Source Document: <strong className="text-slate-300">{r.sourceDocTitle || 'Statutory PDF'}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                Verified Date: <span className="font-mono text-slate-400">{r.lastVerifiedDate}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: SUBJECTS */}
      {activeTab === 'subjects' && (
        <div className="space-y-6">
          {!readOnly && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-400" />
              Add Curriculum Subject
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Subject Name</label>
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="e.g. Pharmaceutical Biotechnology"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Course Code</label>
                <input
                  type="text"
                  value={newSubjectCode}
                  onChange={(e) => setNewSubjectCode(e.target.value)}
                  placeholder="e.g. BP605T"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 font-mono uppercase"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Semester</label>
                <select
                  value={newSubjectSemId}
                  onChange={(e) => setNewSubjectSemId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.semesterName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1.5 block">Theory Hours</label>
                <input
                  type="number"
                  value={newSubjectHours}
                  onChange={(e) => setNewSubjectHours(parseInt(e.target.value) || 45)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <button
              onClick={handleAddSubject}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              Save Subject
            </button>
          </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.map((s) => (
              <div
                key={s.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold font-mono px-2 py-0.5 rounded bg-teal-500/10 text-teal-300 border border-teal-500/20">
                    {s.subjectCode}
                  </span>
                  <span className="text-xs text-slate-400">{s.theoryHours || 45} Hours</span>
                </div>
                <h4 className="font-bold text-sm text-white">{s.subjectName}</h4>
                <p className="text-xs text-slate-400">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Sparkles,
  Layers,
  GraduationCap,
  TrendingUp,
  FileText,
  Clock,
  ShieldCheck,
  Search,
  Plus,
  HelpCircle,
  Bookmark,
  Archive,
  FileUp,
  Wand2,
  Library,
  LayoutDashboard,
  ChevronRight,
  ExternalLink,
  RotateCw,
} from 'lucide-react';
import type {
  PharmacyCourseProgram,
  UniversityBoard,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusUnit,
  GeneratedPharmacyNote,
  PharmacyNoteTemplateConfig,
  PharmacyMembershipTierLimit,
  PharmacyLearningProgressSummary,
  PharmacyUserSyllabus,
} from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';
import { SyllabusSelectionWizard } from './SyllabusSelectionWizard';
import { PharmacySyllabusLibraryView } from './PharmacySyllabusLibraryView';
import { PharmacyNoteWorkspaceEditor } from './PharmacyNoteWorkspaceEditor';
import { ExamPrepAndRevisionView } from './ExamPrepAndRevisionView';
import { MySyllabusManagerView } from './MySyllabusManagerView';
import { LearningProgressDashboard } from './LearningProgressDashboard';

interface PharmacyNotesGeneratorDashboardProps {
  onOpenResearchAcademy?: (topic: string) => void;
  onOpenCompoundDb?: (compoundName: string) => void;
  initialTopicQuery?: string;
}

type StudioArea =
  | 'overview'
  | 'wizard'
  | 'my-notes'
  | 'explore-subjects'
  | 'my-syllabus'
  | 'topic-notes'
  | 'exam-prep'
  | 'flashcards'
  | 'revision-mode'
  | 'ai-tools'
  | 'saved-references'
  | 'recently-viewed'
  | 'progress'
  | 'workspace';

export const PharmacyNotesGeneratorDashboard: React.FC<PharmacyNotesGeneratorDashboardProps> = ({
  onOpenResearchAcademy,
  onOpenCompoundDb,
  initialTopicQuery,
}) => {
  const [activeArea, setActiveArea] = useState<StudioArea>(
    initialTopicQuery ? 'wizard' : 'overview'
  );
  const [catalog, setCatalog] = useState<{
    courses: PharmacyCourseProgram[];
    boards: UniversityBoard[];
    regulations: SyllabusRegulation[];
    semesters: SyllabusSemester[];
    subjects: SyllabusSubject[];
    units: SyllabusUnit[];
  }>(() => PharmacyNotesService.getSyllabusCatalog());

  const [templates, setTemplates] = useState<PharmacyNoteTemplateConfig[]>(() =>
    PharmacyNotesService.getCachedTemplates()
  );
  const [tier, setTier] = useState<PharmacyMembershipTierLimit>(() =>
    PharmacyNotesService.getCachedTier()
  );
  const [progressSummary, setProgressSummary] = useState<PharmacyLearningProgressSummary | null>(
    () => PharmacyNotesService.getCachedProgressSummary()
  );
  const [savedNotes, setSavedNotes] = useState<GeneratedPharmacyNote[]>(() =>
    PharmacyNotesService.getAllSavedNotes()
  );
  const [userSyllabi, setUserSyllabi] = useState<PharmacyUserSyllabus[]>([]);
  const [activeNote, setActiveNote] = useState<GeneratedPharmacyNote | null>(null);
  const [wizardPreSelectedTopic, setWizardPreSelectedTopic] = useState<any>(
    initialTopicQuery ? { topicName: initialTopicQuery } : null
  );

  // My Notes filters
  const [notesSearch, setNotesSearch] = useState('');
  const [notesOriginFilter, setNotesOriginFilter] = useState<string>('all');
  const [notesBookmarkedOnly, setNotesBookmarkedOnly] = useState(false);
  const [notesArchivedOnly, setNotesArchivedOnly] = useState(false);
  const [examPrepTargetNoteId, setExamPrepTargetNoteId] = useState<string | undefined>(undefined);

  const loadAll = async () => {
    try {
      const [boot, notes, syllabi] = await Promise.all([
        PharmacyNotesService.bootstrap(),
        PharmacyNotesService.fetchNotes(),
        PharmacyNotesService.fetchUserSyllabi().catch(() => []),
      ]);
      if (boot.catalog) setCatalog(boot.catalog);
      if (boot.templates) setTemplates(boot.templates);
      if (boot.tier) setTier(boot.tier);
      if (boot.progress) setProgressSummary(boot.progress);
      setSavedNotes(notes);
      setUserSyllabi(syllabi);
      if (!activeNote && notes.length > 0) {
        setActiveNote(notes[0]);
      }
    } catch (err) {
      console.warn('Pharmacy Notes Studio bootstrap fallback:', err);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleOpenNote = async (note: GeneratedPharmacyNote) => {
    setActiveNote(note);
    setActiveArea('workspace');
    try {
      const res = await PharmacyNotesService.getNoteWithMeta(note.id);
      if (res.note) setActiveNote(res.note);
    } catch {
      // Keep optimistic note visible
    }
  };

  const handleCreateBlankNote = async () => {
    try {
      const created = await PharmacyNotesService.createNoteRemote({
        title: 'Untitled Pharmacy Study Note',
        topicName: 'Custom Study Topic',
        subjectName: 'Pharmaceutical Sciences',
        subjectCode: 'CUSTOM',
        originType: 'user-created',
        sections: [
          {
            id: `sec-${Date.now()}`,
            type: 'custom',
            title: '1. Core Concept & Summary',
            content: 'Start typing your personal pharmacy lecture notes or revision summary here.',
            isAiGenerated: false,
            userModified: true,
          },
        ],
      });
      setSavedNotes((prev) => [created, ...prev]);
      setActiveNote(created);
      setActiveArea('workspace');
    } catch (err) {
      console.warn('Blank note creation failed:', err);
    }
  };

  const filteredNotes = useMemo(() => {
    const q = notesSearch.toLowerCase().trim();
    return savedNotes.filter((n) => {
      if (notesArchivedOnly ? !n.isArchived : n.isArchived) return false;
      if (notesBookmarkedOnly && !n.isBookmarked) return false;
      if (notesOriginFilter !== 'all' && (n.originType || 'ai-generated') !== notesOriginFilter) {
        return false;
      }
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.topicName.toLowerCase().includes(q) ||
        n.subjectName.toLowerCase().includes(q) ||
        (n.folderName || '').toLowerCase().includes(q) ||
        (n.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [savedNotes, notesSearch, notesOriginFilter, notesBookmarkedOnly, notesArchivedOnly]);

  const recentlyViewedNotes = useMemo(
    () =>
      [...savedNotes]
        .filter((n) => n.lastViewedAt)
        .sort(
          (a, b) =>
            new Date(b.lastViewedAt || b.updatedAt).getTime() -
            new Date(a.lastViewedAt || a.updatedAt).getTime()
        ),
    [savedNotes]
  );

  const aggregatedReferences = useMemo(() => {
    const map = new Map<string, { ref: any; noteTitle: string; noteId: string }>();
    savedNotes.forEach((n) => {
      (n.verifiedSources || []).forEach((src) => {
        const key = src.pmid || src.doi || src.url || src.title;
        if (!map.has(key)) {
          map.set(key, { ref: src, noteTitle: n.title, noteId: n.id });
        }
      });
    });
    return Array.from(map.values());
  }, [savedNotes]);

  const navItems: Array<{ id: StudioArea; label: string; icon: any; badge?: string | number }> = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'wizard', label: 'Generate New Notes', icon: Sparkles },
    { id: 'my-notes', label: 'My Notes', icon: FileText, badge: savedNotes.length },
    { id: 'explore-subjects', label: 'Explore Subjects', icon: BookOpen },
    { id: 'my-syllabus', label: 'My Syllabus', icon: FileUp, badge: userSyllabi.length || undefined },
    { id: 'topic-notes', label: 'Topic-Wise Notes', icon: Library },
    { id: 'exam-prep', label: 'Exam Prep & MCQs', icon: HelpCircle },
    { id: 'flashcards', label: 'Flashcards', icon: Layers },
    { id: 'revision-mode', label: 'Revision Mode', icon: RotateCw },
    { id: 'ai-tools', label: 'AI Study Tools & Diagrams', icon: Wand2 },
    { id: 'saved-references', label: 'Saved References', icon: ShieldCheck, badge: aggregatedReferences.length || undefined },
    { id: 'recently-viewed', label: 'Recently Viewed', icon: Clock },
    { id: 'progress', label: 'Learning Progress', icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      {/* Studio Banner & 13-Area Navigation */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950/40 to-slate-900 border border-teal-500/20 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                RxScholar AI Pharmacy Notes Studio
              </span>
              <span className="text-xs text-slate-300">
                Plan: <strong className="text-teal-300">{tier?.planName || 'Standard'}</strong> ({tier?.dailyNoteGenerations || 10}/day)
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              AI Pharmacy Notes & Learning Studio
            </h1>
            <p className="text-xs md:text-sm text-slate-300 max-w-3xl mt-1 leading-relaxed">
              Generate curriculum-aligned study notes, upload institutional syllabi, explore interactive reaction/mechanism diagrams and PubChem structures, and master topics via 9-format exam prep and SM-2 flashcards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateBlankNote}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-teal-400" />
              Blank Study Note
            </button>
            <button
              type="button"
              onClick={() => {
                setWizardPreSelectedTopic(null);
                setActiveArea('wizard');
              }}
              className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              Generate New Notes
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-4 border-t border-slate-800/80">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeArea === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveArea(item.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-teal-500/20 text-teal-200 border-teal-400'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="text-[10px] font-mono tabular-nums text-teal-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          {activeNote && (
            <button
              type="button"
              onClick={() => setActiveArea('workspace')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                activeArea === 'workspace'
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400'
                  : 'bg-slate-900/70 text-amber-300 border-slate-800 hover:border-amber-500/40'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Active Note Studio
            </button>
          )}
        </div>
      </div>

      {/* AREA 1: DASHBOARD OVERVIEW */}
      {activeArea === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="text-xs text-slate-400">Saved Study Notes</div>
              <div className="text-2xl font-extrabold text-white font-mono tabular-nums mt-1">
                {savedNotes.length}
              </div>
              <button
                type="button"
                onClick={() => setActiveArea('my-notes')}
                className="text-xs text-teal-400 font-semibold mt-2 hover:underline"
              >
                Open My Notes →
              </button>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="text-xs text-slate-400">Uploaded Syllabi</div>
              <div className="text-2xl font-extrabold text-white font-mono tabular-nums mt-1">
                {userSyllabi.length}
              </div>
              <button
                type="button"
                onClick={() => setActiveArea('my-syllabus')}
                className="text-xs text-teal-400 font-semibold mt-2 hover:underline"
              >
                Upload / Manage Syllabus →
              </button>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="text-xs text-slate-400">Quiz Mastery Avg</div>
              <div className="text-2xl font-extrabold text-amber-300 font-mono tabular-nums mt-1">
                {progressSummary ? `${progressSummary.averageQuizScorePercent}%` : '0%'}
              </div>
              <button
                type="button"
                onClick={() => setActiveArea('exam-prep')}
                className="text-xs text-teal-400 font-semibold mt-2 hover:underline"
              >
                Practice 9-Format Quizzes →
              </button>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="text-xs text-slate-400">Flashcards Due Now</div>
              <div className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums mt-1">
                {progressSummary?.flashcardsDueCount ?? 0}
              </div>
              <button
                type="button"
                onClick={() => setActiveArea('flashcards')}
                className="text-xs text-teal-400 font-semibold mt-2 hover:underline"
              >
                Start SM-2 Revision →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {savedNotes.slice(0, 3).map((note) => (
              <div
                key={note.id}
                onClick={() => handleOpenNote(note)}
                className="bg-slate-900 border border-slate-800 hover:border-teal-500/40 rounded-2xl p-5 cursor-pointer space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 font-semibold">
                    {note.originType || 'ai-generated'}
                  </span>
                  <span className="text-slate-400">{note.courseName}</span>
                </div>
                <h4 className="text-sm font-bold text-white line-clamp-2">{note.title}</h4>
                <p className="text-xs text-slate-400">
                  {note.subjectName} • {note.sections.length} sections • ~{note.wordCount} words
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AREA 2: GENERATE NEW NOTES */}
      {activeArea === 'wizard' && (
        <SyllabusSelectionWizard
          courses={catalog.courses}
          boards={catalog.boards}
          regulations={catalog.regulations}
          semesters={catalog.semesters}
          subjects={catalog.subjects}
          units={catalog.units}
          templates={templates}
          userSyllabi={userSyllabi}
          preSelectedTopic={wizardPreSelectedTopic}
          onGenerateComplete={(newNote) => {
            setSavedNotes((prev) => [newNote, ...prev.filter((n) => n.id !== newNote.id)]);
            setActiveNote(newNote);
            setActiveArea('workspace');
            loadAll();
          }}
        />
      )}

      {/* AREA 3 & 6: MY NOTES / TOPIC-WISE NOTES */}
      {(activeArea === 'my-notes' || activeArea === 'topic-notes') && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={notesSearch}
                onChange={(e) => setNotesSearch(e.target.value)}
                placeholder="Search notes by topic, subject, folder, or tag..."
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>
            <select
              value={notesOriginFilter}
              onChange={(e) => setNotesOriginFilter(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="all">All Origins</option>
              <option value="user-created">User-Created</option>
              <option value="ai-generated">AI-Generated</option>
              <option value="hybrid-edited">Hybrid-Edited</option>
              <option value="admin-published">Admin-Published</option>
            </select>
            <button
              type="button"
              onClick={() => setNotesBookmarkedOnly(!notesBookmarkedOnly)}
              className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-1 ${
                notesBookmarkedOnly
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-950 border-slate-700 text-slate-300'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> Bookmarked
            </button>
            <button
              type="button"
              onClick={() => setNotesArchivedOnly(!notesArchivedOnly)}
              className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-1 ${
                notesArchivedOnly
                  ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                  : 'bg-slate-950 border-slate-700 text-slate-300'
              }`}
            >
              <Archive className="w-3.5 h-3.5" /> Archived
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => handleOpenNote(note)}
                className="bg-slate-900 border border-slate-800 hover:border-teal-500/40 rounded-2xl p-5 cursor-pointer space-y-3 transition"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 border border-teal-500/25 font-bold">
                    {note.originType || 'ai-generated'}
                  </span>
                  <span className="text-slate-400">{note.courseName}</span>
                </div>
                <div>
                  <h4 className="font-bold text-sm text-white line-clamp-2">{note.title}</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    {note.subjectName} • {note.topicName}
                  </p>
                  {note.folderName && (
                    <p className="text-[11px] text-amber-300 mt-1">Folder: {note.folderName}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                  <span>~{note.wordCount} words</span>
                  <span className="text-teal-400 font-semibold flex items-center gap-1">
                    Open Workspace <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AREA 4: EXPLORE SUBJECTS */}
      {activeArea === 'explore-subjects' && (
        <PharmacySyllabusLibraryView
          courses={catalog.courses}
          boards={catalog.boards}
          regulations={catalog.regulations}
          semesters={catalog.semesters}
          subjects={catalog.subjects}
          units={catalog.units}
          publishedNotes={savedNotes}
          onOpenPublishedNote={handleOpenNote}
          onSelectTopicForGeneration={(topicData) => {
            setWizardPreSelectedTopic(topicData);
            setActiveArea('wizard');
          }}
        />
      )}

      {/* AREA 5: MY SYLLABUS */}
      {activeArea === 'my-syllabus' && (
        <MySyllabusManagerView
          onSyllabiChanged={loadAll}
          onGenerateNotesForTopic={(payload) => {
            setWizardPreSelectedTopic(payload);
            setActiveArea('wizard');
          }}
        />
      )}

      {/* AREA 7, 8, 9: EXAM PREP / FLASHCARDS / REVISION MODE */}
      {(activeArea === 'exam-prep' ||
        activeArea === 'flashcards' ||
        activeArea === 'revision-mode') && (
        <ExamPrepAndRevisionView
          notes={savedNotes}
          initialMode={activeArea === 'exam-prep' ? 'exam-prep' : 'flashcards'}
          preSelectedNoteId={examPrepTargetNoteId || activeNote?.id}
          onProgressUpdated={loadAll}
        />
      )}

      {/* AREA 10: AI STUDY TOOLS & DIAGRAMS */}
      {activeArea === 'ai-tools' && (
        activeNote ? (
          <PharmacyNoteWorkspaceEditor
            note={activeNote}
            onUpdateNote={(upd) => {
              setActiveNote(upd);
              setSavedNotes((prev) => prev.map((n) => (n.id === upd.id ? upd : n)));
            }}
            onBackToLibrary={() => setActiveArea('my-notes')}
            onNavigateTopic={(topic) => {
              setWizardPreSelectedTopic({ topicName: topic });
              setActiveArea('wizard');
            }}
            onOpenExamPrepForNote={(noteId, mode) => {
              setExamPrepTargetNoteId(noteId);
              setActiveArea(mode);
            }}
            onOpenResearchAcademy={onOpenResearchAcademy}
            onOpenCompoundDb={onOpenCompoundDb}
          />
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
            Open or generate any study note to use its 10 AI Study Tools, Interactive Diagrams, and PubChem Structure Workspace.
          </div>
        )
      )}

      {/* AREA 11: SAVED REFERENCES */}
      {activeArea === 'saved-references' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Saved Scientific References Across Your Library ({aggregatedReferences.length})
          </h3>
          {aggregatedReferences.length === 0 ? (
            <p className="text-xs text-slate-400">
              Verified PubMed, Europe PMC, OpenAlex, and Pharmacopoeial references from your notes appear here automatically.
            </p>
          ) : (
            <div className="space-y-2.5">
              {aggregatedReferences.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{item.ref.title}</div>
                    <div className="text-slate-400 mt-0.5">
                      {item.ref.publicationOrDb} • {item.ref.yearOrDate || 'Recent'} • From note: {item.noteTitle}
                    </div>
                  </div>
                  {item.ref.url && (
                    <a
                      href={item.ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 font-semibold flex items-center gap-1"
                    >
                      Open Source <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AREA 12: RECENTLY VIEWED */}
      {activeArea === 'recently-viewed' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-400" />
            Recently Studied Notes ({recentlyViewedNotes.length})
          </h3>
          {recentlyViewedNotes.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              Notes you open in the Active Study Workspace will appear here with timestamps.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentlyViewedNotes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => handleOpenNote(note)}
                  className="bg-slate-900 border border-slate-800 hover:border-teal-500/40 rounded-2xl p-4 cursor-pointer space-y-2"
                >
                  <div className="text-[11px] text-slate-400">
                    Viewed: {new Date(note.lastViewedAt || note.updatedAt).toLocaleString()}
                  </div>
                  <div className="text-sm font-bold text-white line-clamp-2">{note.title}</div>
                  <div className="text-xs text-teal-300">{note.subjectName}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AREA 13: LEARNING PROGRESS */}
      {activeArea === 'progress' && (
        <LearningProgressDashboard
          summary={progressSummary}
          onRefresh={loadAll}
          onLaunchAction={(actionType, topic, subjectName) => {
            if (actionType === 'flashcards') {
              setActiveArea('flashcards');
            } else if (actionType === 'quiz') {
              setActiveArea('exam-prep');
            } else {
              setWizardPreSelectedTopic({ topicName: topic, subjectName });
              setActiveArea('wizard');
            }
          }}
        />
      )}

      {/* ACTIVE WORKSPACE */}
      {activeArea === 'workspace' && activeNote && (
        <PharmacyNoteWorkspaceEditor
          note={activeNote}
          onUpdateNote={(updated) => {
            setActiveNote(updated);
            setSavedNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
          }}
          onDeleteNote={(deletedId) => {
            const remaining = savedNotes.filter((n) => n.id !== deletedId);
            setSavedNotes(remaining);
            setActiveNote(remaining[0] || null);
            setActiveArea('my-notes');
          }}
          onDuplicateNote={(dup) => {
            setSavedNotes((prev) => [dup, ...prev]);
            setActiveNote(dup);
          }}
          onBackToLibrary={() => setActiveArea('my-notes')}
          onNavigateTopic={(topic) => {
            setWizardPreSelectedTopic({ topicName: topic });
            setActiveArea('wizard');
          }}
          onOpenExamPrepForNote={(noteId, mode) => {
            setExamPrepTargetNoteId(noteId);
            setActiveArea(mode);
          }}
          onOpenResearchAcademy={onOpenResearchAcademy}
          onOpenCompoundDb={onOpenCompoundDb}
        />
      )}
    </div>
  );
};

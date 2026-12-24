import React, { useState } from 'react';
import {
  Search,
  BookOpen,
  CheckSquare,
  Pill,
  Microscope,
  ArrowRight,
  Bookmark,
  ShieldAlert,
  Factory,
  Box,
  FileText,
  Presentation,
  FlaskConical,
  CheckCircle2,
  XCircle,
  Command,
  Compass,
  Newspaper,
  Stethoscope,
} from 'lucide-react';
import {
  SubjectCategory,
  NoteItem,
  MCQItem,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
  QuestionItem,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { DailyStudyGoalTracker } from './DailyStudyGoalTracker';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';

interface HomeViewProps {
  categories: SubjectCategory[];
  notes: NoteItem[];
  mcqs: MCQItem[];
  drugs: DrugMonograph[];
  news: PharmaNewsItem[];
  research: ResearchItem[];
  questions: QuestionItem[];
  onSelectCategory: (catId: string) => void;
  onNavigateTab: (tabId: string) => void;
  onOpenNote: (note: NoteItem) => void;
  onOpenDrug: (drug: DrugMonograph) => void;
  onOpenSearch: () => void;
  onOpenCommandPalette?: () => void;
}

interface QuickActionItem {
  id: string;
  title: string;
  subtitle: string;
  tab: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: 'clinical-cases',
    title: 'Clinical Case Studies',
    subtitle: 'Diagnose patient charts & build therapeutic plans',
    tab: 'clinical-cases',
    meta: 'PPCP Practice',
    icon: Stethoscope,
    accentClass: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border-teal-200/70 dark:border-teal-800/70',
  },
  {
    id: 'industrial',
    title: 'Industrial Pharmacy Hub',
    subtitle: 'Manufacturing, cGMP, validation & 15 calculators',
    tab: 'industrial-pharmacy',
    meta: 'Production & QA',
    icon: Factory,
    accentClass: 'text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200/70 dark:border-cyan-800/70',
  },
  {
    id: 'pv-center',
    title: 'Pharmacovigilance Center',
    subtitle: 'ADR reporting, Naranjo causality & signals',
    tab: 'pharmacovigilance',
    meta: 'Drug Safety',
    icon: ShieldAlert,
    accentClass: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200/70 dark:border-rose-800/70',
  },
  {
    id: 'research-lab',
    title: 'Research & Drug Lab',
    subtitle: 'Projects, ELN, docking, ADMET & formulation',
    tab: 'research-lab',
    meta: 'Discovery',
    icon: FlaskConical,
    accentClass: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/70 dark:border-emerald-800/70',
  },
  {
    id: '3d-lab',
    title: '3D Equipment Lab',
    subtitle: 'Interactive pharma machinery & part inspection',
    tab: '3d-equipment-lab',
    meta: 'Interactive 3D',
    icon: Box,
    accentClass: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 border-sky-200/70 dark:border-sky-800/70',
  },
  {
    id: 'notes-mcq',
    title: 'Notes & Exam Prep',
    subtitle: 'Structured study notes, flashcards & GPAT MCQs',
    tab: 'notes',
    meta: 'Study Core',
    icon: BookOpen,
    accentClass: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200/70 dark:border-amber-800/70',
  },
  {
    id: 'ddi',
    title: 'Drug Interactions & DB',
    subtitle: 'DDI, food, disease & CYP450 checks',
    tab: 'drug-interactions',
    meta: 'Clinical Reference',
    icon: Pill,
    accentClass: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border-teal-200/70 dark:border-teal-800/70',
  },
  {
    id: 'writing-studio',
    title: 'Writing Studio',
    subtitle: 'Academic notes, manuscripts & SOP drafts',
    tab: 'writing-studio',
    meta: 'Authoring',
    icon: FileText,
    accentClass: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/70 dark:border-indigo-800/70',
  },
  {
    id: 'ppt-maker',
    title: 'PPT & Slide Studio',
    subtitle: 'Generate and export downloadable slide decks',
    tab: 'ppt-maker',
    meta: 'Presentations',
    icon: Presentation,
    accentClass: 'text-violet-700 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50 border-violet-200/70 dark:border-violet-800/70',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  categories,
  notes,
  mcqs,
  drugs,
  news,
  research,
  questions,
  onSelectCategory,
  onNavigateTab,
  onOpenNote,
  onOpenDrug,
  onOpenSearch,
  onOpenCommandPalette,
}) => {
  const { user, toggleBookmark, isBookmarked, recordMCQResult } = useAuth();
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const dailyMCQ = mcqs?.[0] || null;
  const drugSpotlight = drugs?.find((d) => d.id === 'drug-atorvastatin') || drugs?.[0] || null;

  const firstName = user?.displayName?.split(' ')[0] || 'Scholar';
  const completedCount = user?.mcqsCompletedCount ?? 0;
  const correctCount = user?.mcqsCorrectCount ?? 0;
  const accuracyPct = completedCount > 0 ? Math.round((correctCount / completedCount) * 100) : 0;

  const handleMCQSubmit = (optId: string) => {
    if (showExplanation || !dailyMCQ) return;
    setSelectedOption(optId);
    const isCorrect = optId === dailyMCQ.correctOptionId;
    setShowExplanation(true);
    recordMCQResult(isCorrect);
  };

  const handleQuickSearchClick = () => {
    if (onOpenCommandPalette) {
      onOpenCommandPalette();
    } else {
      onOpenSearch();
    }
  };

  const recentNotes = notes.slice(0, 4);
  const recentResearch = research.slice(0, 3);
  const recentNews = news.slice(0, 2);

  return (
    <div className="space-y-8 pb-12 animate-fade-in">
      {/* 1. FOCAL HERO — Quick Action Workspace Header & Instant Search */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wide uppercase text-emerald-700 dark:text-emerald-400">
              RxScholar Workspace
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              Welcome back, {firstName}. Where are you working today?
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Jump straight into manufacturing calculations, pharmacovigilance workflows, 3D equipment inspection, drug monographs, or exam practice.
            </p>
          </div>

          <div className="flex items-center gap-6 text-left shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {completedCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">MCQs done</div>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {accuracyPct}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Accuracy</div>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
            <div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {user?.reputationPoints ?? 0}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Points</div>
            </div>
          </div>
        </div>

        {/* Shared Cross-Hub Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={handleQuickSearchClick}
            className="flex-1 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 dark:hover:border-emerald-600/60 text-left transition group cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 truncate">
              <Search className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0" />
              <span className="truncate">
                Search drugs, granulation, GMP, targets, notes, or jump to any hub...
              </span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded">
              <Command className="w-3 h-3" />K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <span>Full Search</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {notes.length} notes · {mcqs.length} MCQs · {drugs.length} monographs · {research.length} papers · {questions.length} Q&amp;A threads
        </p>
      </section>

      {/* 2. PRIMARY QUICK ACTION HUB LAUNCHER */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            Quick Actions
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('explore')}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Explore all tools</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="group text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/70 dark:hover:border-emerald-600/70 transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={`p-2 rounded-lg border ${item.accentClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition shrink-0" />
                </div>

                <div className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {item.meta}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Secondary single-row utility links */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
          <button type="button" onClick={() => onNavigateTab('mcqs')} className="hover:text-emerald-700 dark:hover:text-emerald-400 font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <CheckSquare className="w-3.5 h-3.5" /> Practice MCQs
          </button>
          <button type="button" onClick={() => onNavigateTab('exam-prep')} className="hover:text-emerald-700 dark:hover:text-emerald-400 font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Compass className="w-3.5 h-3.5" /> Exam Prep Center
          </button>
          <button type="button" onClick={() => onNavigateTab('research-academy')} className="hover:text-emerald-700 dark:hover:text-emerald-400 font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Microscope className="w-3.5 h-3.5" /> Research Academy
          </button>
          <button type="button" onClick={() => onNavigateTab('compounds')} className="hover:text-emerald-700 dark:hover:text-emerald-400 font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <FlaskConical className="w-3.5 h-3.5" /> Chemical Compounds
          </button>
          <button type="button" onClick={() => onNavigateTab('medicines')} className="hover:text-emerald-700 dark:hover:text-emerald-400 font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Pill className="w-3.5 h-3.5" /> Medicines Database
          </button>
          <button type="button" onClick={() => onNavigateTab('saved')} className="hover:text-emerald-700 dark:hover:text-emerald-400 font-medium inline-flex items-center gap-1.5 cursor-pointer">
            <Bookmark className="w-3.5 h-3.5" /> Saved Library
          </button>
        </div>
      </section>

      {/* 3. DAILY FOCUS ROW — Challenge MCQ + Goal Tracker & Drug Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Challenge MCQ */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                Daily Practice Question
              </p>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                {dailyMCQ ? dailyMCQ.topic : 'Quick Recall Challenge'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('mcqs')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
            >
              More MCQs
            </button>
          </div>

          {dailyMCQ ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                {dailyMCQ.question}
              </p>

              <div className="space-y-2">
                {dailyMCQ.options.map((opt) => {
                  const isSelected = selectedOption === opt.id;
                  const isCorrect = opt.id === dailyMCQ.correctOptionId;
                  let styleClass =
                    'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600';

                  if (showExplanation) {
                    if (isCorrect) {
                      styleClass =
                        'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                    } else if (isSelected) {
                      styleClass =
                        'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-200';
                    } else {
                      styleClass =
                        'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={showExplanation}
                      onClick={() => handleMCQSubmit(opt.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${styleClass}`}
                    >
                      <span className="flex items-start gap-2.5">
                        <span className="font-mono text-xs font-semibold uppercase opacity-70 mt-0.5">
                          {opt.id}.
                        </span>
                        <span>{opt.text}</span>
                      </span>
                      {showExplanation && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {showExplanation && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {showExplanation && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {selectedOption === dailyMCQ.correctOptionId ? 'Correct' : 'Explanation'}
                  </div>
                  <p>{dailyMCQ.explanation}</p>
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {dailyMCQ.difficulty} · {dailyMCQ.pyqExamYear || 'Core Pharmacy'}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Open the MCQ Bank to start practicing exam questions.
            </p>
          )}
        </div>

        {/* Right Column: Study Goal Tracker + Drug Spotlight */}
        <div className="lg:col-span-5 space-y-5">
          <DailyStudyGoalTracker />

          {drugSpotlight && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">
                    Monograph Spotlight
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    {drugSpotlight.genericName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {drugSpotlight.therapeuticClass} · {drugSpotlight.pharmacologicalClass}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleBookmark({
                      itemType: 'drug',
                      itemId: drugSpotlight.id,
                      itemTitle: drugSpotlight.genericName,
                      itemSubject: drugSpotlight.therapeuticClass,
                    })
                  }
                  className={`p-2 rounded-lg border transition cursor-pointer ${
                    isBookmarked(drugSpotlight.id)
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                  aria-label="Bookmark monograph"
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked(drugSpotlight.id) ? 'fill-current' : ''}`} />
                </button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                {drugSpotlight.mechanismOfAction}
              </p>

              <button
                type="button"
                onClick={() => onOpenDrug(drugSpotlight)}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open full monograph</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. SUBJECTS & RECENT CONTENT */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Core Subjects */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              Browse by Subject
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('notes')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              All notes
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.slice(0, 7).map((cat) => {
              const count = notes.filter((n) => n.subjectId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-emerald-700 dark:hover:text-emerald-400 transition group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                      {cat.name}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums text-slate-400">
                    <span>{count}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition text-emerald-600 dark:text-emerald-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Notes & Research Feed */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                Recent Study Notes
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('notes')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onOpenNote(note)}
                  className="w-full py-2.5 text-left flex items-center justify-between gap-4 group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                      {note.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {note.topic} · {note.readingTimeMinutes || 5} min read
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 transition" />
                </button>
              ))}
            </div>
          </div>

          {(recentResearch.length > 0 || recentNews.length > 0) && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Newspaper className="w-4 h-4 text-slate-400" />
                  Research &amp; Pharma Updates
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('research')}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Research feed
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentResearch.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateTab('research')}
                    className="w-full py-2 text-left flex items-center justify-between gap-3 group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.journal} · {item.publicationYear || new Date(item.publicationDate).getFullYear()}
                      </div>
                    </div>
                  </button>
                ))}
                {recentNews.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateTab('news')}
                    className="w-full py-2 text-left flex items-center justify-between gap-3 group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        News · {item.source}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <AdSlotRenderer placement="home-feed-top" currentTab="home" onNavigateTab={onNavigateTab} />
    </div>
  );
};

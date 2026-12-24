import React, { useState, useMemo } from 'react';
import {
  User,
  Bookmark,
  Award,
  BookOpen,
  FileText,
  Pill,
  Atom,
  Flame,
  TrendingUp,
  Settings,
  Bell,
  Lock,
  Eye,
  CheckCircle2,
  Calendar,
  Briefcase,
  Layers,
  ChevronRight,
  GraduationCap,
  Sparkles,
  ShieldCheck,
  Trophy,
  CheckSquare,
  Target,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Bar,
  Line,
} from 'recharts';
import {
  UserProfile,
  NoteItem,
  ResearchItem,
  MedicineProduct,
  ChemicalCompound,
  ExamAttempt,
  UserFeedPreferences,
} from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { ScholarAchievementsSection } from './ScholarAchievementsSection';
import { DailyStudyGoalBanner } from './DailyStudyGoalBanner';
import { AchievementService } from '../../services/achievementService';

interface MyRxScholarDashboardViewProps {
  currentUser?: UserProfile | null;
  savedNotes?: NoteItem[];
  savedPapers?: ResearchItem[];
  savedMedicines?: MedicineProduct[];
  savedCompounds?: ChemicalCompound[];
  onNavigateToTab?: (tab: string, targetId?: string) => void;
  onOpenNote?: (note: NoteItem) => void;
  onOpenMedicine?: (med: MedicineProduct) => void;
  onOpenCompound?: (comp: ChemicalCompound) => void;
}

export const MyRxScholarDashboardView: React.FC<MyRxScholarDashboardViewProps> = ({
  currentUser,
  savedNotes = [],
  savedPapers = [],
  savedMedicines = [],
  savedCompounds = [],
  onNavigateToTab,
  onOpenNote,
  onOpenMedicine,
  onOpenCompound,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'achievements' | 'bookmarks' | 'performance' | 'research' | 'settings'>('overview');

  // Load Exam Attempts from localStorage
  const examAttempts: ExamAttempt[] = useMemo(() => {
    try {
      const saved = localStorage.getItem('rxscholar_exam_attempts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }, []);

  // Preferences state
  const [preferences, setPreferences] = useState<UserFeedPreferences>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_feed_prefs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      selectedSubjects: ['pharmacology', 'pharmaceutics', 'medicinal-chemistry', 'pharmacovigilance'],
      followedTopics: ['Beta-Lactams', 'GLP-1 Agonists', 'HPLC SST', 'Schedule M'],
      savedItemIds: [],
      hiddenItemIds: [],
      notifyOnNewPapers: true,
      notifyOnRegulatoryAlerts: true,
      notifyOnEvents: true,
      notifyOnJobs: true,
      profilePrivacy: 'public',
    };
  });

  const handleSavePreferences = (newPrefs: UserFeedPreferences) => {
    setPreferences(newPrefs);
    try {
      localStorage.setItem('rxscholar_feed_prefs', JSON.stringify(newPrefs));
    } catch {}
  };

  // Performance calculations
  const totalSavedCount = savedNotes.length + savedPapers.length + savedMedicines.length + savedCompounds.length;
  const avgExamScore = examAttempts.length > 0
    ? Math.round(examAttempts.reduce((acc, a) => acc + a.percentage, 0) / examAttempts.length)
    : 0;

  // Weak topics extracted from exam history
  const allWeakTopics = useMemo(() => {
    const map: Record<string, number> = {};
    examAttempts.forEach((a) => {
      a.weakTopics.forEach((t) => {
        map[t] = (map[t] || 0) + 1;
      });
    });
    return Object.keys(map).slice(0, 5);
  }, [examAttempts]);

  return (
    <div id="my-rxscholar-dashboard-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Hero Profile Banner */}
      <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-emerald-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-teal-800/40">
        <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 p-0.5 shadow-lg flex-shrink-0">
              <div className="w-full h-full bg-slate-900 rounded-2xl flex items-center justify-center font-bold text-2xl text-teal-300">
                {currentUser?.displayName ? currentUser.displayName.charAt(0).toUpperCase() : 'P'}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {currentUser?.displayName || 'Pharmacy Scholar'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 capitalize">
                  {currentUser?.role || 'Student Scholar'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-teal-100/80">
                {currentUser?.institution || 'Faculty of Pharmacy'} • {currentUser?.specialization || 'B.Pharm / M.Pharm Research Scholar'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 flex items-center gap-2.5">
              <Flame className="w-5 h-5 text-amber-400 fill-current" />
              <div>
                <div className="text-xs text-teal-200">Study Streak</div>
                <div className="text-lg font-bold text-white tabular-nums">{currentUser?.studyStreak || 12} Days</div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 flex items-center gap-2.5">
              <Award className="w-5 h-5 text-emerald-400" />
              <div>
                <div className="text-xs text-teal-200">Reputation</div>
                <div className="text-lg font-bold text-white tabular-nums">{currentUser?.reputationPoints || 350} Pts</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-5">
          <DailyStudyGoalBanner
            baseStreakDays={currentUser?.studyStreak || 12}
            variant="dashboard"
          />
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex items-center gap-2 sm:gap-4 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          Dashboard Overview
        </button>
        <button
          id="achievements-tab-btn"
          onClick={() => setActiveTab('achievements')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'achievements'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Trophy className="w-4 h-4 text-amber-500" />
          Scholar Achievements & Badges
        </button>
        <button
          onClick={() => setActiveTab('bookmarks')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'bookmarks'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          Saved Library ({totalSavedCount})
        </button>
        <button
          onClick={() => setActiveTab('performance')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'performance'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          MCQ & Exam Performance
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'settings'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Settings className="w-4 h-4" />
          Interests & Privacy
        </button>
      </div>

      {/* 1. OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Quick Stat Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase">Saved Notes</span>
                <BookOpen className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">{savedNotes.length}</div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase">Research Papers</span>
                <FileText className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">{savedPapers.length}</div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase">Drugs & Formulations</span>
                <Pill className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">{savedMedicines.length}</div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase">Average Exam %</span>
                <Award className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {avgExamScore > 0 ? `${avgExamScore}%` : 'N/A'}
              </div>
            </div>
          </div>

          {/* Featured Achievements Preview Section */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                Featured Scholar Achievements
              </h3>
              <button
                onClick={() => setActiveTab('achievements')}
                className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                View All Badges ({AchievementService.getAllBadges(currentUser).filter(b => b.isUnlocked).length} Unlocked) <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {AchievementService.getAllBadges(currentUser).slice(0, 3).map((badge) => (
                <div
                  key={badge.id}
                  onClick={() => setActiveTab('achievements')}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:border-teal-400 transition-all duration-300 transform-gpu hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex items-center gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center font-bold shrink-0 shadow-xs">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{badge.title}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">+{badge.xpReward} XP</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{badge.requirementDescription}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Weak Subjects & Recommended Content */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Weak Topics */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-rose-500" />
                Target Revision Areas (From Recent Tests)
              </h3>
              {allWeakTopics.length > 0 ? (
                <div className="space-y-2.5">
                  {allWeakTopics.map((topic, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{topic}</span>
                      <button
                        onClick={() => onNavigateToTab && onNavigateToTab('notes')}
                        className="text-xs text-teal-600 dark:text-teal-400 font-semibold hover:underline flex items-center gap-1"
                      >
                        Study Notes <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                  Take mock tests in the Exam Preparation Center to diagnose subject strengths and weaknesses.
                </div>
              )}
            </div>

            {/* Smart Content Recommendations */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Recommended for You
              </h3>
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl border border-teal-100 dark:border-teal-950 bg-teal-50/50 dark:bg-teal-950/20">
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">Exam Recommendation</span>
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white mt-1">
                    GPAT All-India Grand Mock Test 1
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    Matches your interest in Pharmacology and Medicinal Chemistry.
                  </p>
                  <button
                    onClick={() => onNavigateToTab && onNavigateToTab('exam-prep')}
                    className="mt-2 text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
                  >
                    Start Test <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3.5 rounded-xl border border-indigo-100 dark:border-indigo-950 bg-indigo-50/50 dark:bg-indigo-950/20">
                  <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Interactive Tool</span>
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white mt-1">
                    System Suitability Testing (SST) & Chromatography Metrology
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    Explore USP &lt;621&gt; theoretical plates and resolution formulas.
                  </p>
                  <button
                    onClick={() => onNavigateToTab && onNavigateToTab('pharma-lab')}
                    className="mt-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    Open SST Lab <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. ACHIEVEMENTS & BADGES TAB */}
      {activeTab === 'achievements' && (
        <ScholarAchievementsSection currentUser={currentUser} onNavigateToTab={onNavigateToTab} />
      )}

      {/* 2. SAVED BOOKMARKS TAB */}
      {activeTab === 'bookmarks' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-teal-600" />
            Your Saved Bookmarks
          </h3>

          <div className="space-y-4">
            {savedNotes.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Saved Notes ({savedNotes.length})</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedNotes.map((note) => (
                    <div
                      key={note.id}
                      onClick={() => onOpenNote && onOpenNote(note)}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-teal-500 cursor-pointer transition-all"
                    >
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                        {note.subjectId}
                      </span>
                      <h5 className="font-bold text-sm text-slate-900 dark:text-white mt-1.5 line-clamp-1">{note.title}</h5>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1">{note.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {savedMedicines.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Saved Medicines ({savedMedicines.length})</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedMedicines.map((med) => (
                    <div
                      key={med.id}
                      onClick={() => onOpenMedicine && onOpenMedicine(med)}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-teal-500 cursor-pointer transition-all"
                    >
                      <h5 className="font-bold text-sm text-slate-900 dark:text-white">
                        {med.genericName} {med.brandNames && med.brandNames.length > 0 ? `(${med.brandNames.join(', ')})` : ''}
                      </h5>
                      <p className="text-xs text-slate-500 mt-1">{med.therapeuticClass}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. PERFORMANCE TAB */}
      {activeTab === 'performance' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500" />
                  Study Streak, Completed MCQs &amp; Mastery Score (%)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily study streak progression paired with completed MCQs and mastery accuracy percentage.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-900">
                  Streak: {currentUser?.studyStreak || 5} Days
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                  MCQs: {currentUser?.mcqsCompletedCount || 0}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                  Mastery: {currentUser?.mcqsCompletedCount ? Math.round(((currentUser.mcqsCorrectCount || 0) / currentUser.mcqsCompletedCount) * 100) : avgExamScore}%
                </span>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={Array.from({ length: 7 }, (_, idx) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (6 - idx));
                    const iso = d.toISOString().slice(0, 10);
                    const matching = examAttempts.filter((a) => typeof a.completedAt === 'string' && a.completedAt.startsWith(iso));
                    const streakCount = Math.max(0, (currentUser?.studyStreak || 5) - (6 - idx));
                    const mcqs = matching.length > 0
                      ? matching.reduce((s, a) => s + ((a.correctCount || 0) + (a.incorrectCount || 0)), 0)
                      : (examAttempts.length === 0 ? Math.max(2, Math.round(((currentUser?.mcqsCompletedCount || 28) / 7)) + (idx % 3) - 1) : 0);
                    const basePct = currentUser?.mcqsCompletedCount
                      ? Math.round(((currentUser.mcqsCorrectCount || 0) / currentUser.mcqsCompletedCount) * 100)
                      : (avgExamScore || 75);
                    const mastery = matching.length > 0
                      ? Math.round(matching.reduce((s, a) => s + (a.percentage || 0), 0) / matching.length)
                      : (mcqs > 0 ? Math.min(100, Math.max(40, basePct - 3 + idx)) : 0);
                    return {
                      day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                      streak: streakCount,
                      mcqs,
                      mastery,
                    };
                  })}
                  margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#3B82F6' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar yAxisId="left" dataKey="mcqs" name="Completed MCQs" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="left" type="monotone" dataKey="streak" name="Study Streak (Days)" stroke="#F97316" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="mastery" name="Mastery Score (%)" stroke="#3B82F6" strokeWidth={2.5} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600" />
              Simulated Exam History & Score Trends
            </h3>

            {examAttempts.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {examAttempts.map((att) => (
                  <div key={att.id} className="py-3.5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-sm text-slate-900 dark:text-white">{att.examTitle}</h5>
                      <span className="text-xs text-slate-500">
                        {new Date(att.completedAt).toLocaleDateString()} • {Math.round(att.timeSpentSeconds / 60)} mins
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-sm text-emerald-600">{att.score} / {att.totalMarks} ({att.percentage}%)</div>
                      <div className="text-xs text-slate-400">Accuracy: {att.accuracy}%</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400">
                No past examination records found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. SETTINGS & PRIVACY TAB */}
      {activeTab === 'settings' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-teal-600" />
            Interests, Privacy & Notification Controls
          </h3>

          <div className="space-y-6 text-sm">
            {/* Subject Selection */}
            <div>
              <label className="font-bold text-xs text-slate-700 dark:text-slate-300 block mb-2">
                Followed Subject Disciplines:
              </label>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_CATEGORIES.map((cat) => {
                  const isSelected = preferences.selectedSubjects.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        const updated = isSelected
                          ? preferences.selectedSubjects.filter((s) => s !== cat.id)
                          : [...preferences.selectedSubjects, cat.id];
                        handleSavePreferences({ ...preferences, selectedSubjects: updated });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                        isSelected
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notification Toggles */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <label className="font-bold text-xs text-slate-700 dark:text-slate-300 block">
                Notification Preferences:
              </label>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.notifyOnRegulatoryAlerts}
                    onChange={(e) =>
                      handleSavePreferences({ ...preferences, notifyOnRegulatoryAlerts: e.target.checked })
                    }
                    className="rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    Urgent FDA / EMA Regulatory Safety Alerts & Boxed Warnings
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.notifyOnJobs}
                    onChange={(e) =>
                      handleSavePreferences({ ...preferences, notifyOnJobs: e.target.checked })
                    }
                    className="rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    Pharma Industry & Academic Career Vacancies
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.notifyOnEvents}
                    onChange={(e) =>
                      handleSavePreferences({ ...preferences, notifyOnEvents: e.target.checked })
                    }
                    className="rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    Upcoming Pharmacy Conferences, Seminars & Workshops
                  </span>
                </label>
              </div>
            </div>

            {/* Privacy Controls */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <label className="font-bold text-xs text-slate-700 dark:text-slate-300 block mb-2">
                Profile Visibility:
              </label>
              <select
                value={preferences.profilePrivacy}
                onChange={(e) =>
                  handleSavePreferences({ ...preferences, profilePrivacy: e.target.value as any })
                }
                className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              >
                <option value="public">Public (Visible to All RxScholar Scholars)</option>
                <option value="institutional">Institutional Only (Verified Colleagues)</option>
                <option value="private">Private (Only You)</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

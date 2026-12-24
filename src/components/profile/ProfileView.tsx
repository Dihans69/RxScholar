import React, { useState, useEffect } from 'react';
import {
  User,
  Award,
  BookOpen,
  CheckSquare,
  Flame,
  ShieldCheck,
  Building,
  GraduationCap,
  Sparkles,
  Edit3,
  Check,
  RotateCcw,
  Layers,
  BarChart2,
  PieChart as PieIcon,
  TrendingUp,
  Target,
  Clock,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { UserRole, ExamAttempt } from '../../types';
import { ScholarAchievementsSection } from './ScholarAchievementsSection';
import { DailyStudyGoalBanner, fireStreakConfetti } from './DailyStudyGoalBanner';
import { systemControlService, SystemSettings } from '../../services/systemControlService';

interface ProfileViewProps {
  onOpenAuthModal: () => void;
  onNavigateTab: (tabId: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  onOpenAuthModal,
  onNavigateTab,
}) => {
  const { user, updateUserProfileData, switchDemoRole } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [sysSettings, setSysSettings] = useState<SystemSettings>(systemControlService.getSettings());
  const [claimedToday, setClaimedToday] = useState(false);
  const [streakBonusDays, setStreakBonusDays] = useState(0);
  const [streakRange, setStreakRange] = useState<'7d' | '14d' | 'subjects'>('14d');

  useEffect(() => {
    return systemControlService.subscribe(setSysSettings);
  }, []);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [targetExam, setTargetExam] = useState((user as any)?.targetExam || 'GPAT 2025');
  const [activeChartTab, setActiveChartTab] = useState<'mcqs' | 'mastery' | 'notes' | 'recall'>('mcqs');

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-12 bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-xs">
        <User className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
        <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">Sign in to RxScholar</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Track your MCQ accuracy, save bookmarks across devices, and collaborate in peer discussions.
        </p>
        <button
          onClick={onOpenAuthModal}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition"
        >
          Sign In / Choose Role
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfileData({
      displayName,
      institution,
      bio,
      ...({ targetExam } as any),
    });
    setIsEditing(false);
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'super_admin':
      case 'admin':
        return 'bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'sub-admin':
        return 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'faculty':
        return 'bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'contributor':
        return 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800';
      case 'pharmacist':
        return 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      default:
        return 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800';
    }
  };

  // Recharts Progress Data
  const mcqSubjectPerformanceData = [
    { subject: 'Pharmacology', correct: 28, incorrect: 4, accuracy: 87.5 },
    { subject: 'Pharmaceutics', correct: 18, incorrect: 3, accuracy: 85.7 },
    { subject: 'Med Chem', correct: 14, incorrect: 5, accuracy: 73.6 },
    { subject: 'Clinical Rx', correct: 22, incorrect: 2, accuracy: 91.6 },
    { subject: 'Pharmacognosy', correct: 12, incorrect: 3, accuracy: 80.0 },
    { subject: 'Jurisprudence', correct: 10, incorrect: 1, accuracy: 90.9 },
  ];

  const radarCompetencyData = [
    { subject: 'Pharmacology', userScore: 88, targetBenchmark: 80 },
    { subject: 'Pharmaceutics', userScore: 82, targetBenchmark: 75 },
    { subject: 'Med Chem', userScore: 74, targetBenchmark: 85 },
    { subject: 'Clinical Rx', userScore: 92, targetBenchmark: 80 },
    { subject: 'Pharmacognosy', userScore: 78, targetBenchmark: 70 },
    { subject: 'Calculations', userScore: 90, targetBenchmark: 85 },
  ];

  const weeklyReadingTrendData = [
    { week: 'Wk 1', notesRead: 4, studyHours: 6.5, targetHours: 5.0 },
    { week: 'Wk 2', notesRead: 7, studyHours: 9.0, targetHours: 6.0 },
    { week: 'Wk 3', notesRead: 6, studyHours: 8.2, targetHours: 6.0 },
    { week: 'Wk 4', notesRead: 11, studyHours: 14.5, targetHours: 8.0 },
    { week: 'Wk 5', notesRead: 9, studyHours: 12.0, targetHours: 8.0 },
    { week: 'Wk 6', notesRead: 14, studyHours: 16.8, targetHours: 10.0 },
    { week: 'Wk 7 (Current)', notesRead: 16, studyHours: 18.2, targetHours: 10.0 },
  ];

  const flashcardDistributionData = [
    { name: 'Mastered (≥80%)', value: 18, color: '#10B981' },
    { name: 'Reviewing (50-79%)', value: 12, color: '#3B82F6' },
    { name: 'Learning (<50%)', value: 6, color: '#F59E0B' },
  ];

  const completedMcqsTotal = user.mcqsCompletedCount ?? (user as any).mcqsSolved ?? 0;
  const correctMcqsTotal = user.mcqsCorrectCount ?? 0;
  const baseStreakDays = user.studyStreak ?? (user as any).studyStreakDays ?? 5;
  const currentStreakDays = baseStreakDays + streakBonusDays;
  const computedMasteryPct =
    completedMcqsTotal > 0
      ? Math.round((correctMcqsTotal / completedMcqsTotal) * 1000) / 10
      : (user as any).mcqAccuracy ?? 0;

  // Merge any stored exam attempts into daily streak + MCQ + mastery telemetry
  const storedExamAttempts: ExamAttempt[] = (() => {
    try {
      const raw = localStorage.getItem('rxscholar_exam_attempts');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  })();

  const hasStoredAttempts = storedExamAttempts.length > 0;
  const dailyProgressSeries = (() => {
    const daysCount = streakRange === '7d' ? 7 : 14;
    const rows: Array<{
      label: string;
      streakDay: number;
      completedMcqs: number;
      masteryPct: number;
    }> = [];
    const today = new Date();
    const baseDailyMcqs = Math.max(2, Math.round(completedMcqsTotal / 14));
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const dayAttempts = storedExamAttempts.filter(
        (a) => typeof a.completedAt === 'string' && a.completedAt.startsWith(isoDay)
      );
      const streakPosition = Math.max(0, currentStreakDays - i);
      if (dayAttempts.length > 0) {
        const mcqsForDay = dayAttempts.reduce(
          (sum, a) => sum + ((a.correctCount || 0) + (a.incorrectCount || 0)),
          0
        );
        const avgPct =
          Math.round(
            (dayAttempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / dayAttempts.length) * 10
          ) / 10;
        rows.push({
          label,
          streakDay: streakPosition,
          completedMcqs: mcqsForDay,
          masteryPct: avgPct,
        });
      } else {
        const dayIndex = daysCount - 1 - i;
        const activeOnDay = i < currentStreakDays;
        const mcqsCount = hasStoredAttempts
          ? 0
          : activeOnDay
          ? Math.max(2, baseDailyMcqs + ((dayIndex * 3) % 7) - 2)
          : (dayIndex % 3 === 0 ? 2 : 0);
        const baselineMastery = computedMasteryPct > 0 ? computedMasteryPct : 72;
        const mastery =
          mcqsCount > 0
            ? Math.min(100, Math.max(40, Math.round((baselineMastery - 4 + (dayIndex % 6) * 1.4) * 10) / 10))
            : 0;
        rows.push({
          label,
          streakDay: activeOnDay ? streakPosition : 0,
          completedMcqs: mcqsCount,
          masteryPct: mastery,
        });
      }
    }
    return rows;
  })();

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Profile Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6 transition-colors">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-700 dark:bg-emerald-600 text-white font-bold font-serif text-2xl flex items-center justify-center shadow-md shadow-emerald-900/20">
              {user.displayName ? user.displayName.charAt(0) : 'R'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold font-serif text-slate-900 dark:text-white">
                  {user.displayName}
                </h1>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${getRoleBadge(
                    user.role
                  )}`}
                >
                  {user.role}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{user.email}</p>
              {user.institution && (
                <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mt-1">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  <span>{user.institution}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
            </button>
            <button
              onClick={onOpenAuthModal}
              className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-emerald-700 dark:hover:bg-emerald-500 text-white dark:text-slate-900 text-xs font-semibold transition"
            >
              Switch Role
            </button>
          </div>
        </div>

        {/* Bio & Target Goal */}
        {isEditing ? (
          <form onSubmit={handleSaveProfile} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  University / Pharmacy Institution
                </label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Target Licensure / Board Exam
                </label>
                <input
                  type="text"
                  value={targetExam}
                  onChange={(e) => setTargetExam(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Bio & Academic Interests
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="e.g. PharmD student focused on clinical pharmacokinetics and infectious disease therapeutics..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 font-sans"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {user.bio ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-sans">{user.bio}</p>
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 italic">No bio added yet.</p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Exam Focus: <strong>{(user as any).targetExam || 'GPAT / NAPLEX'}</strong>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Learning & Academic Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1 transition-colors">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold">Reputation</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-serif tabular-nums text-slate-900 dark:text-white">
            {user.reputationPoints || 120} XP
          </div>
          <span className="text-[10px] text-slate-400">Scholar Tier 2</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1 transition-colors">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold">Completed MCQs</span>
            <CheckSquare className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-serif tabular-nums text-emerald-600 dark:text-emerald-400">
            {completedMcqsTotal}
          </div>
          <span className="text-[10px] text-slate-400 tabular-nums">
            Mastery Score: {computedMasteryPct}%
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1 transition-colors">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold">Daily Study Streak</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-bold font-serif tabular-nums text-orange-600 dark:text-orange-400">
            {currentStreakDays} Days
          </div>
          <span className="text-[10px] text-slate-400">Active Study Streak</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1 transition-colors">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold">Notes Read</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold font-serif tabular-nums text-blue-600 dark:text-blue-400">
            16 / 20
          </div>
          <button
            onClick={() => onNavigateTab('notes')}
            className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Browse Syllabus Notes →
          </button>
        </div>
      </div>

      {/* Daily Study Goal & Celebratory Streak Tracker */}
      <DailyStudyGoalBanner
        baseStreakDays={baseStreakDays}
        variant="profile"
        onStreakGoalReached={(nextStreak) => setStreakBonusDays(Math.max(0, nextStreak - baseStreakDays))}
      />

      {/* Study Streak, Completed MCQs & Mastery Score Percentage Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider mb-1">
              <Flame className="w-4 h-4" />
              <span>Daily Consistency & Mastery Telemetry</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold font-serif text-slate-900 dark:text-white">
              Study Streak, Completed MCQs &amp; Mastery Score (%)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {hasStoredAttempts
                ? `Synced with ${storedExamAttempts.length} logged MCQ / exam session(s) and your active study streak.`
                : 'Showing profile MCQ totals and daily study streak cadence. Complete an MCQ practice session to record dated exam logs.'}
            </p>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setStreakRange('14d')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                streakRange === '14d'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              14 Days
            </button>
            <button
              type="button"
              onClick={() => setStreakRange('7d')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                streakRange === '7d'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              7 Days
            </button>
            <button
              type="button"
              onClick={() => setStreakRange('subjects')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                streakRange === 'subjects'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              By Discipline
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-900/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-orange-700 dark:text-orange-300">Daily Study Streak</div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {currentStreakDays} {currentStreakDays === 1 ? 'Day' : 'Days'}
              </div>
            </div>
            <Flame className="w-6 h-6 text-orange-500 shrink-0" />
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Completed MCQs</div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {completedMcqsTotal} Solved
              </div>
            </div>
            <CheckSquare className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">Mastery Score Percentage</div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {computedMasteryPct}%
              </div>
            </div>
            <Target className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
        </div>

        {/* Combined Recharts Visualizer */}
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {streakRange === 'subjects' ? (
              <ComposedChart data={mcqSubjectPerformanceData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748B' }} />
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
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar yAxisId="left" dataKey="correct" name="Completed Correct MCQs" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="accuracy" name="Mastery Score (%)" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            ) : (
              <ComposedChart data={dailyProgressSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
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
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar yAxisId="left" dataKey="completedMcqs" name="Completed MCQs" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Line yAxisId="left" type="monotone" dataKey="streakDay" name="Study Streak (Days)" stroke="#F97316" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="masteryPct" name="Mastery Score (%)" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3.5 }} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Live Daily Login Rewards Schedule (Controlled from Admin Panel) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Daily Check-In Rewards ({sysSettings.gamification?.streakBonusMultiplier || 1.5}x Day-7 Streak Bonus)</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Collect daily RxCoins toward scholarships, pro tools, and quizzes.
            </p>
          </div>
          <button
            type="button"
            disabled={claimedToday}
            onClick={() => {
              setClaimedToday(true);
              fireStreakConfetti();
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              claimedToday
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                : 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
            }`}
          >
            {claimedToday ? '✓ Today Reward Claimed' : `Claim Day ${(currentStreakDays % 7) || 1} Reward`}
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {(sysSettings.gamification?.dailyRewards || [50, 100, 150, 200, 300, 500, 1000]).map((amt, i) => {
            const currentDay = (currentStreakDays % 7) || 1;
            const isPast = i + 1 < currentDay;
            const isToday = i + 1 === currentDay;
            return (
              <div
                key={i}
                className={`p-2 rounded-xl border text-center transition ${
                  isToday
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700 ring-1 ring-amber-400/50'
                    : isPast
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  Day {i + 1}
                </span>
                <span className="block text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                  +{amt}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 📊 RECHARTS USER PROGRESS VISUALIZER */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
              <TrendingUp className="w-4 h-4" />
              <span>Academic Performance Analytics</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold font-serif text-slate-900 dark:text-white">
              Syllabus Mastery & Study Statistics
            </h2>
          </div>

          {/* Chart View Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold overflow-x-auto custom-scrollbar">
            <button
              onClick={() => setActiveChartTab('mcqs')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                activeChartTab === 'mcqs'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              MCQ Accuracy
            </button>
            <button
              onClick={() => setActiveChartTab('mastery')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                activeChartTab === 'mastery'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Competency Radar
            </button>
            <button
              onClick={() => setActiveChartTab('notes')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                activeChartTab === 'notes'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Notes Trend
            </button>
            <button
              onClick={() => setActiveChartTab('recall')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                activeChartTab === 'recall'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Recall Mastery
            </button>
          </div>
        </div>

        {/* 1. MCQ Breakdown Bar Chart */}
        {activeChartTab === 'mcqs' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Correct vs Incorrect MCQs Answered Across Pharmaceutical Disciplines</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">Avg Accuracy: 86.5%</span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mcqSubjectPerformanceData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar dataKey="correct" name="Correct Answers" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="incorrect" name="Incorrect Answers" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 2. Competency Radar Chart */}
        {activeChartTab === 'mastery' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Personal Competency vs Licensure Target Benchmark (100-pt Scale)</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">Ready for GPAT/NAPLEX</span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarCompetencyData}>
                  <PolarGrid stroke="#94A3B8" strokeOpacity={0.3} />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#94A3B8" strokeOpacity={0.3} />
                  <Radar name="My Score" dataKey="userScore" stroke="#10B981" fill="#10B981" fillOpacity={0.4} />
                  <Radar name="Target Benchmark" dataKey="targetBenchmark" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.15} />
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
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 3. Notes Trend Area Chart */}
        {activeChartTab === 'notes' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Cumulative Notes Read & Weekly Dedicated Study Hours</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">16 Notes Completed</span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyReadingTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorNotes" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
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
                  <Area type="monotone" dataKey="studyHours" name="Study Hours Logged" stroke="#10B981" fillOpacity={1} fill="url(#colorHours)" />
                  <Area type="monotone" dataKey="notesRead" name="Notes Completed" stroke="#3B82F6" fillOpacity={1} fill="url(#colorNotes)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 4. Active Recall Distribution Donut Chart */}
        {activeChartTab === 'recall' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Spaced Repetition & Flashcard Mastery Status</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">36 Total Active Cards</span>
            </div>
            <div className="h-72 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={flashcardDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {flashcardDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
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
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Scholar Achievements & Competency Badges */}
      <ScholarAchievementsSection currentUser={user} onNavigateToTab={onNavigateTab} />

      {/* Quick Role Tester Bar */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold font-serif">Instant Role Switcher (Live Demo)</h3>
          </div>
          <span className="text-[11px] text-slate-400">Test different permission sets</span>
        </div>

        <p className="text-xs text-slate-300">
          RxScholar adapts its UI, author verification badges, and administrative moderation tools depending on your role.
        </p>

        <div className="grid grid-cols-3 gap-2 pt-2">
          {(['student', 'pharmacist', 'faculty'] as UserRole[]).map((r) => (
            <button
              key={r}
              onClick={() => switchDemoRole(r)}
              className={`p-2.5 rounded-xl border text-xs font-bold capitalize transition text-center ${
                user.role === r
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};


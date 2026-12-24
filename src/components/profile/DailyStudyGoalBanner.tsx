import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, CheckCircle2, Sparkles, Target, Plus, Trophy } from 'lucide-react';
import type { ExamAttempt } from '../../types';

const STORAGE_KEY = 'rxscholar_daily_goal_state';

interface DailyGoalPersistedState {
  date: string;
  targetMcqs: number;
  manualCompletedToday: number;
  celebratedDate: string | null;
  streakIncrementedDate: string | null;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function readStoredAttemptsToday(): number {
  try {
    const raw = localStorage.getItem('rxscholar_exam_attempts');
    if (!raw) return 0;
    const today = getTodayIso();
    const list: ExamAttempt[] = JSON.parse(raw);
    return list
      .filter((a) => typeof a.completedAt === 'string' && a.completedAt.startsWith(today))
      .reduce((sum, a) => sum + ((a.correctCount || 0) + (a.incorrectCount || 0)), 0);
  } catch {
    return 0;
  }
}

function loadGoalState(): DailyGoalPersistedState {
  const today = getTodayIso();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyGoalPersistedState;
      if (parsed.date === today) {
        return {
          date: today,
          targetMcqs: parsed.targetMcqs || 15,
          manualCompletedToday: parsed.manualCompletedToday || 0,
          celebratedDate: parsed.celebratedDate || null,
          streakIncrementedDate: parsed.streakIncrementedDate || null,
        };
      }
      return {
        date: today,
        targetMcqs: parsed.targetMcqs || 15,
        manualCompletedToday: 0,
        celebratedDate: null,
        streakIncrementedDate: null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    date: today,
    targetMcqs: 15,
    manualCompletedToday: 0,
    celebratedDate: null,
    streakIncrementedDate: null,
  };
}

export function fireStreakConfetti(): void {
  if (typeof window === 'undefined') return;
  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  try {
    confetti({
      particleCount: 55,
      spread: 68,
      origin: { y: 0.62 },
      colors: ['#10b981', '#f59e0b', '#f97316', '#06b6d4'],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore canvas errors in headless environments
  }
}

interface DailyStudyGoalBannerProps {
  baseStreakDays: number;
  variant?: 'profile' | 'dashboard';
  onStreakGoalReached?: (newStreakDays: number) => void;
}

export const DailyStudyGoalBanner: React.FC<DailyStudyGoalBannerProps> = ({
  baseStreakDays,
  variant = 'profile',
  onStreakGoalReached,
}) => {
  const [goalState, setGoalState] = useState<DailyGoalPersistedState>(loadGoalState);
  const [attemptsToday] = useState<number>(readStoredAttemptsToday);
  const [showCelebrationPulse, setShowCelebrationPulse] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const autoTriggeredRef = useRef(false);

  const completedToday = attemptsToday + goalState.manualCompletedToday;
  const goalReached = completedToday >= goalState.targetMcqs;
  const progressPct = Math.min(100, Math.round((completedToday / Math.max(1, goalState.targetMcqs)) * 100));
  const displayedStreak =
    baseStreakDays + (goalState.streakIncrementedDate === goalState.date ? 1 : 0);

  const persistState = (next: DailyGoalPersistedState) => {
    setGoalState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const triggerCelebration = (source: 'auto' | 'manual') => {
    const today = getTodayIso();
    const shouldAddStreakDay = goalState.streakIncrementedDate !== today;
    const updated: DailyGoalPersistedState = {
      ...goalState,
      celebratedDate: today,
      streakIncrementedDate: today,
    };
    persistState(updated);
    setShowCelebrationPulse(true);
    fireStreakConfetti();

    const finalStreak = baseStreakDays + 1;
    if (shouldAddStreakDay && onStreakGoalReached) {
      onStreakGoalReached(finalStreak);
    }

    setToastMessage(
      source === 'auto'
        ? `Daily study goal reached! ${finalStreak}-day streak preserved.`
        : `Celebrated ${finalStreak}-day study streak! Daily target complete.`
    );

    window.setTimeout(() => setShowCelebrationPulse(false), 1400);
    window.setTimeout(() => setToastMessage(null), 4200);
  };

  useEffect(() => {
    const today = getTodayIso();
    if (goalReached && goalState.celebratedDate !== today && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      triggerCelebration('auto');
    }
  });

  const handleLogPractice = (delta: number) => {
    const today = getTodayIso();
    const nextManual = goalState.manualCompletedToday + delta;
    const nextTotal = attemptsToday + nextManual;
    const willReach = nextTotal >= goalState.targetMcqs && goalState.celebratedDate !== today;
    const nextState: DailyGoalPersistedState = {
      ...goalState,
      manualCompletedToday: nextManual,
      celebratedDate: willReach ? today : goalState.celebratedDate,
      streakIncrementedDate: willReach ? today : goalState.streakIncrementedDate,
    };
    persistState(nextState);

    if (willReach) {
      setShowCelebrationPulse(true);
      fireStreakConfetti();
      const finalStreak = baseStreakDays + 1;
      onStreakGoalReached?.(finalStreak);
      setToastMessage(`Daily study goal reached! ${finalStreak}-day streak preserved.`);
      window.setTimeout(() => setShowCelebrationPulse(false), 1400);
      window.setTimeout(() => setToastMessage(null), 4200);
    }
  };

  const handleChangeTarget = (target: number) => {
    persistState({
      ...goalState,
      targetMcqs: target,
    });
  };

  const isDarkHero = variant === 'dashboard';

  return (
    <div
      className={
        isDarkHero
          ? 'rounded-2xl border border-teal-700/60 bg-slate-900/70 backdrop-blur-md p-4 sm:p-5 text-white relative overflow-hidden'
          : 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs relative overflow-hidden'
      }
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Animated Streak Badge + Progress */}
        <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
          <motion.div
            animate={
              showCelebrationPulse
                ? { scale: [1, 1.18, 0.96, 1.08, 1], rotate: [0, -6, 6, -3, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className={`relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
              goalReached
                ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white border-amber-400 shadow-lg shadow-orange-500/25'
                : isDarkHero
                ? 'bg-white/10 text-amber-400 border-white/15'
                : 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-900/60'
            }`}
          >
            <Flame className="w-6 h-6" />
            {goalReached && (
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white dark:border-slate-900"
              >
                <CheckCircle2 className="w-3 h-3" />
              </motion.span>
            )}
          </motion.div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-sm font-bold tabular-nums ${
                  isDarkHero ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {displayedStreak}-Day Study Streak
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                  goalReached
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
                    : isDarkHero
                    ? 'bg-white/10 text-teal-200 border-white/15'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {goalReached ? 'Daily Goal Complete' : `${completedToday} / ${goalState.targetMcqs} Daily Target`}
              </span>
            </div>

            {/* Smooth Progress Bar */}
            <div
              className={`h-2 w-full rounded-full overflow-hidden ${
                isDarkHero ? 'bg-slate-800' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className={`h-full rounded-full ${
                  goalReached
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : 'bg-gradient-to-r from-orange-500 to-amber-500'
                }`}
              />
            </div>

            <div
              className={`text-[11px] flex flex-wrap items-center gap-3 ${
                isDarkHero ? 'text-teal-200/80' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Target className="w-3 h-3" />
                {progressPct}% of today&apos;s {goalState.targetMcqs}-question goal
              </span>
              <div className="inline-flex items-center gap-1">
                <span>Goal:</span>
                {[10, 15, 25, 50].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleChangeTarget(t)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums transition ${
                      goalState.targetMcqs === t
                        ? 'bg-emerald-600 text-white'
                        : isDarkHero
                        ? 'bg-white/10 text-teal-100 hover:bg-white/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Goal Actions & Celebration Trigger */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleLogPractice(5)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              isDarkHero
                ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="tabular-nums">+5 Study Questions</span>
          </button>

          {goalReached && (
            <button
              type="button"
              onClick={() => triggerCelebration('manual')}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white shadow-sm flex items-center gap-1.5 transition cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Celebrate Streak</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Milestone Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.25 }}
            className={`mt-3 px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              isDarkHero
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

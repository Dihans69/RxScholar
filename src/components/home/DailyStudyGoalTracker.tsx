import React, { useState, useEffect, useRef } from 'react';
import {
  Target,
  Clock,
  Flame,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  Edit2,
  Sparkles,
  Trophy,
  Check,
  X,
  Plus,
  BookOpen,
  FlaskConical,
  Atom,
  Dna,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface DailyStudyGoalTrackerProps {
  onNavigateTab?: (tabId: string) => void;
  userStreak?: number;
}

const PRESET_GOALS = [15, 30, 45, 60, 90, 120];

const SCIENCE_DISCIPLINES = [
  { id: 'pharmacology', name: 'Pharmacology & Targets', icon: Zap },
  { id: 'pharmaceutics', name: 'Pharmaceutics & Formulation', icon: FlaskConical },
  { id: 'chemistry', name: 'Medicinal Chemistry & Structures', icon: Atom },
  { id: 'biopharm', name: 'Biopharmaceutics & PK/PD', icon: Dna },
  { id: 'clinical', name: 'Clinical Therapeutics', icon: BookOpen },
];

const SCIENCE_STUDY_TIPS: Record<string, string[]> = {
  pharmacology: [
    'Mastering competitive vs non-competitive receptor antagonism is tested in 85% of clinical licensing exams.',
    'Focus on drug-receptor kinetic constants: Kd (affinity) versus EC50 (potency).',
    'Review autonomic nervous system second-messenger cascades (Gs, Gi, Gq GPCRs).',
  ],
  pharmaceutics: [
    'Remember the Noyes-Whitney equation: dissolution rate dictates BCS Class II bioavailability.',
    'Sterile manufacturing requires cleanroom ISO Class 5 (Grade A laminar airflow) for aseptic filling.',
    'Tablet friability USP <1216> standard is generally ≤ 1.0% mass loss.',
  ],
  chemistry: [
    'Lipinski Rule of 5 for oral drug-likeness: MW < 500, LogP < 5, H-bond donors < 5, H-bond acceptors < 10.',
    'Bioisosteric replacements (e.g., tetrazole for carboxylic acid) improve metabolic half-life and membrane permeability.',
    'Electrophilic warheads in covalent kinase inhibitors selectively target non-conserved catalytic cysteines.',
  ],
  biopharm: [
    'Volume of distribution (Vd) determines loading dose: Loading Dose = (Target Cp × Vd) / Bioavailability (F).',
    'Cytochrome P450 3A4 and 2D6 metabolize >60% of compendial pharmaceutical drugs.',
    'First-order elimination: constant clearance fraction per unit time; steady state reached in 4 to 5 half-lives.',
  ],
  clinical: [
    'Therapeutic Drug Monitoring (TDM) is essential for narrow therapeutic index drugs: Vancomycin, Digoxin, Lithium, Phenytoin.',
    'Renal dosage adjustments rely on Cockcroft-Gault estimated creatinine clearance (CrCl).',
    'Always screen for synergistic QT-prolongation before co-prescribing macrolides and antiarrhythmics.',
  ],
};

export const DailyStudyGoalTracker: React.FC<DailyStudyGoalTrackerProps> = ({
  onNavigateTab,
  userStreak = 5,
}) => {
  // Get today's local date key YYYY-MM-DD
  const getTodayDateKey = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayKey = getTodayDateKey();

  // State: Goal (in minutes)
  const [goalMinutes, setGoalMinutes] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_daily_study_goal_minutes');
      return saved ? Math.max(5, parseInt(saved, 10)) : 45;
    } catch {
      return 45;
    }
  });

  // State: Progress today (in minutes)
  const [todayMinutes, setTodayMinutes] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(`rxscholar_study_mins_${todayKey}`);
      return saved ? Math.max(0, parseInt(saved, 10)) : 25; // default 25 min baseline
    } catch {
      return 25;
    }
  });

  // Edit goal modal/popover state
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [customGoalInput, setCustomGoalInput] = useState(String(goalMinutes));

  // Discipline & tips state
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('pharmacology');

  // Study Timer state
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerMode, setTimerMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [countdownTargetMinutes, setCountdownTargetMinutes] = useState(25);
  const timerIntervalRef = useRef<number | null>(null);

  // Success celebration notification
  const [showCelebration, setShowCelebration] = useState(false);

  // Sync goal to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('rxscholar_daily_study_goal_minutes', String(goalMinutes));
    } catch (e) {
      console.warn('Could not save goal to localStorage', e);
    }
  }, [goalMinutes]);

  // Sync progress to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`rxscholar_study_mins_${todayKey}`, String(todayMinutes));
    } catch (e) {
      console.warn('Could not save progress to localStorage', e);
    }
  }, [todayMinutes, todayKey]);

  // Check for goal completion celebration
  const prevTodayMinutesRef = useRef(todayMinutes);
  useEffect(() => {
    if (
      prevTodayMinutesRef.current < goalMinutes &&
      todayMinutes >= goalMinutes &&
      goalMinutes > 0
    ) {
      setShowCelebration(true);
      const timer = setTimeout(() => setShowCelebration(false), 6000);
      return () => clearTimeout(timer);
    }
    prevTodayMinutesRef.current = todayMinutes;
  }, [todayMinutes, goalMinutes]);

  // Timer interval handling
  useEffect(() => {
    if (isTimerRunning) {
      timerIntervalRef.current = window.setInterval(() => {
        setTimerSeconds((prev) => {
          if (timerMode === 'countdown') {
            if (prev <= 1) {
              // Countdown finished!
              setIsTimerRunning(false);
              const finishedMins = countdownTargetMinutes;
              addMinutes(finishedMins);
              return 0;
            }
            return prev - 1;
          }
          return prev + 1;
        });
      }, 1000);
    } else if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isTimerRunning, timerMode, countdownTargetMinutes]);

  // Format seconds to MM:SS
  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Add study minutes
  const addMinutes = (amount: number) => {
    setTodayMinutes((prev) => Math.max(0, prev + amount));
  };

  // Save customized goal
  const handleSaveGoal = (val: number) => {
    if (val >= 5 && val <= 480) {
      setGoalMinutes(val);
      setIsEditingGoal(false);
    }
  };

  // Handle logging minutes from the live timer
  const handleLogTimerSession = () => {
    const minutesToLog = Math.floor(timerSeconds / 60);
    if (minutesToLog > 0) {
      addMinutes(minutesToLog);
    }
    setIsTimerRunning(false);
    setTimerSeconds(0);
  };

  // Reset timer
  const handleResetTimer = () => {
    setIsTimerRunning(false);
    setTimerSeconds(timerMode === 'countdown' ? countdownTargetMinutes * 60 : 0);
  };

  // Switch timer mode
  const handleToggleTimerMode = (mode: 'stopwatch' | 'countdown') => {
    setIsTimerRunning(false);
    setTimerMode(mode);
    setTimerSeconds(mode === 'countdown' ? countdownTargetMinutes * 60 : 0);
  };

  // Reset today's progress
  const handleResetToday = () => {
    if (window.confirm('Reset today\'s logged study time back to 0 minutes?')) {
      setTodayMinutes(0);
    }
  };

  // Calculations for Circular Progress Ring
  const percentage = goalMinutes > 0 ? Math.round((todayMinutes / goalMinutes) * 100) : 0;
  const isGoalAchieved = todayMinutes >= goalMinutes && goalMinutes > 0;
  const remainingMinutes = Math.max(0, goalMinutes - todayMinutes);

  // SVG Geometry for Circular Progress Ring
  const size = 150;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2; // radius ~69.5
  const circumference = 2 * Math.PI * radius;
  // Cap SVG visual fill at 100% (or loop seamlessly)
  const normalizedProgress = Math.min(100, Math.max(0, percentage));
  const strokeDashoffset = circumference - (normalizedProgress / 100) * circumference;

  // Selected tip
  const tips = SCIENCE_STUDY_TIPS[selectedDiscipline] || SCIENCE_STUDY_TIPS.pharmacology;
  const currentTip = tips[todayMinutes % tips.length];

  // Formatted date string for today
  const formattedToday = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
      {/* 1. Header Bar with Streak & Target Icon */}
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <span>Daily Study Goal</span>
              <span className="text-[10px] font-normal normal-case text-slate-400">
                • {formattedToday}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Personalized Active Learning Routine
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-xs font-bold">
            <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500 animate-pulse" />
            <span>{userStreak}d Streak</span>
          </div>

          <button
            onClick={() => {
              setCustomGoalInput(String(goalMinutes));
              setIsEditingGoal(!isEditingGoal);
            }}
            title="Edit Daily Study Goal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Goal Configurator (Collapsible Inline Editor) */}
      {isEditingGoal && (
        <div className="p-4 bg-blue-50/70 dark:bg-slate-800/80 border-b border-blue-100 dark:border-slate-700 animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>Set Your Target Study Time (Minutes)</span>
            </span>
            <button
              onClick={() => setIsEditingGoal(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Presets */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mb-3">
            {PRESET_GOALS.map((preset) => (
              <button
                key={preset}
                onClick={() => handleSaveGoal(preset)}
                className={`py-1.5 text-xs font-bold rounded-lg border transition ${
                  goalMinutes === preset
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                }`}
              >
                {preset}m
              </button>
            ))}
          </div>

          {/* Custom Input */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="number"
                min="5"
                max="480"
                value={customGoalInput}
                onChange={(e) => setCustomGoalInput(e.target.value)}
                placeholder="Custom minutes (e.g. 75)"
                className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                mins
              </span>
            </div>
            <button
              onClick={() => {
                const parsed = parseInt(customGoalInput, 10);
                if (!isNaN(parsed) && parsed >= 5 && parsed <= 480) {
                  handleSaveGoal(parsed);
                }
              }}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition shadow-xs"
            >
              Set Goal
            </button>
          </div>
        </div>
      )}

      {/* 3. Celebration Alert Banner */}
      {showCelebration && (
        <div className="bg-emerald-500 text-white px-4 py-2 text-xs font-bold flex items-center justify-between animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-200 animate-bounce" />
            <span>🎉 Daily Study Goal Reached! Outstanding consistency today.</span>
          </div>
          <button
            onClick={() => setShowCelebration(false)}
            className="p-1 hover:bg-emerald-600 rounded transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4. Main Circular Progress Ring & Summary Area */}
      <div className="p-5 flex flex-col items-center gap-5">
        {/* SVG Circular Progress Ring */}
        <div className="relative shrink-0 flex items-center justify-center my-1">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="transform -rotate-90 drop-shadow-xs"
          >
            {/* Background Track Ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              fill="transparent"
              className="text-slate-100 dark:text-slate-800"
            />

            {/* Gradient Definitions */}
            <defs>
              <linearGradient id="goalProgressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#6366f1" />
              </linearGradient>
              <linearGradient id="goalSuccessGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>

            {/* Foreground Animated Progress Ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={isGoalAchieved ? 'url(#goalSuccessGradient)' : 'url(#goalProgressGradient)'}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              style={{
                transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            />
          </svg>

          {/* Center Content Inside Circular Ring */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-2">
            {isGoalAchieved ? (
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mb-0.5 animate-bounce">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            ) : (
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400 mb-0.5" />
            )}

            <div className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
              {percentage}%
            </div>

            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
              <span className="text-slate-800 dark:text-slate-200 font-bold">{todayMinutes}</span>
              <span className="text-slate-400"> / {goalMinutes}m</span>
            </div>

            <span
              className={`mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                isGoalAchieved
                  ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300'
                  : 'bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300'
              }`}
            >
              {isGoalAchieved ? 'Target Met!' : `${remainingMinutes}m left`}
            </span>
          </div>
        </div>

        {/* Right Info & Quick Logging Controls */}
        <div className="flex-1 min-w-0 space-y-3 w-full">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span>Today's Study Progress</span>
              </span>
              <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                {todayMinutes} of {goalMinutes} mins
              </span>
            </div>

            {/* Motivational Status Text */}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {percentage === 0 && 'Start your first revision interval today to build compendial retention.'}
              {percentage > 0 && percentage < 50 && 'Great start! Consistency builds pharmaceutical long-term memory.'}
              {percentage >= 50 && percentage < 100 && 'Over halfway there! Finish strong for today\'s licensure review.'}
              {percentage >= 100 && 'Target achieved! You\'ve met your compendial study benchmark for today.'}
            </p>
          </div>

          {/* Quick Increment Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-full sm:w-auto">
              Quick Log:
            </span>
            <button
              onClick={() => addMinutes(5)}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-blue-600 transition border border-slate-200/80 dark:border-slate-700"
            >
              +5m
            </button>
            <button
              onClick={() => addMinutes(15)}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 transition border border-blue-200/80 dark:border-blue-800/80"
            >
              +15m
            </button>
            <button
              onClick={() => addMinutes(30)}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 transition border border-indigo-200/80 dark:border-indigo-800/80"
            >
              +30m
            </button>
            <button
              onClick={handleResetToday}
              title="Reset today's logged time"
              className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition ml-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Action Trigger for Interactive Live Study Timer */}
          <div className="pt-1 flex items-center gap-2">
            <button
              onClick={() => setIsTimerOpen(!isTimerOpen)}
              className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                isTimerOpen || isTimerRunning
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 shadow-xs'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isTimerRunning ? 'Timer Active (' + formatTimer(timerSeconds) + ')' : 'Open Focus Timer'}</span>
              {isTimerOpen ? (
                <ChevronUp className="w-3.5 h-3.5 ml-1 opacity-70" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 ml-1 opacity-70" />
              )}
            </button>

            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('notes')}
                className="py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-xs font-semibold text-slate-700 dark:text-slate-300 transition"
              >
                Study Notes →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5. Live Study Focus Timer Panel (Collapsible) */}
      {isTimerOpen && (
        <div className="p-4 bg-slate-900 text-white border-t border-slate-800 animate-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Pharmaceutical Science Focus Timer
              </h4>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px]">
              <button
                onClick={() => handleToggleTimerMode('stopwatch')}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  timerMode === 'stopwatch'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Stopwatch
              </button>
              <button
                onClick={() => handleToggleTimerMode('countdown')}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  timerMode === 'countdown'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pomodoro (25m)
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Big Digits */}
            <div className="font-mono text-3xl sm:text-4xl font-extrabold tracking-wider text-blue-400 bg-slate-950/80 px-5 py-2 rounded-xl border border-slate-800">
              {formatTimer(timerSeconds)}
            </div>

            {/* Timer Controls */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {!isTimerRunning ? (
                <button
                  onClick={() => setIsTimerRunning(true)}
                  className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Session</span>
                </button>
              ) : (
                <button
                  onClick={() => setIsTimerRunning(false)}
                  className="flex-1 sm:flex-none px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </button>
              )}

              {timerSeconds > 0 && (
                <button
                  onClick={handleLogTimerSession}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 transition shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Log {Math.floor(timerSeconds / 60)}m</span>
                </button>
              )}

              <button
                onClick={handleResetTimer}
                title="Reset timer"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. High-Yield Pharmaceutical Science Insight Pill */}
      <div className="px-5 py-3 bg-slate-50/60 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 min-w-0">
          <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="font-semibold text-[11px] shrink-0 text-slate-800 dark:text-slate-200">
            Science Tip:
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {currentTip}
          </span>
        </div>

        {/* Discipline Pill Selector */}
        <div className="flex items-center gap-1 shrink-0 overflow-x-auto max-w-full">
          {SCIENCE_DISCIPLINES.slice(0, 3).map((disc) => {
            const Icon = disc.icon;
            const isSelected = selectedDiscipline === disc.id;
            return (
              <button
                key={disc.id}
                onClick={() => setSelectedDiscipline(disc.id)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 transition ${
                  isSelected
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Icon className="w-2.5 h-2.5" />
                <span>{disc.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckSquare,
  Search,
  Filter,
  Bookmark,
  Sparkles,
  Timer,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trophy,
  Award,
  BookOpen,
  ChevronRight,
  Flame,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  Share2,
  Clock,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { MCQItem, MCQAttempt, SubjectId } from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';
import { DbService } from '../../services/dbService';
import { AchievementService } from '../../services/achievementService';
import { systemControlService, SystemSettings } from '../../services/systemControlService';
import { StudyContentGeneratorModal } from '../common/StudyContentGeneratorModal';

interface MCQViewProps {
  mcqs: MCQItem[];
  selectedSubjectId: string | null;
  onSelectSubject: (subId: string | null) => void;
}

export const MCQView: React.FC<MCQViewProps> = ({
  mcqs,
  selectedSubjectId,
  onSelectSubject,
}) => {
  const { toggleBookmark, isBookmarked, recordMCQResult, user } = useAuth();
  const [testMode, setTestMode] = useState<'practice' | 'exam'>('practice');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [pyqOnly, setPyqOnly] = useState(false);
  const [dailyOnly, setDailyOnly] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAiMcqModal, setShowAiMcqModal] = useState(false);
  const [sysSettings, setSysSettings] = useState<SystemSettings>(systemControlService.getSettings());

  useEffect(() => {
    return systemControlService.subscribe(setSysSettings);
  }, []);

  // User responses
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [revealedExplanations, setRevealedExplanations] = useState<Record<string, boolean>>({});

  // Exam mode specific state
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [examTimeLeft, setExamTimeLeft] = useState<number>(600); // 10 mins
  const [examTotalTime, setExamTotalTime] = useState<number>(600);
  const [examTimerActive, setExamTimerActive] = useState(false);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number>(0);
  const [examStartTime, setExamStartTime] = useState<number>(0);

  // Available topics for active subject
  const availableTopics = useMemo(() => {
    if (!selectedSubjectId || selectedSubjectId === 'all') {
      const allTopics = new Set<string>();
      mcqs.forEach((m) => {
        if (m.topic) allTopics.add(m.topic);
      });
      return Array.from(allTopics);
    }
    const cat = SUBJECT_CATEGORIES.find((c) => c.id === selectedSubjectId);
    if (cat && cat.topics) return cat.topics;
    const matched = new Set<string>();
    mcqs.filter((m) => m.subjectId === selectedSubjectId).forEach((m) => {
      if (m.topic) matched.add(m.topic);
    });
    return Array.from(matched);
  }, [selectedSubjectId, mcqs]);

  // Filter MCQs
  const filteredMCQs = useMemo(() => {
    return mcqs.filter((m) => {
      // If admin/faculty, show unpublished too; otherwise only published
      if (m.isPublished === false && user?.role !== 'admin' && user?.role !== 'faculty') return false;

      const matchesSubject =
        !selectedSubjectId || selectedSubjectId === 'all'
          ? true
          : m.subjectId === selectedSubjectId;
      const matchesDiff =
        selectedDifficulty === 'all' ? true : m.difficulty === selectedDifficulty;
      const matchesPYQ = pyqOnly ? m.isPYQ : true;
      const matchesDaily = dailyOnly ? m.isDaily : true;
      const matchesTopic =
        selectedTopic === 'all' ? true : m.topic?.toLowerCase() === selectedTopic.toLowerCase();

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        m.question.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        m.explanation.toLowerCase().includes(q) ||
        m.options.some((o) => o.text.toLowerCase().includes(q));

      return matchesSubject && matchesDiff && matchesPYQ && matchesDaily && matchesTopic && matchesSearch;
    });
  }, [mcqs, selectedSubjectId, selectedDifficulty, pyqOnly, dailyOnly, selectedTopic, searchQuery, user]);

  // Find daily MCQ
  const dailyMCQ = useMemo(() => {
    return mcqs.find((m) => m.isDaily) || mcqs[0];
  }, [mcqs]);

  // Timer for exam mode
  useEffect(() => {
    let interval: any = null;
    if (testMode === 'exam' && examTimerActive && !examSubmitted && examTimeLeft > 0) {
      interval = setInterval(() => {
        setExamTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (examTimeLeft === 0 && !examSubmitted && testMode === 'exam' && examTimerActive) {
      handleFinishExam();
    }
    return () => clearInterval(interval);
  }, [testMode, examTimerActive, examSubmitted, examTimeLeft]);

  const handleSelectOption = (mcqId: string, optId: string, correctOptId: string) => {
    if (testMode === 'exam' && examSubmitted) return;

    setUserAnswers((prev) => ({ ...prev, [mcqId]: optId }));

    if (testMode === 'practice') {
      setRevealedExplanations((prev) => ({ ...prev, [mcqId]: true }));
      const isCorrect = optId === correctOptId;
      recordMCQResult(isCorrect);
      AchievementService.recordAction('complete_mcq');
    }
  };

  const handleStartExam = () => {
    setUserAnswers({});
    setRevealedExplanations({});
    setExamSubmitted(false);
    const duration = Math.max(300, filteredMCQs.length * 60); // 1 min per question, min 5 mins
    setExamTimeLeft(duration);
    setExamTotalTime(duration);
    setExamTimerActive(true);
    setActiveQuestionIndex(0);
    setExamStartTime(Date.now());
  };

  const handleFinishExam = async () => {
    setExamSubmitted(true);
    setExamTimerActive(false);

    let correctCount = 0;
    filteredMCQs.forEach((m) => {
      if (userAnswers[m.id] === m.correctOptionId) {
        correctCount++;
        recordMCQResult(true);
      } else if (userAnswers[m.id]) {
        recordMCQResult(false);
      }
    });

    AchievementService.recordAction('take_exam');
    AchievementService.recordAction('complete_mcq', filteredMCQs.length);

    const timeSpent = Math.round((Date.now() - examStartTime) / 1000);
    const scorePct = filteredMCQs.length > 0 ? Math.round((correctCount / filteredMCQs.length) * 100) : 0;

    // Save attempt record
    const attempt: MCQAttempt = {
      id: `att_${Date.now()}`,
      userId: user?.uid || 'guest_user',
      userName: user?.displayName || 'Student',
      userEmail: user?.email,
      subjectId: selectedSubjectId || 'all',
      subjectName: selectedSubjectId ? selectedSubjectId.toUpperCase() : 'All Subjects',
      totalQuestions: filteredMCQs.length,
      correctCount: correctCount,
      incorrectCount: filteredMCQs.length - correctCount,
      unattemptedCount: filteredMCQs.length - totalAttempted,
      score: correctCount,
      percentage: scorePct,
      timeTakenSeconds: timeSpent,
      answers: userAnswers,
      mcqIds: filteredMCQs.map((m) => m.id),
      completedAt: new Date().toISOString(),
    };

    await DbService.saveMCQAttempt(attempt);

    if (correctCount > 0 && correctCount >= filteredMCQs.length * 0.7) {
      try {
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore
      }
    }
  };

  const handleResetPractice = () => {
    setUserAnswers({});
    setRevealedExplanations({});
    setExamSubmitted(false);
    setExamTimerActive(false);
  };

  // Stats calculation
  const totalAttempted = Object.keys(userAnswers).length;
  const totalCorrect = filteredMCQs.filter((m) => userAnswers[m.id] === m.correctOptionId).length;
  const totalIncorrect = totalAttempted - totalCorrect;
  const accuracyPercent =
    totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="space-y-5 animate-fade-in pb-16">
      {/* Header Banner */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1">
            <CheckSquare className="w-4 h-4 text-emerald-600" />
            <span>High-Yield Assessment & Board Prep</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Pharmacy MCQ Practice & Mock Exams
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Master GPAT, NIPER, NAPLEX, PEBC, and DHA board questions with clinical rationales and textbook citations.
          </p>
        </div>

        {/* Mode Toggle Tabs + AI Practice Generator */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAiMcqModal(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            <span>Generate Practice MCQs</span>
          </button>
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
            <button
              id="practice-mode-btn"
              onClick={() => {
                setTestMode('practice');
                handleResetPractice();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                testMode === 'practice'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Practice (Instant Review)
            </button>
            <button
              id="mock-exam-mode-btn"
              onClick={() => {
                setTestMode('exam');
                handleStartExam();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                testMode === 'exam'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Timed Mock Exam
            </button>
          </div>
        </div>
      </div>

      {/* Live Cash Quiz Tournament Mode (Controlled by Admin Play With Money Switch) */}
      {sysSettings.gamification?.playWithMoneyEnabled && (
        <div className="bg-gradient-to-r from-amber-50 to-emerald-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-slate-900">
                  Play with Money Tournament Mode Active
                </h4>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                  {sysSettings.paymentSettings?.testMode ? 'SANDBOX' : 'LIVE'} • {sysSettings.paymentSettings?.currency || 'USD'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Stake range: <strong>{sysSettings.gamification.playWithMoneyMinEntry} – {sysSettings.gamification.playWithMoneyMaxEntry} {sysSettings.paymentSettings?.currency || 'USD'}</strong> via {sysSettings.paymentSettings?.activeGateway?.toUpperCase() || 'STRIPE'}. Top scorers win pooled rewards ({sysSettings.paymentSettings?.platformFeePercentage ?? 2.5}% platform fee).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTestMode('exam');
              handleStartExam();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 transition cursor-pointer"
          >
            Enter Cash Challenge
          </button>
        </div>
      )}

      {/* Daily MCQ Feature Banner (if on practice mode & no filter) */}
      {testMode === 'practice' && dailyMCQ && !dailyOnly && (
        <div className="bg-gradient-to-r from-emerald-900 to-slate-900 text-white p-4 sm:p-5 rounded-xl shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400 text-slate-950 flex items-center gap-1">
                <Zap className="w-3 h-3 fill-slate-950" /> DAILY HIGH-YIELD MCQ
              </span>
              <span className="text-xs text-emerald-300 font-semibold">{dailyMCQ.topic}</span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-200 line-clamp-2">
              {dailyMCQ.question}
            </p>
          </div>
          <button
            onClick={() => {
              setDailyOnly(true);
              setSearchQuery(dailyMCQ.question.slice(0, 20));
            }}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition shrink-0 shadow-2xs cursor-pointer"
          >
            Solve Question of the Day
          </button>
        </div>
      )}

      {/* Score and Analytics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 transform-gpu flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Questions</div>
            <div className="text-lg font-extrabold text-slate-900">
              {filteredMCQs.length}
            </div>
          </div>
          <BookOpen className="w-5 h-5 text-slate-400" />
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 transform-gpu flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Attempted</div>
            <div className="text-lg font-extrabold text-blue-600">
              {totalAttempted} / {filteredMCQs.length}
            </div>
          </div>
          <CheckSquare className="w-5 h-5 text-blue-400" />
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 transform-gpu flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Accuracy</div>
            <div className="text-lg font-extrabold text-emerald-600">
              {accuracyPercent}%
            </div>
          </div>
          <Award className="w-5 h-5 text-emerald-400" />
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 transform-gpu flex items-center justify-between">
          {testMode === 'exam' ? (
            <div className="w-full flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400 font-bold uppercase">Time Remaining</div>
                <div
                  className={`text-lg font-mono font-extrabold ${
                    examTimeLeft < 60 ? 'text-rose-600 animate-pulse' : 'text-slate-900'
                  }`}
                >
                  {formatTimer(examTimeLeft)}
                </div>
              </div>
              <Timer className="w-5 h-5 text-slate-400" />
            </div>
          ) : (
            <div className="w-full flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400 font-bold uppercase">Score</div>
                <div className="text-lg font-extrabold text-slate-900">
                  {totalCorrect} pts
                </div>
              </div>
              <Trophy className="w-5 h-5 text-amber-500" />
            </div>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="space-y-3 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              id="mcq-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search question prompt, drug target, mechanism or topic..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800 transition"
            />
          </div>

          <div className="md:col-span-3">
            <select
              id="mcq-difficulty-filter"
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Difficulties</option>
              <option value="Easy">Easy (Foundational)</option>
              <option value="Medium">Medium (Application)</option>
              <option value="Hard">Hard (Clinical & Board-Level)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              id="mcq-topic-filter"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Topics</option>
              {availableTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Filter Buttons Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setPyqOnly(!pyqOnly);
                setDailyOnly(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                pyqOnly
                  ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 ${pyqOnly ? 'text-white' : 'text-purple-600'}`} />
              <span>PYQs Only (GPAT / NAPLEX)</span>
            </button>

            <button
              onClick={() => {
                setDailyOnly(!dailyOnly);
                setPyqOnly(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                dailyOnly
                  ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${dailyOnly ? 'text-white' : 'text-amber-500'}`} />
              <span>Daily High-Yield</span>
            </button>

            <button
              onClick={handleResetPractice}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
              title="Reset all selections"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="text-xs font-bold text-slate-400">
            Showing <span className="text-slate-800 font-extrabold">{filteredMCQs.length}</span> questions
          </div>
        </div>

        {/* 14 Subject Chips Horizontal Scrolling */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pb-1 scrollbar-thin">
          <button
            onClick={() => onSelectSubject(null)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              selectedSubjectId === null
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Subjects
          </button>
          {SUBJECT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onSelectSubject(cat.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                selectedSubjectId === cat.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Exam Mode Active Submission Bar */}
      {testMode === 'exam' && !examSubmitted && (
        <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Timer className="w-4 h-4 text-amber-400" />
              <span>Timed Exam in Progress ({totalAttempted} of {filteredMCQs.length} Answered)</span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Submit when completed to evaluate your score, calculate percentile, and review all clinical rationales.
            </p>
          </div>
          <button
            id="submit-exam-btn"
            onClick={handleFinishExam}
            className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-md transition shrink-0 cursor-pointer"
          >
            Submit & Review Exam
          </button>
        </div>
      )}

      {/* Exam Submitted Analysis Card */}
      {testMode === 'exam' && examSubmitted && (
        <div className="bg-white rounded-xl p-6 border border-emerald-300 shadow-md space-y-4 animate-scale-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                Mock Exam Results Report
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                Assessment Complete! Score: {accuracyPercent}% ({totalCorrect}/{filteredMCQs.length})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleStartExam}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Re-take Exam
              </button>
              <button
                onClick={() => setTestMode('practice')}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Switch to Practice Mode
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
              <div className="text-xs font-bold text-emerald-800">Correct Answers</div>
              <div className="text-2xl font-extrabold text-emerald-700">{totalCorrect}</div>
            </div>
            <div className="p-3 bg-rose-50 rounded-lg border border-rose-200">
              <div className="text-xs font-bold text-rose-800">Incorrect / Skipped</div>
              <div className="text-2xl font-extrabold text-rose-700">{filteredMCQs.length - totalCorrect}</div>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <div className="text-xs font-bold text-blue-800">Overall Accuracy</div>
              <div className="text-2xl font-extrabold text-blue-700">{accuracyPercent}%</div>
            </div>
          </div>
        </div>
      )}

      {/* MCQs List */}
      {filteredMCQs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-2xs space-y-3">
          <CheckSquare className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No MCQs match your current filters</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try switching subjects, clearing the PYQ filter, or resetting your search term.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedDifficulty('all');
              setSelectedTopic('all');
              setPyqOnly(false);
              setDailyOnly(false);
              onSelectSubject(null);
            }}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMCQs.map((item, index) => {
            const chosenOption = userAnswers[item.id];
            const isRevealed =
              testMode === 'practice' ? !!revealedExplanations[item.id] : examSubmitted;
            const isCorrect = chosenOption === item.correctOptionId;
            const bookmarked = isBookmarked(item.id);

            return (
              <div
                key={item.id}
                id={`mcq-card-${item.id}`}
                className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-2xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-0.5 transition-all duration-300 transform-gpu space-y-4"
              >
                {/* Question Header Meta */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-400 font-mono">Q{index + 1}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {item.subjectId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.difficulty === 'Hard'
                          ? 'bg-rose-100 text-rose-800'
                          : item.difficulty === 'Medium'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.difficulty}
                    </span>
                    {item.topic && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                        {item.topic}
                      </span>
                    )}
                    {item.isPYQ && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 flex items-center gap-1">
                        <Flame className="w-3 h-3 text-purple-600" />
                        <span>PYQ: {item.pyqExamYear || 'Previous Year'}</span>
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      toggleBookmark({
                        id: `bm-${item.id}`,
                        userId: user?.uid || 'guest',
                        itemType: 'mcq',
                        itemId: item.id,
                        itemTitle: item.question.slice(0, 60) + '...',
                        itemSubject: item.subjectId,
                        savedAt: new Date().toISOString(),
                      })
                    }
                    className={`p-1.5 rounded-lg border transition cursor-pointer ${
                      bookmarked
                        ? 'bg-amber-50 text-amber-700 border-amber-300'
                        : 'text-slate-400 border-slate-200 hover:bg-slate-50'
                    }`}
                    title={bookmarked ? 'Remove Bookmark' : 'Save question for revision'}
                  >
                    <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {/* Question Text */}
                <p className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                  {item.question}
                </p>

                {/* Options List */}
                <div className="space-y-2">
                  {item.options.map((opt) => {
                    const isSelected = chosenOption === opt.id;
                    const isOptionCorrect = opt.id === item.correctOptionId;

                    let btnClass =
                      'border-slate-200 hover:border-emerald-300 hover:bg-slate-50 text-slate-800 bg-white';

                    if (isRevealed) {
                      if (isOptionCorrect) {
                        btnClass =
                          'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold shadow-2xs ring-1 ring-emerald-300';
                      } else if (isSelected && !isOptionCorrect) {
                        btnClass =
                          'border-rose-400 bg-rose-50 text-rose-900 line-through opacity-80';
                      } else {
                        btnClass = 'border-slate-200 text-slate-400 opacity-60';
                      }
                    } else if (isSelected) {
                      btnClass =
                        'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold shadow-2xs';
                    }

                    return (
                      <button
                        key={opt.id}
                        onClick={() => handleSelectOption(item.id, opt.id, item.correctOptionId)}
                        className={`w-full p-3 rounded-lg border text-xs text-left flex items-start gap-3 transition cursor-pointer ${btnClass}`}
                      >
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 uppercase">
                          {opt.id}
                        </span>
                        <span className="flex-1 leading-snug">{opt.text}</span>
                        {isRevealed && isOptionCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        {isRevealed && isSelected && !isOptionCorrect && (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Detailed Rationale & Textbook Reference */}
                {isRevealed && (
                  <div
                    className={`p-4 rounded-xl text-xs space-y-2 border animate-fade-in ${
                      isCorrect
                        ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                        : 'bg-amber-50/80 border-amber-200 text-amber-950'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span className="text-emerald-900">Correct Clinical Rationale</span>
                        </>
                      ) : (
                        <>
                          <HelpCircle className="w-4 h-4 text-amber-600" />
                          <span className="text-amber-900">Explanation & Pharmacological Solution</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-700 font-normal">
                      {item.explanation}
                    </p>
                    {item.reference && (
                      <div className="text-[10px] text-slate-500 pt-1.5 border-t border-slate-200/50 flex items-center gap-1 font-medium">
                        <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                        <span className="italic">Authority Citation: {item.reference}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAiMcqModal && (
        <StudyContentGeneratorModal
          initialMode="mcq_set"
          onClose={() => setShowAiMcqModal(false)}
        />
      )}
    </div>
  );
};

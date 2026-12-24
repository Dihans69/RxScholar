import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Play,
  RotateCcw,
  BookOpen,
  Award,
  ChevronRight,
  ChevronLeft,
  Filter,
  Search,
  Plus,
  BarChart3,
  Bookmark,
  Share2,
  Flame,
  Check,
  FileText,
  Layers,
  HelpCircle,
  TrendingUp,
  SlidersHorizontal,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  ExamPaper,
  ExamCategory,
  ExamQuestion,
  ExamAttempt,
  UserProfile,
  SubjectId,
} from '../../types';
import { EXAM_PAPERS_DATABASE } from '../../data/examPrepData';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import confetti from 'canvas-confetti';

interface ExamPrepCenterViewProps {
  currentUser?: UserProfile | null;
  onNavigateToTab?: (tab: string, targetId?: string) => void;
}

export const ExamPrepCenterView: React.FC<ExamPrepCenterViewProps> = ({
  currentUser,
  onNavigateToTab,
}) => {
  // Navigation & Sub-views
  const [activeTab, setActiveTab] = useState<'catalog' | 'simulator' | 'analytics' | 'history' | 'admin'>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('All');

  // Exam Simulator State
  const [activeExam, setActiveExam] = useState<ExamPaper | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [markedForReview, setMarkedForReview] = useState<number[]>([]);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(0);
  const [isExamRunning, setIsExamRunning] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  // Result / Analysis State
  const [completedAttempt, setCompletedAttempt] = useState<ExamAttempt | null>(null);

  // User Attempts History (stored in localStorage for persistence)
  const [attemptsHistory, setAttemptsHistory] = useState<ExamAttempt[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_exam_attempts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Admin Custom Papers List
  const [examPapers, setExamPapers] = useState<ExamPaper[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_custom_exams');
      if (saved) {
        const custom = JSON.parse(saved);
        return [...EXAM_PAPERS_DATABASE, ...custom];
      }
    } catch {}
    return EXAM_PAPERS_DATABASE;
  });

  // Admin Creation Modal
  const [createExamModalOpen, setCreateExamModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ExamCategory>('GPAT');
  const [newDesc, setNewDesc] = useState('');
  const [newDuration, setNewDuration] = useState(60);
  const [newMarksPerQ, setNewMarksPerQ] = useState(4);
  const [newNegMark, setNewNegMark] = useState(0.25);

  const categoriesList: Array<ExamCategory | 'All'> = [
    'All',
    'GPAT',
    'NIPER',
    'B.Pharm',
    'M.Pharm',
    'Pharm.D',
    'Drug Inspector',
    'Pharmacist Exam',
    'University Exams',
  ];

  // Filtered Exam Papers
  const filteredPapers = useMemo(() => {
    return examPapers.filter((paper) => {
      const matchesCat = selectedCategory === 'All' || paper.category === selectedCategory;
      const matchesSub =
        selectedSubjectFilter === 'All' ||
        paper.subject === selectedSubjectFilter ||
        paper.subject === 'All Subjects';
      const matchesSearch =
        searchQuery === '' ||
        paper.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        paper.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        paper.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCat && matchesSub && matchesSearch;
    });
  }, [examPapers, selectedCategory, selectedSubjectFilter, searchQuery]);

  // Start an Exam
  const handleStartExam = (paper: ExamPaper) => {
    setActiveExam(paper);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setMarkedForReview([]);
    setTimeRemainingSeconds(paper.durationMinutes * 60);
    setIsExamRunning(true);
    setCompletedAttempt(null);
    setActiveTab('simulator');
  };

  // Timer Effect
  useEffect(() => {
    let timer: any;
    if (isExamRunning && timeRemainingSeconds > 0) {
      timer = setInterval(() => {
        setTimeRemainingSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleSubmitExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isExamRunning, timeRemainingSeconds]);

  // Select Option
  const handleSelectOption = (optionIndex: number) => {
    if (!isExamRunning) return;
    setUserAnswers((prev) => ({
      ...prev,
      [currentQuestionIndex]: optionIndex,
    }));
  };

  // Toggle Mark for Review
  const toggleMarkForReview = (qIdx: number) => {
    setMarkedForReview((prev) =>
      prev.includes(qIdx) ? prev.filter((i) => i !== qIdx) : [...prev, qIdx]
    );
  };

  // Clear current question answer
  const handleClearAnswer = (qIdx: number) => {
    setUserAnswers((prev) => {
      const copy = { ...prev };
      delete copy[qIdx];
      return copy;
    });
  };

  // Submit and Calculate Score
  const handleSubmitExam = () => {
    if (!activeExam) return;
    setIsExamRunning(false);
    setShowSubmitModal(false);

    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let totalScore = 0;
    const subjectMap: Record<string, { total: number; correct: number; incorrect: number }> = {};
    const weakTopicsSet = new Set<string>();
    const strengthsSet = new Set<string>();

    activeExam.questions.forEach((q, idx) => {
      const userAns = userAnswers[idx];
      const subj = q.subject || 'General';

      if (!subjectMap[subj]) {
        subjectMap[subj] = { total: 0, correct: 0, incorrect: 0 };
      }
      subjectMap[subj].total += 1;

      if (userAns === undefined) {
        unattemptedCount += 1;
      } else if (userAns === q.correctOptionIndex) {
        correctCount += 1;
        totalScore += activeExam.marksPerQuestion;
        subjectMap[subj].correct += 1;
        strengthsSet.add(q.topic);
      } else {
        incorrectCount += 1;
        totalScore -= activeExam.marksPerQuestion * activeExam.negativeMarkingRatio;
        subjectMap[subj].incorrect += 1;
        weakTopicsSet.add(q.topic);
      }
    });

    const totalMarks = activeExam.questions.length * activeExam.marksPerQuestion;
    const finalScore = Math.max(0, Math.round(totalScore * 100) / 100);
    const percentage = Math.round((finalScore / totalMarks) * 100);
    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;

    const recommendations: string[] = [];
    if (weakTopicsSet.size > 0) {
      recommendations.push(`Prioritize reviewing notes and practice MCQs on: ${Array.from(weakTopicsSet).slice(0, 3).join(', ')}.`);
    }
    if (unattemptedCount > activeExam.questions.length * 0.3) {
      recommendations.push('Work on question pacing to attempt high-yield questions before time expires.');
    }
    if (accuracy < 65) {
      recommendations.push('Review fundamental pharmacology mechanisms and chemical structures to improve answer certainty and reduce negative marks.');
    } else {
      recommendations.push('Solid performance! Continue simulated full-length testing under strict timed conditions.');
    }

    const attempt: ExamAttempt = {
      id: `attempt-${Date.now()}`,
      examId: activeExam.id,
      examTitle: activeExam.title,
      category: activeExam.category,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      timeSpentSeconds: activeExam.durationMinutes * 60 - timeRemainingSeconds,
      userAnswers,
      markedForReview,
      score: finalScore,
      totalMarks,
      percentage,
      accuracy,
      correctCount,
      incorrectCount,
      unattemptedCount,
      subjectBreakdown: subjectMap,
      weakTopics: Array.from(weakTopicsSet),
      strengths: Array.from(strengthsSet),
      recommendations,
    };

    setCompletedAttempt(attempt);
    const newHistory = [attempt, ...attemptsHistory];
    setAttemptsHistory(newHistory);
    try {
      localStorage.setItem('rxscholar_exam_attempts', JSON.stringify(newHistory));
    } catch {}

    // Trigger celebration if passed with >= 70%
    if (percentage >= 70) {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {}
    }
  };

  // Format time (HH:MM:SS)
  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Calculate Overall Analytics
  const overallStats = useMemo(() => {
    if (attemptsHistory.length === 0) {
      return { totalExams: 0, avgScore: 0, avgAccuracy: 0, weakTopics: [] };
    }
    const total = attemptsHistory.length;
    const avgScore = Math.round(attemptsHistory.reduce((s, a) => s + a.percentage, 0) / total);
    const avgAccuracy = Math.round(attemptsHistory.reduce((s, a) => s + a.accuracy, 0) / total);

    const weakCounts: Record<string, number> = {};
    attemptsHistory.forEach((a) => {
      a.weakTopics.forEach((t) => {
        weakCounts[t] = (weakCounts[t] || 0) + 1;
      });
    });

    const sortedWeak = Object.entries(weakCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([topic]) => topic)
      .slice(0, 6);

    return { totalExams: total, avgScore, avgAccuracy, weakTopics: sortedWeak };
  }, [attemptsHistory]);

  const currentQ = activeExam?.questions[currentQuestionIndex];

  return (
    <div id="exam-prep-center-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-emerald-800/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold uppercase tracking-wider border border-emerald-500/30">
              <GraduationCap className="w-3.5 h-3.5" />
              National & University Exam Hub
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Pharmacy Examination Preparation Center
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/80 max-w-2xl">
              High-yield simulated exams for GPAT, NIPER JEE, B.Pharm, Pharm.D, and Drug Inspector testing with real-time timers, negative marking models, and diagnostic weakness analytics.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              id="view-analytics-tab-btn"
              onClick={() => setActiveTab('analytics')}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                activeTab === 'analytics'
                  ? 'bg-white text-emerald-950 shadow-md'
                  : 'bg-emerald-800/40 hover:bg-emerald-800/60 text-white border border-emerald-700/50'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              My Analytics
            </button>
            <button
              id="view-history-tab-btn"
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-white text-emerald-950 shadow-md'
                  : 'bg-emerald-800/40 hover:bg-emerald-800/60 text-white border border-emerald-700/50'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              Exam History ({attemptsHistory.length})
            </button>
            {currentUser?.role === 'admin' && (
              <button
                id="admin-create-exam-btn"
                onClick={() => setCreateExamModalOpen(true)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-emerald-950 transition-all shadow-md flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Paper
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto no-scrollbar">
          <button
            id="tab-catalog-btn"
            onClick={() => setActiveTab('catalog')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'catalog'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Mock Tests & Papers
          </button>
          {isExamRunning && (
            <button
              id="tab-active-simulator-btn"
              onClick={() => setActiveTab('simulator')}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-amber-500 text-white shadow-sm flex items-center gap-2 animate-pulse whitespace-nowrap"
            >
              <Clock className="w-4 h-4" />
              Active Exam: {formatTime(timeRemainingSeconds)}
            </button>
          )}
          {completedAttempt && (
            <button
              id="tab-result-analysis-btn"
              onClick={() => setActiveTab('simulator')}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-teal-600 text-white shadow-sm flex items-center gap-2 whitespace-nowrap"
            >
              <Award className="w-4 h-4" />
              Test Scorecard & Rationale
            </button>
          )}
          <button
            id="tab-analytics-btn"
            onClick={() => setActiveTab('analytics')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Diagnostic Analytics
          </button>
          <button
            id="tab-history-btn"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            Attempt History
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. CATALOG VIEW */}
      {/* ========================================================================= */}
      {activeTab === 'catalog' && (
        <div className="space-y-6">
          {/* Filters & Search Bar */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row items-center gap-4">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="exam-search-input"
                  type="text"
                  placeholder="Search by exam name, syllabus topic (e.g. Bioavailability, Penicillins, NMR)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <select
                  id="exam-subject-filter-select"
                  value={selectedSubjectFilter}
                  onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                  className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="All">All Subjects</option>
                  {SUBJECT_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
              {categoriesList.map((cat) => (
                <button
                  key={cat}
                  id={`cat-filter-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Exam Paper Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPapers.map((paper) => (
              <div
                key={paper.id}
                id={`exam-paper-card-${paper.id}`}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-all hover:border-emerald-500/50 group"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      {paper.category}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                      <Clock className="w-3.5 h-3.5" />
                      {paper.durationMinutes} mins
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {paper.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                      {paper.description}
                    </p>
                  </div>

                  {/* Metadata Chips */}
                  <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 dark:border-slate-800/80 text-center">
                    <div>
                      <div className="text-xs text-slate-400">Questions</div>
                      <div className="font-bold text-sm text-slate-800 dark:text-slate-200">
                        {paper.questions.length} Qs
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Marks / Q</div>
                      <div className="font-bold text-sm text-slate-800 dark:text-slate-200">
                        +{paper.marksPerQuestion} / -{paper.marksPerQuestion * paper.negativeMarkingRatio}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Difficulty</div>
                      <div className="font-bold text-sm text-amber-600 dark:text-amber-400">
                        {paper.difficulty}
                      </div>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5">
                    {paper.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {paper.attemptsCount.toLocaleString()}
                    </span>{' '}
                    candidates attempted
                  </div>
                  <button
                    id={`start-exam-btn-${paper.id}`}
                    onClick={() => handleStartExam(paper)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-sm flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Start Exam
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. EXAM SIMULATOR & SCORECARD VIEW */}
      {/* ========================================================================= */}
      {activeTab === 'simulator' && activeExam && (
        <div className="space-y-6">
          {/* If test is running */}
          {isExamRunning && currentQ && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Left 3 cols: Question Area */}
              <div className="lg:col-span-3 space-y-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
                  {/* Top Bar: Question index & timers */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-6">
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                        Question {currentQuestionIndex + 1} of {activeExam.questions.length}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {currentQ.topic}
                      </span>
                      {currentQ.pyqYear && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                          PYQ {currentQ.pyqYear}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 font-mono font-bold text-sm flex items-center gap-1.5">
                        <Clock className="w-4 h-4 animate-spin text-amber-600" />
                        {formatTime(timeRemainingSeconds)}
                      </div>
                    </div>
                  </div>

                  {/* Question Text */}
                  <div className="space-y-4">
                    <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                      {currentQ.question}
                    </p>

                    {/* Options */}
                    <div className="space-y-3 pt-2">
                      {currentQ.options.map((opt, optIdx) => {
                        const isSelected = userAnswers[currentQuestionIndex] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            id={`option-btn-${optIdx}`}
                            onClick={() => handleSelectOption(optIdx)}
                            className={`w-full p-4 rounded-xl text-left text-sm font-medium transition-all border flex items-start gap-3.5 ${
                              isSelected
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {String.fromCharCode(65 + optIdx)}
                            </div>
                            <span className="leading-relaxed">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Question Action Controls */}
                  <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        id="mark-review-btn"
                        onClick={() => toggleMarkForReview(currentQuestionIndex)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                          markedForReview.includes(currentQuestionIndex)
                            ? 'bg-amber-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        {markedForReview.includes(currentQuestionIndex)
                          ? 'Marked for Review'
                          : 'Mark for Review'}
                      </button>
                      <button
                        id="clear-ans-btn"
                        onClick={() => handleClearAnswer(currentQuestionIndex)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
                      >
                        Clear Selection
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        id="prev-q-btn"
                        disabled={currentQuestionIndex === 0}
                        onClick={() => setCurrentQuestionIndex((prev) => prev - 1)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        Previous
                      </button>
                      {currentQuestionIndex < activeExam.questions.length - 1 ? (
                        <button
                          id="next-q-btn"
                          onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                          className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 shadow-sm flex items-center gap-1"
                        >
                          Next
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          id="finish-exam-btn"
                          onClick={() => setShowSubmitModal(true)}
                          className="px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white hover:bg-teal-500 shadow-md flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Submit Exam
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Col: Question Palette */}
              <div className="lg:col-span-1 space-y-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-600" />
                    Question Palette
                  </h4>

                  {/* Legend */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded bg-emerald-600" />
                      <span>Answered ({Object.keys(userAnswers).length})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded bg-amber-500" />
                      <span>Review ({markedForReview.length})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700" />
                      <span>Unvisited</span>
                    </div>
                  </div>

                  {/* Grid */}
                  <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1">
                    {activeExam.questions.map((_, qIdx) => {
                      const isAnswered = userAnswers[qIdx] !== undefined;
                      const isMarked = markedForReview.includes(qIdx);
                      const isCurrent = currentQuestionIndex === qIdx;

                      let bgClass = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
                      if (isMarked) {
                        bgClass = 'bg-amber-500 text-white';
                      } else if (isAnswered) {
                        bgClass = 'bg-emerald-600 text-white';
                      }

                      return (
                        <button
                          key={qIdx}
                          id={`palette-btn-${qIdx}`}
                          onClick={() => setCurrentQuestionIndex(qIdx)}
                          className={`h-9 rounded-lg font-bold text-xs transition-all flex items-center justify-center ${bgClass} ${
                            isCurrent ? 'ring-2 ring-slate-900 dark:ring-white scale-105' : ''
                          }`}
                        >
                          {qIdx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      id="submit-exam-palette-btn"
                      onClick={() => setShowSubmitModal(true)}
                      className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Submit Final Test
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* If test is finished & Scorecard is ready */}
          {completedAttempt && (
            <div className="space-y-6">
              {/* Scorecard Hero */}
              <div className="bg-gradient-to-br from-slate-900 via-teal-950 to-emerald-950 rounded-2xl p-6 sm:p-8 text-white border border-emerald-800/40 shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Official Assessment Result
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-bold mt-2 text-white">
                      {completedAttempt.examTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-emerald-100/70 mt-1">
                      Completed on {new Date(completedAttempt.completedAt).toLocaleString()} • Duration: {Math.round(completedAttempt.timeSpentSeconds / 60)} mins
                    </p>
                  </div>

                  <div className="flex items-center gap-4 bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/10">
                    <div className="text-center">
                      <div className="text-3xl sm:text-4xl font-extrabold text-emerald-400">
                        {completedAttempt.score}
                        <span className="text-lg text-emerald-200 font-normal"> / {completedAttempt.totalMarks}</span>
                      </div>
                      <div className="text-xs text-emerald-200/80 font-medium mt-0.5">Final Marks</div>
                    </div>
                    <div className="h-10 w-px bg-white/20" />
                    <div className="text-center">
                      <div className="text-3xl sm:text-4xl font-extrabold text-white">
                        {completedAttempt.percentage}%
                      </div>
                      <div className="text-xs text-emerald-200/80 font-medium mt-0.5">Percentage</div>
                    </div>
                  </div>
                </div>

                {/* Score Breakdown Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                  <div className="bg-emerald-900/40 border border-emerald-700/50 rounded-xl p-3.5 text-center">
                    <div className="text-xs text-emerald-300 font-medium">Correct Answers</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {completedAttempt.correctCount}
                    </div>
                  </div>
                  <div className="bg-rose-900/40 border border-rose-700/50 rounded-xl p-3.5 text-center">
                    <div className="text-xs text-rose-300 font-medium">Incorrect Answers</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {completedAttempt.incorrectCount}
                    </div>
                  </div>
                  <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3.5 text-center">
                    <div className="text-xs text-slate-300 font-medium">Unattempted</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {completedAttempt.unattemptedCount}
                    </div>
                  </div>
                  <div className="bg-teal-900/40 border border-teal-700/50 rounded-xl p-3.5 text-center">
                    <div className="text-xs text-teal-300 font-medium">Accuracy</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {completedAttempt.accuracy}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Recommendations & Weak Topics */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500" />
                    Identified Weak Topics (Require Review)
                  </h3>
                  {completedAttempt.weakTopics.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {completedAttempt.weakTopics.map((topic) => (
                        <span
                          key={topic}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No major topic weaknesses identified!</p>
                  )}
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Personalized Study Recommendations
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    {completedAttempt.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Detailed Solutions & Rationales */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    Detailed Question Solutions & Compendial Explanations
                  </h3>
                  <button
                    id="retake-exam-btn"
                    onClick={() => handleStartExam(activeExam)}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-all flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Re-take Exam
                  </button>
                </div>

                <div className="space-y-6">
                  {activeExam.questions.map((q, idx) => {
                    const userAns = completedAttempt.userAnswers[idx];
                    const isCorrect = userAns === q.correctOptionIndex;
                    const isUnattempted = userAns === undefined;

                    return (
                      <div
                        key={q.id}
                        className={`p-5 rounded-2xl border transition-all ${
                          isCorrect
                            ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                            : isUnattempted
                            ? 'bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-800'
                            : 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              Q{idx + 1}.
                            </span>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {q.topic}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isCorrect && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Correct (+{activeExam.marksPerQuestion})
                              </span>
                            )}
                            {!isCorrect && !isUnattempted && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                                <XCircle className="w-3.5 h-3.5" /> Incorrect (-{activeExam.marksPerQuestion * activeExam.negativeMarkingRatio})
                              </span>
                            )}
                            {isUnattempted && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                Unattempted (0)
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-2">
                          {q.question}
                        </p>

                        {/* Options comparison */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                          {q.options.map((opt, optIdx) => {
                            const isUserChoice = userAns === optIdx;
                            const isRight = q.correctOptionIndex === optIdx;

                            let optClass = 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300';
                            if (isRight) {
                              optClass = 'bg-emerald-100/70 dark:bg-emerald-900/40 border-emerald-400 text-emerald-900 dark:text-emerald-200 font-bold';
                            } else if (isUserChoice && !isRight) {
                              optClass = 'bg-rose-100/70 dark:bg-rose-900/40 border-rose-400 text-rose-900 dark:text-rose-200';
                            }

                            return (
                              <div
                                key={optIdx}
                                className={`p-2.5 rounded-xl border flex items-center justify-between ${optClass}`}
                              >
                                <span>{String.fromCharCode(65 + optIdx)}. {opt}</span>
                                {isRight && <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />}
                                {isUserChoice && !isRight && <X className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />}
                              </div>
                            );
                          })}
                        </div>

                        {/* Explanation Box */}
                        <div className="mt-3 p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <HelpCircle className="w-3.5 h-3.5 text-emerald-600" />
                            Authoritative Clinical / Chemical Rationale:
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            {q.explanation}
                          </p>
                          {q.references && q.references.length > 0 && (
                            <div className="text-[11px] text-slate-400 pt-1">
                              <strong>Compendial References:</strong> {q.references.join(' | ')}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. DIAGNOSTIC ANALYTICS & WEAK TOPIC DETECTION */}
      {/* ========================================================================= */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
                Total Exams Attempted
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {overallStats.totalExams}
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                Across all pharmacy categories
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
                Average Score
              </div>
              <div className="text-3xl font-extrabold text-teal-600 dark:text-teal-400 mt-2">
                {overallStats.avgScore}%
              </div>
              <div className="text-xs text-slate-500 mt-1">Simulated national score percentile</div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
                Accuracy Rate
              </div>
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">
                {overallStats.avgAccuracy}%
              </div>
              <div className="text-xs text-slate-500 mt-1">Correct / Attempted ratio</div>
            </div>
          </div>

          {/* Identified Weak Topics & Direct Remediation */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-500" />
              Automated Weak-Topic Detection & Suggested Learning Actions
            </h3>
            <p className="text-xs text-slate-500">
              Our diagnostic engine identifies topics where you lost marks in recent tests and connects you directly to clinical notes and interactive tools.
            </p>

            {overallStats.weakTopics.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {overallStats.weakTopics.map((topic, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl border border-rose-100 dark:border-rose-950/60 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col justify-between"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400">
                        Needs Attention
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                        {topic}
                      </h4>
                    </div>

                    <button
                      onClick={() => onNavigateToTab && onNavigateToTab('notes')}
                      className="mt-3 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                    >
                      Read Related Notes <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                Attempt more mock exams to generate personalized topic weakness heatmaps!
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. ATTEMPT HISTORY VIEW */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-emerald-600" />
            Previous Exam Attempts & Records
          </h3>

          {attemptsHistory.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {attemptsHistory.map((attempt) => (
                <div
                  key={attempt.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                        {attempt.category}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                        {attempt.examTitle}
                      </h4>
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(attempt.completedAt).toLocaleDateString()} • {Math.round(attempt.timeSpentSeconds / 60)} mins • Accuracy: {attempt.accuracy}%
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-lg font-bold text-slate-900 dark:text-white">
                        {attempt.score} <span className="text-xs text-slate-400 font-normal">/ {attempt.totalMarks}</span>
                      </div>
                      <div className="text-xs text-emerald-600 font-semibold">{attempt.percentage}% Marks</div>
                    </div>
                    <button
                      onClick={() => {
                        const target = examPapers.find((p) => p.id === attempt.examId);
                        if (target) {
                          setActiveExam(target);
                          setCompletedAttempt(attempt);
                          setActiveTab('simulator');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                    >
                      View Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center text-slate-400 text-sm">
              No exam attempts recorded yet. Start your first simulated mock test from the catalog above!
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal to Submit Test */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-teal-600" />
              Confirm Exam Submission
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to finish and submit your exam?
            </p>

            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl text-xs space-y-2">
              <div className="flex justify-between">
                <span>Total Questions:</span>
                <span className="font-bold">{activeExam?.questions.length}</span>
              </div>
              <div className="flex justify-between text-emerald-600">
                <span>Answered:</span>
                <span className="font-bold">{Object.keys(userAnswers).length}</span>
              </div>
              <div className="flex justify-between text-amber-600">
                <span>Marked for Review:</span>
                <span className="font-bold">{markedForReview.length}</span>
              </div>
              <div className="flex justify-between text-rose-500">
                <span>Unattempted:</span>
                <span className="font-bold">
                  {(activeExam?.questions.length || 0) - Object.keys(userAnswers).length}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                id="cancel-submit-modal-btn"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                Continue Test
              </button>
              <button
                id="confirm-submit-modal-btn"
                onClick={handleSubmitExam}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-md"
              >
                Yes, Submit Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Create Exam Modal */}
      {createExamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                Create New Examination Paper (Admin)
              </h3>
              <button
                onClick={() => setCreateExamModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Exam Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., GPAT 2026 Grand Mock Series 2"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ExamCategory)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  >
                    {categoriesList.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    value={newDuration}
                    onChange={(e) => setNewDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Description & Scope</label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Summarize target syllabus and exam objectives..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setCreateExamModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!newTitle) return;
                  const newPaper: ExamPaper = {
                    id: `custom-paper-${Date.now()}`,
                    title: newTitle,
                    category: newCategory,
                    description: newDesc || 'Custom admin curated mock paper.',
                    durationMinutes: newDuration || 60,
                    totalQuestions: 5,
                    passingMarks: 50,
                    marksPerQuestion: newMarksPerQ || 4,
                    negativeMarkingRatio: newNegMark || 0.25,
                    subject: 'All Subjects',
                    difficulty: 'Medium',
                    instructions: ['Standard national test conditions apply.'],
                    tags: [newCategory, 'Custom Paper', 'Mock Test'],
                    attemptsCount: 0,
                    questions: EXAM_PAPERS_DATABASE[0].questions.slice(0, 5),
                  };
                  const updated = [newPaper, ...examPapers];
                  setExamPapers(updated);
                  try {
                    localStorage.setItem('rxscholar_custom_exams', JSON.stringify([newPaper]));
                  } catch {}
                  setCreateExamModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs"
              >
                Save & Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

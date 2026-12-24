import React, { useState, useEffect, useMemo } from 'react';
import {
  HelpCircle,
  MessageSquare,
  ThumbsUp,
  Search,
  PlusCircle,
  CheckCircle2,
  ChevronLeft,
  Send,
  User,
  Sparkles,
  Award,
  AlertCircle,
  Bookmark,
  Share2,
  Flag,
  ShieldCheck,
  Check,
  Clock,
  Eye,
  Trash2,
  ExternalLink,
  BookOpen,
  Filter,
} from 'lucide-react';
import { QuestionItem, AnswerItem, SubjectId, UserRole, ReportItem } from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';
import { DbService } from '../../services/dbService';

interface QAViewProps {
  questions: QuestionItem[];
  selectedSubjectId: string | null;
  onSelectSubject: (subId: string | null) => void;
}

export const QAView: React.FC<QAViewProps> = ({
  questions,
  selectedSubjectId,
  onSelectSubject,
}) => {
  const { user, toggleBookmark, isBookmarked } = useAuth();
  const [activeQuestion, setActiveQuestion] = useState<QuestionItem | null>(null);
  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [newAnswerText, setNewAnswerText] = useState('');
  const [newAnswerRefs, setNewAnswerRefs] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  // Ask Question Modal
  const [askModalOpen, setAskModalOpen] = useState(false);
  const [askSubject, setAskSubject] = useState<SubjectId>('pharmacology');
  const [askTopic, setAskTopic] = useState('');
  const [askTitle, setAskTitle] = useState('');
  const [askBody, setAskBody] = useState('');
  const [askTags, setAskTags] = useState('');
  const [isPYQ, setIsPYQ] = useState(false);
  const [pyqExam, setPyqExam] = useState('GPAT 2024');

  // Report Modal
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'question' | 'answer'; id: string; title: string } | null>(null);
  const [reportReason, setReportReason] = useState<ReportItem['reason']>('incorrect_info');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  // Search, Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'solved' | 'unanswered' | 'pyq'>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'upvotes' | 'answers' | 'views'>('newest');
  const [shareCopied, setShareCopied] = useState(false);
  const [upvotedAnswers, setUpvotedAnswers] = useState<Record<string, boolean>>({});
  const [upvotedQuestions, setUpvotedQuestions] = useState<Record<string, boolean>>({});

  const isStaff = user?.role === 'admin' || user?.role === 'faculty';

  // Available topics
  const availableTopics = useMemo(() => {
    if (!selectedSubjectId || selectedSubjectId === 'all') {
      const allTopics = new Set<string>();
      questions.forEach((q) => {
        if (q.topic) allTopics.add(q.topic);
      });
      return Array.from(allTopics);
    }
    const cat = SUBJECT_CATEGORIES.find((c) => c.id === selectedSubjectId);
    if (cat && cat.topics) return cat.topics;
    const matched = new Set<string>();
    questions.filter((q) => q.subjectId === selectedSubjectId).forEach((q) => {
      if (q.topic) matched.add(q.topic);
    });
    return Array.from(matched);
  }, [selectedSubjectId, questions]);

  // Filter questions
  const filteredQuestions = useMemo(() => {
    return questions
      .filter((q) => {
        const matchesSubject =
          !selectedSubjectId || selectedSubjectId === 'all'
            ? true
            : q.subjectId === selectedSubjectId;

        const matchesStatus =
          statusFilter === 'all'
            ? true
            : statusFilter === 'solved'
            ? q.isSolved || q.isAnswered
            : statusFilter === 'unanswered'
            ? !q.isAnswered || q.answersCount === 0
            : statusFilter === 'pyq'
            ? q.isPYQ
            : true;

        const matchesTopic =
          selectedTopic === 'all' ? true : q.topic?.toLowerCase() === selectedTopic.toLowerCase();

        const queryStr = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !queryStr ||
          q.title.toLowerCase().includes(queryStr) ||
          q.body.toLowerCase().includes(queryStr) ||
          (q.topic && q.topic.toLowerCase().includes(queryStr)) ||
          q.tags.some((t) => t.toLowerCase().includes(queryStr));

        return matchesSubject && matchesStatus && matchesTopic && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'upvotes') return (b.upvotes || 0) - (a.upvotes || 0);
        if (sortBy === 'answers') return (b.answersCount || 0) - (a.answersCount || 0);
        if (sortBy === 'views') return (b.views || 0) - (a.views || 0);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [questions, selectedSubjectId, statusFilter, selectedTopic, searchQuery, sortBy]);

  // Load answers when active question changes
  useEffect(() => {
    if (activeQuestion) {
      DbService.getAnswersForQuestion(activeQuestion.id).then((list) => {
        // Sort verified and accepted answers first
        const sorted = [...list].sort((a, b) => {
          if (a.isVerified && !b.isVerified) return -1;
          if (!a.isVerified && b.isVerified) return 1;
          if (a.isAccepted && !b.isAccepted) return -1;
          if (!a.isAccepted && b.isAccepted) return 1;
          return (b.upvotes || 0) - (a.upvotes || 0);
        });
        setAnswers(sorted);
      });
    }
  }, [activeQuestion]);

  const handleOpenQuestion = (q: QuestionItem) => {
    setActiveQuestion(q);
    // increment views
    q.views = (q.views || 0) + 1;
    DbService.updateQuestion(q);
  };

  const handleUpvoteQuestion = async (qId: string) => {
    if (upvotedQuestions[qId]) return;
    const newCount = await DbService.upvoteQuestion(qId);
    setUpvotedQuestions((prev) => ({ ...prev, [qId]: true }));
    if (activeQuestion && activeQuestion.id === qId) {
      setActiveQuestion({ ...activeQuestion, upvotes: newCount });
    }
  };

  const handleUpvoteAnswer = async (ansId: string) => {
    if (upvotedAnswers[ansId]) return;
    const newCount = await DbService.upvoteAnswer(ansId);
    setUpvotedAnswers((prev) => ({ ...prev, [ansId]: true }));
    setAnswers((prev) =>
      prev.map((a) => (a.id === ansId ? { ...a, upvotes: newCount } : a))
    );
  };

  const handleToggleVerifyAnswer = async (ansId: string, currentStatus: boolean) => {
    if (!isStaff) return;
    const verifiedBy = user?.displayName
      ? `${user.displayName} - ${user.role.toUpperCase()}`
      : 'Faculty Lead';
    await DbService.verifyAnswer(ansId, !currentStatus, verifiedBy);
    setAnswers((prev) =>
      prev.map((a) =>
        a.id === ansId
          ? {
              ...a,
              isVerified: !currentStatus,
              verifiedBy: !currentStatus ? verifiedBy : undefined,
              verifiedAt: !currentStatus ? new Date().toISOString() : undefined,
            }
          : a
      )
    );
  };

  const handleToggleAcceptAnswer = async (ansId: string) => {
    if (!activeQuestion) return;
    const isOwner = user?.uid === activeQuestion.authorId;
    if (!isStaff && !isOwner) return;

    await DbService.acceptAnswer(ansId, activeQuestion.id);
    setAnswers((prev) =>
      prev.map((a) => ({
        ...a,
        isAccepted: a.id === ansId ? !a.isAccepted : false,
      }))
    );
    setActiveQuestion((prev) => (prev ? { ...prev, isSolved: true } : null));
  };

  const handleDeleteAnswer = async (ansId: string) => {
    if (!confirm('Are you sure you want to delete this answer?')) return;
    await DbService.deleteAnswer(ansId);
    setAnswers((prev) => prev.filter((a) => a.id !== ansId));
    if (activeQuestion) {
      setActiveQuestion((prev) =>
        prev
          ? {
              ...prev,
              answersCount: Math.max(0, (prev.answersCount || 1) - 1),
            }
          : null
      );
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    if (!confirm('Are you sure you want to delete this question?')) return;
    await DbService.deleteQuestion(qId);
    setActiveQuestion(null);
  };

  const handlePostAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnswerText.trim() || !activeQuestion) return;

    setSubmittingAnswer(true);
    try {
      const refList = newAnswerRefs
        .split('\n')
        .map((r) => r.trim())
        .filter((r) => r.length > 0);

      const newAnswer: AnswerItem = {
        id: `ans_${Date.now()}`,
        questionId: activeQuestion.id,
        authorId: user?.uid || 'user_guest',
        authorName: user?.displayName || 'Community Member',
        authorRole: user?.role || 'student',
        authorInstitution: user?.institution,
        content: newAnswerText.trim(),
        references: refList.length > 0 ? refList : undefined,
        upvotes: 1,
        isAccepted: false,
        isVerified: user?.role === 'faculty' || user?.role === 'admin',
        verifiedBy:
          user?.role === 'faculty' || user?.role === 'admin'
            ? `${user.displayName || 'Staff'} (${user.role.toUpperCase()})`
            : undefined,
        createdAt: new Date().toISOString(),
      };

      await DbService.addAnswer(newAnswer);
      setAnswers((prev) => [newAnswer, ...prev]);
      setNewAnswerText('');
      setNewAnswerRefs('');
      setActiveQuestion((prev) =>
        prev
          ? {
              ...prev,
              answersCount: (prev.answersCount || 0) + 1,
              isAnswered: true,
            }
          : null
      );
    } catch (err) {
      console.error('Failed to post answer:', err);
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askTitle.trim() || !askBody.trim()) return;

    const newQ: QuestionItem = {
      id: `q_${Date.now()}`,
      title: askTitle.trim(),
      body: askBody.trim(),
      subjectId: askSubject,
      topic: askTopic.trim() || 'General Subject Discussion',
      authorId: user?.uid || 'user_guest',
      authorName: user?.displayName || 'Pharmacy Scholar',
      authorRole: user?.role || 'student',
      tags: askTags
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0),
      isPYQ: isPYQ,
      pyqExamYear: isPYQ ? pyqExam : undefined,
      upvotes: 1,
      answersCount: 0,
      isAnswered: false,
      isSolved: false,
      views: 1,
      createdAt: new Date().toISOString(),
    };

    await DbService.addQuestion(newQ);
    setAskModalOpen(false);
    setAskTitle('');
    setAskBody('');
    setAskTopic('');
    setAskTags('');
    setIsPYQ(false);
    setActiveQuestion(newQ);
  };

  const handleShareQuestion = (q: QuestionItem) => {
    const shareUrl = `${window.location.origin}/#qa-${q.id}`;
    if (navigator.share) {
      navigator
        .share({
          title: q.title,
          text: `Read this Pharmacy Q&A on RxScholar: ${q.title}`,
          url: shareUrl,
        })
        .catch(() => {});
      return;
    }
    navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2500);
  };

  const handleOpenReport = (type: 'question' | 'answer', id: string, title: string) => {
    setReportTarget({ type, id, title });
    setReportReason('incorrect_info');
    setReportDetails('');
    setReportSuccess(false);
    setReportModalOpen(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;

    const report: ReportItem = {
      id: `rep_${Date.now()}`,
      reporterId: user?.uid || 'anonymous',
      reporterName: user?.displayName || 'Anonymous User',
      reporterEmail: user?.email,
      targetType: reportTarget.type,
      targetId: reportTarget.id,
      targetTitle: reportTarget.title,
      reason: reportReason,
      reasonDetails: reportDetails.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    await DbService.addReport(report);
    setReportSuccess(true);
    setTimeout(() => {
      setReportModalOpen(false);
      setReportSuccess(false);
    }, 1800);
  };

  // ----------------------------------------------------
  // QUESTION DETAILS & ANSWERS VIEW
  // ----------------------------------------------------
  if (activeQuestion) {
    const category = SUBJECT_CATEGORIES.find((c) => c.id === activeQuestion.subjectId);
    const bookmarked = isBookmarked(activeQuestion.id);
    const isQuestionAuthor = user?.uid === activeQuestion.authorId;

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-16">
        {/* Navigation & Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <button
            id="back-to-qa-btn"
            onClick={() => setActiveQuestion(null)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-emerald-600" />
            <span>Back to All Questions</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              id="share-qa-btn"
              onClick={() => handleShareQuestion(activeQuestion)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition cursor-pointer"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </button>

            <button
              id="bookmark-qa-btn"
              onClick={() =>
                toggleBookmark({
                  id: `bm-${activeQuestion.id}`,
                  userId: user?.uid || 'guest',
                  itemType: 'question',
                  itemId: activeQuestion.id,
                  itemTitle: activeQuestion.title,
                  itemSubject: activeQuestion.subjectId,
                  savedAt: new Date().toISOString(),
                })
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                bookmarked
                  ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-white' : ''}`} />
              <span className="hidden sm:inline">{bookmarked ? 'Saved' : 'Save'}</span>
            </button>

            <button
              id="report-qa-btn"
              onClick={() => handleOpenReport('question', activeQuestion.id, activeQuestion.title)}
              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition border border-transparent hover:border-rose-200 cursor-pointer"
              title="Report Question"
            >
              <Flag className="w-4 h-4" />
            </button>

            {(isQuestionAuthor || isStaff) && (
              <button
                id="delete-qa-btn"
                onClick={() => handleDeleteQuestion(activeQuestion.id)}
                className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition border border-transparent hover:border-rose-200 cursor-pointer"
                title="Delete Question"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Main Question Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              {category?.name || activeQuestion.subjectId}
            </span>
            {activeQuestion.topic && (
              <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                {activeQuestion.topic}
              </span>
            )}
            {activeQuestion.isPYQ && (
              <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-purple-600" />
                <span>{activeQuestion.pyqExamYear || 'Previous Year Question (PYQ)'}</span>
              </span>
            )}
            {activeQuestion.isSolved && (
              <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-500 text-white flex items-center gap-1 shadow-2xs">
                <CheckCircle2 className="w-3 h-3" /> Solved
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
            {activeQuestion.title}
          </h1>

          <div className="text-slate-800 text-sm sm:text-base leading-relaxed whitespace-pre-line">
            {activeQuestion.body}
          </div>

          {/* Tags */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            {activeQuestion.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700"
              >
                #{tag}
              </span>
            ))}
          </div>

          {/* Question Metadata Footer */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-700 text-white font-bold flex items-center justify-center text-xs">
                {activeQuestion.authorName.charAt(0)}
              </div>
              <div>
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <span>{activeQuestion.authorName}</span>
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                    {activeQuestion.authorRole}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Asked on {new Date(activeQuestion.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                {activeQuestion.views || 0} views
              </span>
              <button
                id="upvote-main-q-btn"
                onClick={() => handleUpvoteQuestion(activeQuestion.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                  upvotedQuestions[activeQuestion.id]
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <ThumbsUp className={`w-3.5 h-3.5 ${upvotedQuestions[activeQuestion.id] ? 'fill-white' : ''}`} />
                <span>Helpful ({activeQuestion.upvotes || 0})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Answers List Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>{answers.length} Answers</span>
            </h2>
          </div>

          {answers.length === 0 ? (
            <div className="bg-white p-8 text-center rounded-xl border border-slate-200 text-slate-500 text-xs">
              No answers posted yet. Be the first pharmacy expert or student to contribute!
            </div>
          ) : (
            answers.map((ans) => {
              const isAnsAuthor = user?.uid === ans.authorId;

              return (
                <div
                  key={ans.id}
                  id={`answer-card-${ans.id}`}
                  className={`p-6 rounded-xl border transition shadow-2xs space-y-4 ${
                    ans.isVerified
                      ? 'bg-emerald-50/40 border-emerald-300 ring-1 ring-emerald-200'
                      : ans.isAccepted
                      ? 'bg-blue-50/40 border-blue-300 ring-1 ring-blue-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  {/* Badges Banner: Verified & Accepted */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {ans.isVerified && (
                        <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-600 text-white flex items-center gap-1.5 shadow-2xs">
                          <ShieldCheck className="w-4 h-4 text-emerald-100" />
                          <span>VERIFIED BY FACULTY</span>
                        </span>
                      )}
                      {ans.isAccepted && (
                        <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-blue-600 text-white flex items-center gap-1.5 shadow-2xs">
                          <CheckCircle2 className="w-4 h-4 text-blue-100" />
                          <span>ACCEPTED SOLUTION</span>
                        </span>
                      )}
                    </div>

                    {/* Staff & Author Action Controls */}
                    <div className="flex items-center gap-1.5">
                      {isStaff && (
                        <button
                          onClick={() => handleToggleVerifyAnswer(ans.id, !!ans.isVerified)}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                            ans.isVerified
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-white hover:bg-emerald-50 text-slate-600 border-slate-300'
                          }`}
                          title="Toggle Faculty Verification"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                          {ans.isVerified ? 'Verified' : 'Verify Answer'}
                        </button>
                      )}

                      {(isStaff || isQuestionAuthor) && (
                        <button
                          onClick={() => handleToggleAcceptAnswer(ans.id)}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                            ans.isAccepted
                              ? 'bg-blue-100 text-blue-800 border-blue-300'
                              : 'bg-white hover:bg-blue-50 text-slate-600 border-slate-300'
                          }`}
                          title="Mark as accepted solution"
                        >
                          <Check className="w-3.5 h-3.5 inline mr-1" />
                          {ans.isAccepted ? 'Accepted' : 'Accept'}
                        </button>
                      )}

                      <button
                        onClick={() => handleOpenReport('answer', ans.id, `Answer by ${ans.authorName}`)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Report Answer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>

                      {(isAnsAuthor || isStaff) && (
                        <button
                          onClick={() => handleDeleteAnswer(ans.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Delete Answer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Answer Content */}
                  <div className="text-slate-800 text-sm leading-relaxed whitespace-pre-line">
                    {ans.content}
                  </div>

                  {/* Standard References / Textbook Citations */}
                  {ans.references && ans.references.length > 0 && (
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
                      <div className="font-bold text-slate-700 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Textbook & Pharmacopeial References:</span>
                      </div>
                      <ul className="list-disc pl-5 text-slate-600 space-y-0.5 font-medium">
                        {ans.references.map((ref, rIdx) => (
                          <li key={rIdx}>{ref}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Answer Author & Upvotes Bar */}
                  <div className="pt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-xs">
                        {ans.authorName.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 flex items-center gap-1.5">
                          <span>{ans.authorName}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              ans.authorRole === 'faculty' || ans.authorRole === 'admin'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {ans.authorRole}
                          </span>
                        </div>
                        {ans.authorInstitution && (
                          <div className="text-[10px] text-slate-400">{ans.authorInstitution}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-slate-400">
                        {new Date(ans.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        onClick={() => handleUpvoteAnswer(ans.id)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-bold transition cursor-pointer ${
                          upvotedAnswers[ans.id]
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <ThumbsUp className={`w-3.5 h-3.5 ${upvotedAnswers[ans.id] ? 'fill-white' : ''}`} />
                        <span>{ans.upvotes || 0}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Post New Answer Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-600" />
            <span>Contribute an Answer</span>
          </h3>

          <form onSubmit={handlePostAnswer} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Your Scientific / Clinical Answer
              </label>
              <textarea
                id="new-answer-textarea"
                rows={5}
                required
                value={newAnswerText}
                onChange={(e) => setNewAnswerText(e.target.value)}
                placeholder="Provide a thorough, evidence-based answer explaining the mechanism, pharmacokinetics, or regulatory reasoning..."
                className="w-full p-3 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800 transition font-normal"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Standard References (Optional, 1 per line)
              </label>
              <textarea
                id="new-answer-refs-textarea"
                rows={2}
                value={newAnswerRefs}
                onChange={(e) => setNewAnswerRefs(e.target.value)}
                placeholder="e.g. Goodman & Gilman's Pharmacological Basis of Therapeutics, 14th Ed. Ch. 22"
                className="w-full p-2.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 transition"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-400">
                {user ? `Posting as ${user.displayName} (${user.role})` : 'Posting as Guest'}
              </span>
              <button
                id="submit-answer-btn"
                type="submit"
                disabled={submittingAnswer || !newAnswerText.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingAnswer ? 'Posting Answer...' : 'Post Answer'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // Q&A DIRECTORY / LIST VIEW
  // ----------------------------------------------------
  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1">
            <HelpCircle className="w-4 h-4 text-emerald-600" />
            <span>Community & Academic Q&A</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Pharmacy Questions & Answers
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Ask pharmaceutical formulation questions, clarify pharmacology mechanisms, and review faculty-verified answers.
          </p>
        </div>

        <button
          id="ask-question-btn"
          onClick={() => setAskModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Ask a Question</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Box */}
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              id="qa-search-input"
              type="text"
              placeholder="Search questions by topic, drug name, concept, or tag..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800 transition"
            />
          </div>

          {/* Subject Filter */}
          <div className="md:col-span-3">
            <select
              id="qa-subject-filter"
              value={selectedSubjectId || 'all'}
              onChange={(e) => {
                onSelectSubject(e.target.value === 'all' ? null : e.target.value);
                setSelectedTopic('all');
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Subjects (14 Categories)</option>
              {SUBJECT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Filter */}
          <div className="md:col-span-3">
            <select
              id="qa-sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-2 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="upvotes">Sort: Most Upvoted</option>
              <option value="answers">Sort: Most Answers</option>
              <option value="views">Sort: Most Viewed</option>
            </select>
          </div>
        </div>

        {/* Filter Pills & Topic Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 mr-1">Status:</span>
            {[
              { id: 'all', label: 'All Questions' },
              { id: 'solved', label: 'Solved / Answered' },
              { id: 'unanswered', label: 'Needs Answer' },
              { id: 'pyq', label: 'Previous Year (PYQ)' },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() => setStatusFilter(btn.id as any)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  statusFilter === btn.id
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {availableTopics.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-400">Topic:</span>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="px-2.5 py-1 text-xs bg-slate-50 rounded-md border border-slate-200 text-slate-800 font-medium"
              >
                <option value="all">All Topics</option>
                {availableTopics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Questions List */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No questions found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try adjusting your search criteria or be the first to ask a question!
          </p>
          <button
            onClick={() => setAskModalOpen(true)}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Ask a Question
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q) => {
            const category = SUBJECT_CATEGORIES.find((c) => c.id === q.subjectId);
            const bookmarked = isBookmarked(q.id);

            return (
              <div
                key={q.id}
                id={`qa-item-${q.id}`}
                onClick={() => handleOpenQuestion(q)}
                className="bg-white p-5 rounded-xl border border-slate-200 hover:border-emerald-400 hover:shadow-xs transition duration-150 cursor-pointer space-y-3 group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {category?.shortName || q.subjectId}
                      </span>
                      {q.topic && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {q.topic}
                        </span>
                      )}
                      {q.isPYQ && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                          {q.pyqExamYear || 'PYQ'}
                        </span>
                      )}
                      {q.isSolved && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Solved
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-emerald-700 transition leading-snug">
                      {q.title}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {q.body}
                    </p>
                  </div>

                  {/* Stats Counter Box */}
                  <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-slate-50 border border-slate-100 min-w-16 shrink-0">
                    <span className="text-base font-extrabold text-slate-900">
                      {q.answersCount || 0}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      {q.answersCount === 1 ? 'Answer' : 'Answers'}
                    </span>
                  </div>
                </div>

                {/* Footer Row */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700">{q.authorName}</span>
                    <span>•</span>
                    <span className="text-[11px]">
                      {new Date(q.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-[11px]">
                      <Eye className="w-3 h-3 text-slate-400" />
                      {q.views || 0}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                      <ThumbsUp className="w-3 h-3 text-slate-400" />
                      {q.upvotes || 0}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ask Question Modal */}
      {askModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-emerald-600" />
                <span>Ask a Pharmacy Question</span>
              </h3>
              <button
                onClick={() => setAskModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateQuestion} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Subject Discipline
                </label>
                <select
                  value={askSubject}
                  onChange={(e) => setAskSubject(e.target.value as SubjectId)}
                  className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800 font-medium"
                >
                  {SUBJECT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Topic / Sub-discipline (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Biopharmaceutics, Beta-Blockers, HPLC Assays"
                  value={askTopic}
                  onChange={(e) => setAskTopic(e.target.value)}
                  className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Question Title / Statement *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Why is Nitroglycerin administered sublingually instead of orally?"
                  value={askTitle}
                  onChange={(e) => setAskTitle(e.target.value)}
                  className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Detailed Explanation / Context *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Provide background, clinical scenario, or specific mechanism you are trying to understand..."
                  value={askBody}
                  onChange={(e) => setAskBody(e.target.value)}
                  className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bioavailability, Sublingual, Pharmacokinetics"
                  value={askTags}
                  onChange={(e) => setAskTags(e.target.value)}
                  className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPYQ}
                    onChange={(e) => setIsPYQ(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Previous Year Question (PYQ)</span>
                </label>

                {isPYQ && (
                  <input
                    type="text"
                    placeholder="e.g. GPAT 2024 / NAPLEX"
                    value={pyqExam}
                    onChange={(e) => setPyqExam(e.target.value)}
                    className="flex-1 p-1.5 text-xs bg-slate-50 rounded-md border border-slate-200"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAskModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
                >
                  Submit Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModalOpen && reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-rose-700 flex items-center gap-2">
                <Flag className="w-4 h-4 text-rose-600" />
                <span>Report Content to Faculty Moderation</span>
              </h3>
              <button
                onClick={() => setReportModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {reportSuccess ? (
              <div className="p-4 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold text-center space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                <p>Report submitted successfully!</p>
                <p className="text-[11px] font-normal text-emerald-700">
                  Our faculty moderation team will review this item promptly.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="space-y-3">
                <p className="text-xs text-slate-600">
                  Reporting: <span className="font-bold text-slate-800">{reportTarget.title}</span>
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reason</label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value as any)}
                    className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800 font-medium"
                  >
                    <option value="incorrect_info">Incorrect Clinical / Pharmacological Info</option>
                    <option value="spam_inappropriate">Spam, Advertising or Inappropriate Language</option>
                    <option value="copyright">Copyright / Uncited Textbook Infringement</option>
                    <option value="harassment">Harassment or Abuse</option>
                    <option value="other">Other Violation</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Details / Explanation (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide specific correction or guideline reference..."
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    className="w-full p-2 text-xs bg-slate-50 rounded-lg border border-slate-200 text-slate-800"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

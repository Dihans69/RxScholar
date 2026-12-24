import React, { useState } from 'react';
import {
  FileCheck2,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  CheckSquare,
  HelpCircle,
  Newspaper,
  Microscope,
  Pill,
  ExternalLink,
  Eye,
  Trash2,
  Edit,
  Send,
  Sparkles,
  AlertCircle,
  Check,
  X,
  MessageSquare,
} from 'lucide-react';
import {
  ContentSubmission,
  SubmissionStatus,
  SubjectId,
} from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { DbService } from '../../services/dbService';

interface AdminModerationQueueProps {
  submissions?: ContentSubmission[];
  adminRole?: string;
  onRefreshData: () => void;
  onSetStatusMessage: (msg: string) => void;
}

export const AdminModerationQueue: React.FC<AdminModerationQueueProps> = ({
  submissions = [],
  adminRole = 'SUPER_ADMIN',
  onRefreshData,
  onSetStatusMessage,
}) => {
  const isMainAdmin = adminRole === 'SUPER_ADMIN';
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [reviewingSub, setReviewingSub] = useState<ContentSubmission | null>(null);
  const [moderatorComment, setModeratorComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const filteredSubmissions = (submissions || []).filter((s) => {
    const matchesSearch =
      s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.content && s.content.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.topic && s.topic.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    const matchesType = typeFilter === 'all' || s.contentType === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const handleUpdateStatus = async (
    subId: string,
    newStatus: SubmissionStatus,
    note?: string
  ) => {
    setActionLoading(true);
    try {
      await DbService.updateSubmissionStatus(subId, newStatus, note);
      onSetStatusMessage(`Submission status marked as ${newStatus.toUpperCase()}`);
      if (reviewingSub && reviewingSub.id === subId) {
        setReviewingSub({
          ...reviewingSub,
          status: newStatus,
          moderatorNotes: note || reviewingSub.moderatorNotes,
        });
      }
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to update submission status');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublishLive = async (sub: ContentSubmission) => {
    if (
      !window.confirm(
        `Publish "${sub.title}" LIVE to the ${sub.contentType.toUpperCase()} library immediately?`
      )
    ) {
      return;
    }

    setActionLoading(true);
    try {
      const createdItemId = await DbService.publishSubmissionToLive(sub);
      onSetStatusMessage(
        `Published successfully! Created item ID: ${createdItemId}`
      );
      setReviewingSub(null);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to publish submission to live repository');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSubmission = async (subId: string, title: string) => {
    if (!window.confirm(`Delete submission "${title}" permanently?`)) return;

    setActionLoading(true);
    try {
      await DbService.deleteSubmission(subId);
      onSetStatusMessage(`Submission "${title}" removed from queue.`);
      if (reviewingSub?.id === subId) setReviewingSub(null);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete submission');
    } finally {
      setActionLoading(false);
    }
  };

  const getTypeIcon = (type: ContentSubmission['contentType']) => {
    switch (type) {
      case 'note':
        return <BookOpen className="w-3.5 h-3.5 text-emerald-600" />;
      case 'mcq':
        return <CheckSquare className="w-3.5 h-3.5 text-amber-600" />;
      case 'question':
        return <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />;
      case 'news':
        return <Newspaper className="w-3.5 h-3.5 text-blue-600" />;
      case 'research':
        return <Microscope className="w-3.5 h-3.5 text-teal-600" />;
      case 'drug':
        return <Pill className="w-3.5 h-3.5 text-purple-600" />;
      default:
        return <FileCheck2 className="w-3.5 h-3.5 text-slate-600" />;
    }
  };

  const getStatusBadge = (status: SubmissionStatus) => {
    switch (status) {
      case 'published':
        return (
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Published Live
          </span>
        );
      case 'approved':
        return (
          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold inline-flex items-center gap-1">
            <Check className="w-3 h-3" /> Approved
          </span>
        );
      case 'reviewing':
        return (
          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> In Review
          </span>
        );
      case 'rejected':
        return (
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold inline-flex items-center gap-1">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> Pending Review
          </span>
        );
    }
  };

  const pendingCount = (submissions || []).filter(
    (s) => s.status === 'pending' || s.status === 'reviewing'
  ).length;

  return (
    <div className="space-y-5">
      {/* Header banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-800 font-serif flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-emerald-600" />
            <span>Academic Moderation & Peer Review Queue</span>
          </h3>
          <p className="text-xs text-slate-500">
            Review community submitted notes, practice questions, and pharma research before publishing them to the live repository.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <span className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold border border-amber-300">
              {pendingCount} Awaiting Faculty Action
            </span>
          )}
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
            {submissions.length} Total Submissions
          </span>
        </div>
      </div>

      {/* Filter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, author, keyword..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
          />
        </div>

        <div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
          >
            <option value="all">All Content Formats</option>
            <option value="note">Study Notes</option>
            <option value="mcq">Practice MCQs</option>
            <option value="question">Forum Questions</option>
            <option value="news">Pharma News</option>
            <option value="research">Pharma Research</option>
            <option value="drug">Drug Monographs</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
          >
            <option value="all">All Review Statuses</option>
            <option value="pending">Pending Review Only</option>
            <option value="reviewing">Under Revision</option>
            <option value="approved">Approved (Draft)</option>
            <option value="published">Published Live</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Submissions Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Content Item / Prompt</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Subject / Topic</th>
                <th className="px-4 py-3">Contributor</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Moderation Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No submissions found matching this filter criteria.
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/80 transition">
                    {/* Title */}
                    <td className="px-4 py-3 max-w-sm">
                      <p className="font-bold text-slate-900 line-clamp-1">{sub.title}</p>
                      {sub.summary && (
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {sub.summary}
                        </p>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Submitted: {new Date(sub.submittedAt).toLocaleDateString()}
                      </p>
                    </td>

                    {/* Format */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px] capitalize">
                        {getTypeIcon(sub.contentType)}
                        <span>{sub.contentType}</span>
                      </span>
                    </td>

                    {/* Subject & Topic */}
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800 capitalize">
                        {sub.subjectId}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {sub.topic || 'General'}
                      </p>
                    </td>

                    {/* Contributor */}
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800 truncate">{sub.userName}</p>
                      <p className="text-[10px] text-slate-400 truncate">{sub.userRole || 'Contributor'}</p>
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      {getStatusBadge(sub.status)}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setReviewingSub(sub);
                            setModeratorComment(sub.moderatorNotes || '');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Review</span>
                        </button>

                        {isMainAdmin && sub.status !== 'published' && (
                          <button
                            onClick={() => handlePublishLive(sub)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-2xs"
                            title="Directly publish live to repository"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Publish Live</span>
                          </button>
                        )}

                        {isMainAdmin && (
                          <button
                            onClick={() => handleDeleteSubmission(sub.id, sub.title)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete submission"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Modal */}
      {reviewingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col my-6">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-emerald-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-600/30 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                  {getTypeIcon(reviewingSub.contentType)}
                </div>
                <div>
                  <h3 className="font-bold text-base font-serif">{reviewingSub.title}</h3>
                  <p className="text-xs text-emerald-200">
                    Format: {reviewingSub.contentType.toUpperCase()} · Submitted by {reviewingSub.userName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReviewingSub(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              {/* Submission metadata pills */}
              <div className="flex flex-wrap gap-2 items-center p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold text-slate-500">Status:</span>
                {getStatusBadge(reviewingSub.status)}
                <span className="text-slate-300">|</span>
                <span className="text-slate-600 font-semibold">Subject: {reviewingSub.subjectId}</span>
                {reviewingSub.topic && (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-600 font-semibold">Topic: {reviewingSub.topic}</span>
                  </>
                )}
                {reviewingSub.difficulty && (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-600 font-semibold">Difficulty: {reviewingSub.difficulty}</span>
                  </>
                )}
              </div>

              {/* Summary */}
              {reviewingSub.summary && (
                <div>
                  <span className="font-bold text-slate-700 block mb-1">Summary / Abstract</span>
                  <p className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 leading-relaxed">
                    {reviewingSub.summary}
                  </p>
                </div>
              )}

              {/* MCQ Options Breakdown if MCQ */}
              {reviewingSub.contentType === 'mcq' && reviewingSub.options && (
                <div className="space-y-2 p-3 bg-amber-50/60 border border-amber-200 rounded-xl">
                  <span className="font-bold text-amber-900 block">MCQ Options:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {reviewingSub.options.map((opt) => {
                      const isCorrect = reviewingSub.correctOptionId === opt.id;
                      return (
                        <div
                          key={opt.id}
                          className={`p-2 rounded-lg border flex items-center gap-2 ${
                            isCorrect
                              ? 'bg-emerald-100 border-emerald-400 text-emerald-900 font-bold'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-bold flex items-center justify-center uppercase">
                            {opt.id}
                          </span>
                          <span>{opt.text}</span>
                          {isCorrect && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 ml-auto" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {reviewingSub.explanation && (
                    <div className="pt-2 border-t border-amber-200/60">
                      <span className="font-bold text-amber-900 block mb-0.5">Explanation:</span>
                      <p className="text-slate-700">{reviewingSub.explanation}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Main Content Body */}
              {reviewingSub.content && reviewingSub.contentType !== 'mcq' && (
                <div>
                  <span className="font-bold text-slate-700 block mb-1">Full Content Body</span>
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 leading-relaxed font-mono whitespace-pre-wrap max-h-60 overflow-y-auto">
                    {reviewingSub.content}
                  </div>
                </div>
              )}

              {/* Research Hub Specific Fields */}
              {reviewingSub.contentType === 'research' && (
                <div className="p-3.5 bg-purple-50/60 border border-purple-200 rounded-xl space-y-3">
                  <span className="font-bold text-purple-900 block text-xs uppercase tracking-wider">
                    Research Publication Details
                  </span>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <strong className="text-slate-600">Discipline: </strong>
                      <span className="text-slate-900 font-semibold">{reviewingSub.researchCategory || reviewingSub.subjectId}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">Study Type: </strong>
                      <span className="text-slate-900 font-semibold">{reviewingSub.researchType || 'Original Research'}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">Journal: </strong>
                      <span className="text-slate-900 font-semibold">{reviewingSub.journal || reviewingSub.referenceOrSource}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">DOI: </strong>
                      <span className="font-mono text-purple-700">{reviewingSub.doi || 'N/A'}</span>
                    </div>
                  </div>

                  {reviewingSub.authors && reviewingSub.authors.length > 0 && (
                    <div className="text-xs">
                      <strong className="text-slate-600">Authors: </strong>
                      <span className="text-slate-800">{reviewingSub.authors.join(', ')}</span>
                    </div>
                  )}

                  {reviewingSub.objective && (
                    <div className="text-xs">
                      <strong className="text-slate-700 block mb-0.5">Objective:</strong>
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-purple-100">{reviewingSub.objective}</p>
                    </div>
                  )}

                  {reviewingSub.methodology && (
                    <div className="text-xs">
                      <strong className="text-slate-700 block mb-0.5">Methodology:</strong>
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-purple-100">{reviewingSub.methodology}</p>
                    </div>
                  )}

                  {reviewingSub.keyFindings && reviewingSub.keyFindings.length > 0 && (
                    <div className="text-xs space-y-1">
                      <strong className="text-purple-900 block">Key Findings:</strong>
                      <ul className="list-disc list-inside space-y-0.5 text-slate-800 bg-white p-2.5 rounded-lg border border-purple-100">
                        {reviewingSub.keyFindings.map((kf, i) => (
                          <li key={i}>{kf}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {reviewingSub.results && (
                    <div className="text-xs">
                      <strong className="text-slate-700 block mb-0.5">Results:</strong>
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-purple-100">{reviewingSub.results}</p>
                    </div>
                  )}

                  {reviewingSub.conclusion && (
                    <div className="text-xs">
                      <strong className="text-slate-700 block mb-0.5">Conclusion:</strong>
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-purple-100">{reviewingSub.conclusion}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Reference */}
              {reviewingSub.referenceOrSource && (
                <div>
                  <span className="font-bold text-slate-700 block mb-1">Citation / Reference Source</span>
                  <p className="text-slate-600 italic">{reviewingSub.referenceOrSource}</p>
                </div>
              )}

              {/* Moderator Comment / Feedback Box */}
              <div className="pt-2 border-t border-slate-200">
                <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                  <span>Faculty Moderator Feedback / Notes:</span>
                </label>
                <textarea
                  rows={2}
                  value={moderatorComment}
                  onChange={(e) => setModeratorComment(e.target.value)}
                  placeholder="Provide constructive feedback, required adjustments, or reason for rejection..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Modal Footer Controls */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleUpdateStatus(
                      reviewingSub.id,
                      'rejected',
                      moderatorComment
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold transition flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>

                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleUpdateStatus(
                      reviewingSub.id,
                      'reviewing',
                      moderatorComment
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition flex items-center gap-1"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Request Revisions</span>
                </button>

                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleUpdateStatus(
                      reviewingSub.id,
                      'approved',
                      moderatorComment
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 text-xs font-bold transition flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark Approved</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReviewingSub(null)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200/60 rounded-lg font-semibold"
                >
                  Close
                </button>

                <button
                  disabled={actionLoading}
                  onClick={() => handlePublishLive(reviewingSub)}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Publish Live to Repository</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

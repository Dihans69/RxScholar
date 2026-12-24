import React, { useState } from 'react';
import {
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  Eye,
  AlertTriangle,
  FileText,
  Check,
  X,
  MessageSquare,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { ReportItem, ReportStatus } from '../../types';
import { DbService } from '../../services/dbService';

interface AdminReportsManagerProps {
  reports?: ReportItem[];
  adminRole?: string;
  onRefreshData: () => void;
  onSetStatusMessage: (msg: string) => void;
}

export const AdminReportsManager: React.FC<AdminReportsManagerProps> = ({
  reports = [],
  adminRole = 'SUPER_ADMIN',
  onRefreshData,
  onSetStatusMessage,
}) => {
  const isMainAdmin = adminRole === 'SUPER_ADMIN';
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const filteredReports = (reports || []).filter((r) => {
    const matchesSearch =
      (r.targetTitle && r.targetTitle.toLowerCase().includes(searchTerm.toLowerCase())) ||
      r.targetId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.reporterName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.reasonDetails && r.reasonDetails.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const matchesType = typeFilter === 'all' || r.targetType === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const handleUpdateReportStatus = async (
    reportId: string,
    newStatus: ReportStatus,
    notes?: string
  ) => {
    setActionLoading(true);
    try {
      await DbService.updateReportStatus(reportId, newStatus, notes);
      onSetStatusMessage(`Report status updated to ${newStatus.toUpperCase()}`);
      if (selectedReport?.id === reportId) {
        setSelectedReport({
          ...selectedReport,
          status: newStatus,
          moderatorNotes: notes || selectedReport.moderatorNotes,
        });
      }
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to update report status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteReportedContent = async (report: ReportItem) => {
    if (
      !window.confirm(
        `WARNING: This will permanently DELETE the target ${report.targetType.toUpperCase()} item ("${
          report.targetTitle || report.targetId
        }") from the live database and resolve this report. Continue?`
      )
    ) {
      return;
    }

    setActionLoading(true);
    try {
      await DbService.deleteReportedContent(
        report.targetType,
        report.targetId
      );
      await DbService.updateReportStatus(
        report.id,
        'resolved',
        'Target content deleted by moderator',
        'Admin Moderator'
      );
      onSetStatusMessage(
        `Target ${report.targetType} deleted and report resolved successfully.`
      );
      setSelectedReport(null);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete reported content');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!window.confirm('Delete this report record permanently?')) return;

    setActionLoading(true);
    try {
      await DbService.deleteReport(reportId);
      onSetStatusMessage('Report record removed.');
      if (selectedReport?.id === reportId) setSelectedReport(null);
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete report');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: ReportStatus) => {
    switch (status) {
      case 'resolved':
        return (
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Resolved
          </span>
        );
      case 'dismissed':
        return (
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold inline-flex items-center gap-1">
            <XCircle className="w-3 h-3" /> Dismissed
          </span>
        );
      case 'reviewing':
        return (
          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> Under Review
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold inline-flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Action Required
          </span>
        );
    }
  };

  const pendingCount = (reports || []).filter((r) => r.status === 'pending' || r.status === 'reviewing').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-800 font-serif flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            <span>Community Content Reports & Flagged Inquiries</span>
          </h3>
          <p className="text-xs text-slate-500">
            Review user-flagged clinical discrepancies, formatting issues, or terms violations with one-click resolution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <span className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold border border-rose-300">
              {pendingCount} Pending Reports
            </span>
          )}
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
            {reports.length} Total Reports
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
            placeholder="Search by target title, reporter, reason..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none bg-white"
          />
        </div>

        <div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none bg-white font-medium"
          >
            <option value="all">All Flagged Item Types</option>
            <option value="note">Notes</option>
            <option value="mcq">MCQs</option>
            <option value="question">Questions</option>
            <option value="answer">Answers</option>
            <option value="drug">Drugs</option>
            <option value="news">News</option>
            <option value="research">Research</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none bg-white font-medium"
          >
            <option value="all">All Report Statuses</option>
            <option value="pending">Pending Only</option>
            <option value="reviewing">In Review Only</option>
            <option value="resolved">Resolved Only</option>
            <option value="dismissed">Dismissed Only</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Reported Content / ID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Report Reason</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No reports match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredReports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3 max-w-sm">
                      <p className="font-bold text-slate-900 truncate">
                        {r.targetTitle || r.targetId}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        Target ID: {r.targetId}
                      </p>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold text-[10px] uppercase">
                        {r.targetType}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-bold text-rose-700 capitalize">
                        {r.reason.replace('_', ' ')}
                      </p>
                      {r.reasonDetails && (
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {r.reasonDetails}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800 truncate">{r.reporterName}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </p>
                    </td>

                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      {getStatusBadge(r.status)}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedReport(r);
                            setResolutionNotes(r.moderatorNotes || '');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Review</span>
                        </button>

                        {isMainAdmin && (
                          <button
                            onClick={() => handleDeleteReport(r.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete report"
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

      {/* Review Report Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-rose-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-rose-500/30 border border-rose-400/30 flex items-center justify-center text-rose-300">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base font-serif">Report Details</h3>
                  <p className="text-xs text-rose-200">
                    Flagged by {selectedReport.reporterName} on{' '}
                    {new Date(selectedReport.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedReport(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar text-xs">
              {/* Target info card */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Target {selectedReport.targetType}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    ID: {selectedReport.targetId}
                  </span>
                </div>
                <p className="font-bold text-sm text-slate-900">
                  {selectedReport.targetTitle || 'No Title Available'}
                </p>
                {selectedReport.targetAuthorName && (
                  <p className="text-[11px] text-slate-500">
                    Author: {selectedReport.targetAuthorName}
                  </p>
                )}
              </div>

              {/* Reason badge */}
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200">
                <span className="font-bold text-rose-900 block mb-0.5">
                  Reported Issue: {selectedReport.reason.replace('_', ' ').toUpperCase()}
                </span>
                <p className="text-rose-700 leading-relaxed">
                  {selectedReport.reasonDetails || 'No additional explanation provided.'}
                </p>
              </div>

              {/* Resolution Notes Box */}
              <div>
                <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                  <span>Moderator Resolution Notes:</span>
                </label>
                <textarea
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Note actions taken (e.g. Corrected formula, false alarm, removed monograph)..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Footer buttons */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {isMainAdmin ? (
                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleDeleteReportedContent(selectedReport)
                  }
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Target Content</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 font-medium">
                  Task-scoped review (Deletion requires Main Admin)
                </span>
              )}

              <div className="flex items-center gap-2">
                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleUpdateReportStatus(
                      selectedReport.id,
                      'dismissed',
                      resolutionNotes
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition"
                >
                  Dismiss
                </button>

                <button
                  disabled={actionLoading}
                  onClick={() =>
                    handleUpdateReportStatus(
                      selectedReport.id,
                      'resolved',
                      resolutionNotes
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Resolved</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

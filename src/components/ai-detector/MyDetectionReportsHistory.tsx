import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Eye,
  FileText,
  GitCompare,
  Search,
  Shield,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { DocumentAnalysisReport } from '../../types/aiDetectorTypes';
import { DETECTOR_DOCUMENT_CATEGORIES } from '../../data/aiDetectorPresets';
import { AIDetectorService } from '../../services/aiDetectorService';

interface MyDetectionReportsHistoryProps {
  reports: DocumentAnalysisReport[];
  onSelectReport: (report: DocumentAnalysisReport) => void;
  onDeleteReport: (reportId: string) => void;
  onReanalyze?: (report: DocumentAnalysisReport) => void;
}

export const MyDetectionReportsHistory: React.FC<MyDetectionReportsHistoryProps> = ({
  reports,
  onSelectReport,
  onDeleteReport,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);

  const filteredReports = useMemo(() => {
    const now = Date.now();
    return reports.filter((r) => {
      const q = searchQuery.trim().toLowerCase();
      if (
        q &&
        !r.documentName.toLowerCase().includes(q) &&
        !(r.overallSummary || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && r.analysisMode !== categoryFilter) {
        return false;
      }
      if (dateFilter !== 'all') {
        const ts = new Date(r.analyzedAt).getTime();
        const maxAge = dateFilter === '7d' ? 7 * 86400000 : 30 * 86400000;
        if (now - ts > maxAge) return false;
      }
      return true;
    });
  }, [reports, searchQuery, categoryFilter, dateFilter]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedReports = useMemo(
    () => reports.filter((r) => compareIds.includes(r.id)).slice(0, 2),
    [reports, compareIds]
  );

  return (
    <div className="space-y-5">
      {/* Privacy & Retention Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600" />
            My Private Analysis History ({reports.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Privacy-minimal storage: summary metrics, section breakdowns, and timestamps are retained according to configured retention policy without storing full raw text unnecessarily.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {compareIds.length === 2 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5 text-teal-400" />
              Compare Selected (2)
            </button>
          )}
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900 bg-teal-50 px-3 py-2 rounded-xl border border-teal-200">
            <Shield className="w-3.5 h-3.5 text-teal-700" />
            <span>Private User-Isolated History</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 text-xs">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports by title or observation..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium"
        >
          <option value="all">All Document Categories</option>
          {DETECTOR_DOCUMENT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as 'all' | '7d' | '30d')}
          className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium"
        >
          <option value="all">All Dates</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No saved analysis reports found</p>
          <p className="text-xs text-slate-500">
            Analyze a pasted draft or uploaded document to populate your private history.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReports.map((rep) => {
            const isSelectedForCompare = compareIds.includes(rep.id);
            return (
              <div
                key={rep.id}
                className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleCompare(rep.id)}
                    title="Select for side-by-side comparison"
                    className="mt-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {isSelectedForCompare ? (
                      <CheckSquare className="w-4 h-4 text-teal-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                      <span className="uppercase">{rep.analysisMode}</span>
                      <span>•</span>
                      <span>{new Date(rep.analyzedAt).toLocaleString()}</span>
                      <span>•</span>
                      <span>{rep.wordCount.toLocaleString()} words</span>
                      <span>•</span>
                      <span>Retention: {rep.retentionPolicyDays}d</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 truncate">{rep.documentName}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2">{rep.overallSummary}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectReport(rep)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => AIDetectorService.exportReportToPdf(rep)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>

                  {confirmDeleteId === rep.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteReport(rep.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(rep.id)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                      title="Delete report"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* COMPARE TWO REPORTS MODAL */}
      {showCompareModal && comparedReports.length === 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-teal-600" />
                Side-by-Side Linguistic Report Comparison
              </h4>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Metric</th>
                    <th className="py-2 px-3 text-slate-900 font-bold">{comparedReports[0].documentName}</th>
                    <th className="py-2 pl-3 text-slate-900 font-bold">{comparedReports[1].documentName}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {[
                    ['Word Count', comparedReports[0].wordCount, comparedReports[1].wordCount],
                    ['Sentences', comparedReports[0].computedMetrics?.sentenceCount ?? '-', comparedReports[1].computedMetrics?.sentenceCount ?? '-'],
                    ['Mean Sentence Length', `${comparedReports[0].computedMetrics?.avgSentenceLength ?? '-'}w`, `${comparedReports[1].computedMetrics?.avgSentenceLength ?? '-'}w`],
                    ['Sentence StdDev', `${comparedReports[0].computedMetrics?.sentenceLengthStdDev ?? '-'}w`, `${comparedReports[1].computedMetrics?.sentenceLengthStdDev ?? '-'}w`],
                    ['Lexical Diversity (TTR)', comparedReports[0].computedMetrics?.lexicalDiversityTTR ?? '-', comparedReports[1].computedMetrics?.lexicalDiversityTTR ?? '-'],
                    ['Uniformity Index', `${comparedReports[0].patternReport?.uniformityMetric?.score ?? '-'}/100`, `${comparedReports[1].patternReport?.uniformityMetric?.score ?? '-'}/100`],
                    ['Consistency Index', `${comparedReports[0].consistencyReport?.consistencyScore ?? '-'}/100`, `${comparedReports[1].consistencyReport?.consistencyScore ?? '-'}/100`],
                  ].map(([label, v1, v2], i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-4 font-sans font-semibold text-slate-700">{label}</td>
                      <td className="py-2.5 px-3 text-slate-900">{String(v1)}</td>
                      <td className="py-2.5 pl-3 text-slate-900">{String(v2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

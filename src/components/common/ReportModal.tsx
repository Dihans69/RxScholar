import React, { useState } from 'react';
import { Flag, X, CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ReportItem, ReportReason } from '../../types';
import { DbService } from '../../services/dbService';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: 'question' | 'answer' | 'note' | 'mcq' | 'news' | 'research' | 'drug';
  targetId: string;
  targetTitle?: string;
  targetAuthorName?: string;
  onReportSubmitted?: () => void;
}

const REPORT_REASONS: { id: ReportReason; label: string; description: string }[] = [
  { id: 'incorrect_info', label: 'Incorrect Information', description: 'Factual, clinical, or chemical formula error' },
  { id: 'misleading', label: 'Misleading Content', description: 'Unclear explanation or ambiguous question stem' },
  { id: 'spam', label: 'Spam or Promotional', description: 'Commercial advertising or irrelevant spam content' },
  { id: 'copyright', label: 'Copyright or Attribution Issue', description: 'Missing source attribution or copyright conflict' },
  { id: 'offensive', label: 'Inappropriate or Offensive', description: 'Harassment, abusive language, or violation of community standards' },
  { id: 'duplicate', label: 'Duplicate Item', description: 'Exact copy of an existing monograph, note, or MCQ' },
  { id: 'other', label: 'Other Concern', description: 'Any other platform moderation issue' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetTitle,
  targetAuthorName,
  onReportSubmitted,
}) => {
  const { user } = useAuth();
  const [reason, setReason] = useState<ReportReason>('incorrect_info');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const newReport: ReportItem = {
        id: `rep_${Date.now()}`,
        reporterId: user?.uid || 'guest_user',
        reporterName: user?.displayName || 'Anonymous Scholar',
        reporterEmail: user?.email || 'user@rxscholar.edu',
        targetType,
        targetId,
        targetTitle: targetTitle || `Item ID: ${targetId}`,
        targetAuthorName,
        reason,
        reasonDetails: details.trim() || undefined,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      await DbService.addReport(newReport);
      setSubmitted(true);
      if (onReportSubmitted) onReportSubmitted();
      setTimeout(() => {
        setSubmitted(false);
        setDetails('');
        onClose();
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to submit report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-700 to-amber-700 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
              <Flag className="w-5 h-5 text-rose-200" />
            </div>
            <div>
              <h3 className="text-base font-bold font-serif">Report Content</h3>
              <p className="text-xs text-rose-100">
                Help maintain academic accuracy and clinical integrity on RxScholar.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-rose-200 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-800 font-serif">Report Filed Successfully</h3>
            <p className="text-xs text-slate-600 max-w-sm mx-auto">
              Our academic editorial and moderation board will review this item promptly. Thank you for keeping RxScholar accurate!
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Target Item summary badge */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Target {targetType.toUpperCase()}
                </p>
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {targetTitle || targetId}
                </p>
                {targetAuthorName && (
                  <p className="text-[11px] text-slate-500">Author: {targetAuthorName}</p>
                )}
              </div>
            </div>

            {/* Reason selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Primary Reason for Report
              </label>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {REPORT_REASONS.map((r) => {
                  const isSel = reason === r.id;
                  return (
                    <label
                      key={r.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                        isSel
                          ? 'bg-rose-50/70 border-rose-300 text-slate-900 shadow-2xs'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        value={r.id}
                        checked={isSel}
                        onChange={() => setReason(r.id)}
                        className="mt-0.5 text-rose-600 focus:ring-rose-500"
                      />
                      <div>
                        <p className="text-xs font-semibold">{r.label}</p>
                        <p className="text-[11px] text-slate-500">{r.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Additional details */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Specific Details / Evidence (Optional)
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Explain the specific error, incorrect dosage, or guideline citation..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{loading ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DocumentQualityReviewResult, RxDocument } from '../../types/writingStudioTypes';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';

interface QualityReviewPanelProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onJumpToSection: (sectionId: string) => void;
}

export const QualityReviewPanel: React.FC<QualityReviewPanelProps> = ({
  document,
  onUpdateDocument,
  onJumpToSection,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const review: DocumentQualityReviewResult | undefined = document.qualityReview;

  const handleRunStructuralAudit = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await WritingStudioClientService.runQualityCheck(document);
      onUpdateDocument({ ...document, qualityReview: res, updatedAt: new Date().toISOString() });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Quality check failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunDeepAIAudit = async () => {
    setAiLoading(true);
    setErrorMsg(null);
    try {
      const res = await WritingStudioClientService.runAIAction({
        action: 'quality-review',
        documentId: document.id,
        documentType: document.docType,
        title: document.title,
        referencesCount: document.references?.length || 0,
        sections: document.sections.map((s) => ({ id: s.id, title: s.title, content: s.content })),
      });
      const r = res.result || {};
      const parsed: DocumentQualityReviewResult = {
        checkedAt: new Date().toISOString(),
        wordCount: document.sections.reduce((sum, s) => sum + (s.wordCount || 0), 0),
        sectionCount: document.sections.filter((s) => s.enabled !== false).length,
        overallReadiness: r.overallReadiness || 'Developing Draft',
        summary: String(r.summary || 'AI Quality Review completed.'),
        diagnostics: Array.isArray(r.diagnostics)
          ? r.diagnostics.map((d: any, i: number) => ({
              id: `ai_qd_${Date.now()}_${i}`,
              checkType: d.checkType || 'structural-completeness',
              severity: d.severity || 'medium',
              sectionTitle: d.sectionTitle || 'General',
              title: d.title || 'Manuscript Feedback',
              explanation: d.explanation || '',
              suggestedFix: d.suggestedFix,
            }))
          : [],
        integrityNotice:
          'Audited by server-side Gemini Quality Engine. RxScholar does not fabricate plagiarism percentages or AI-detector scores.',
      };
      onUpdateDocument({ ...document, qualityReview: parsed, updatedAt: new Date().toISOString() });
    } catch (err: any) {
      setErrorMsg(err?.message || 'AI quality check unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDismiss = (id: string) => {
    if (!review) return;
    onUpdateDocument({
      ...document,
      qualityReview: {
        ...review,
        diagnostics: review.diagnostics.map((d) => (d.id === id ? { ...d, dismissed: true } : d)),
      },
    });
  };

  const visibleDiagnostics = (review?.diagnostics || []).filter(
    (d) => !d.dismissed && (severityFilter === 'all' || d.severity === severityFilter)
  );

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <span>15-Check Manuscript Quality & Citation Audit</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Inspects structural completeness, weak transitions, unsupported claims, missing citations, table/figure callouts, and incomplete references.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleRunStructuralAudit}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Run Deterministic Check
          </button>
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleRunDeepAIAudit}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Run Gemini Deep Critique
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{errorMsg}</div>
      )}

      {!review ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 text-xs text-slate-500">
          Run a Deterministic Check or Gemini Deep Critique above to audit <strong>{document.title}</strong> across all 15 scientific quality checks.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-blue-700 uppercase">
                Readiness: {review.overallReadiness}
              </div>
              <p className="text-xs text-slate-700">{review.summary}</p>
              <p className="text-[11px] text-slate-500">{review.integrityNotice}</p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              {(['all', 'high', 'medium', 'low'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer capitalize ${
                    severityFilter === sev
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {visibleDiagnostics.length === 0 ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                No active issues in this filter category.
              </div>
            ) : (
              visibleDiagnostics.map((d) => (
                <div key={d.id} className="bg-white rounded-xl p-4 border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded font-bold uppercase ${
                            d.severity === 'high'
                              ? 'bg-rose-100 text-rose-800'
                              : d.severity === 'medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {d.severity}
                        </span>
                        <span className="font-semibold text-slate-600">{d.sectionTitle}</span>
                        <span className="text-slate-400">· {d.checkType}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900">{d.title}</div>
                      <p className="text-xs text-slate-600">{d.explanation}</p>
                      {d.suggestedFix && (
                        <p className="text-[11px] text-blue-800 bg-blue-50 px-2.5 py-1 rounded-lg inline-block mt-1">
                          Suggestion: {d.suggestedFix}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {d.sectionId && (
                        <button
                          type="button"
                          onClick={() => onJumpToSection(d.sectionId!)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Open Section
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDismiss(d.id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

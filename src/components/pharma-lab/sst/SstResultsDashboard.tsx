import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  Play,
  Send,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from 'recharts';
import { getSSTReplicateInjections, SST_RELEASE_NOTICE } from '../../../lib/hplcSstEngine';
import type {
  SSTAnalysisRecord,
  SSTParameterStatus,
  SSTReviewStatus,
} from '../../../types/hplcSst';

interface Props {
  analysis: SSTAnalysisRecord;
  mode: 'calculator' | 'parameters' | 'evaluation';
  canReview: boolean;
  onEvaluate: () => Promise<void>;
  onSubmitForReview: () => Promise<void>;
  onRecordReview: (decision: SSTReviewStatus, comments: string) => Promise<void>;
}

const STATUS_STYLE: Record<SSTParameterStatus, string> = {
  PASS: 'text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30',
  FAIL: 'text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30',
  'NOT EVALUATED': 'text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40',
  'INSUFFICIENT DATA': 'text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30',
  'MANUAL REVIEW': 'text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30',
};

export const SstResultsDashboard: React.FC<Props> = ({
  analysis,
  mode,
  canReview,
  onEvaluate,
  onSubmitForReview,
  onRecordReview,
}) => {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<SSTReviewStatus>('Reviewed - Accepted');
  const [reviewComments, setReviewComments] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const replicates = useMemo(
    () => getSSTReplicateInjections(analysis.injections),
    [analysis.injections]
  );

  const chartSeries = useMemo(
    () =>
      replicates.map((r) => ({
        name: `#${r.injectionNumber}`,
        area: r.peakArea ?? 0,
        rt: r.retentionTimeMin ?? 0,
        height: r.peakHeight ?? 0,
      })),
    [replicates]
  );

  // Reconstructed Gaussian peak preview strictly labeled as preview/simulation (NOT raw detector trace)
  const previewCurve = useMemo(() => {
    const valid = analysis.injections.filter(
      (i) => i.status === 'Valid' && i.retentionTimeMin !== null && i.retentionTimeMin > 0
    );
    if (valid.length === 0) return [];
    const distinct: typeof valid = [];
    for (const v of valid) {
      const label = (v.peakLabel || v.expectedAnalyte || '').toLowerCase();
      if (!distinct.some((d) => Math.abs(d.retentionTimeMin! - v.retentionTimeMin!) < 0.05 || (label && (d.peakLabel || d.expectedAnalyte || '').toLowerCase() === label))) {
        distinct.push(v);
      }
    }
    const maxT = Math.max(analysis.instrumentConfig.runTimeMin || 10, ...distinct.map((d) => d.retentionTimeMin! + 2));
    const pts: Array<{ time: number; signal: number }> = [];
    const steps = 120;
    for (let s = 0; s <= steps; s++) {
      const t = Number(((s / steps) * maxT).toFixed(2));
      let sig = 0;
      for (const p of distinct) {
        const sigma = (p.widthBaselineMin ? p.widthBaselineMin / 4 : p.widthHalfHeightMin ? p.widthHalfHeightMin / 2.355 : 0.09);
        const amp = p.peakHeight ?? (p.peakArea ? p.peakArea / 25 : 100);
        sig += amp * Math.exp(-0.5 * Math.pow((t - p.retentionTimeMin!) / Math.max(sigma, 0.02), 2));
      }
      pts.push({ time: t, signal: Number(sig.toFixed(2)) });
    }
    return pts;
  }, [analysis.injections, analysis.instrumentConfig.runTimeMin]);

  const handleAction = async (fn: () => Promise<void>, okMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback(okMsg);
    } catch (e: any) {
      setFeedback(`Error: ${e?.message || 'Action failed'}`);
    } finally {
      setBusy(false);
    }
  };

  const ev = analysis.evaluation;

  return (
    <div className="space-y-5">
      {/* Top Evaluation & Release Guardrail Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-slate-500 uppercase">
              {analysis.analysisCode} · {analysis.analysisType.toUpperCase()} DATA · {analysis.methodId} v{analysis.methodVersion}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
              {mode === 'evaluation' ? <CheckCircle2 className="w-4 h-4 text-teal-600" /> : <Calculator className="w-4 h-4 text-teal-600" />}
              {analysis.title}
              {analysis.isLocked && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <Lock className="w-3.5 h-3.5" /> Locked
                </span>
              )}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction(onEvaluate, 'Deterministic SST calculation and criteria evaluation completed.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {busy ? 'Running…' : 'Run Evaluation'}
            </button>
            {ev && !analysis.isLocked && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction(onSubmitForReview, 'Analysis submitted for human review and locked.')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-sky-600 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/30 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Submit for Review
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] uppercase text-slate-500 font-semibold">Technical SST Status</div>
            <div className="text-sm font-bold font-mono mt-1 text-slate-900 dark:text-white">
              {ev ? ev.overallTechnicalStatus : 'NOT EVALUATED'}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] uppercase text-slate-500 font-semibold">Human Reviewer Status</div>
            <div className="text-sm font-bold mt-1 text-slate-900 dark:text-white">{analysis.reviewStatus}</div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] uppercase text-slate-500 font-semibold">Valid Replicates</div>
            <div className="text-sm font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {replicates.length} {analysis.requiredReplicateCount ? `/ ${analysis.requiredReplicateCount} req.` : ''}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[10px] uppercase text-slate-500 font-semibold">Standard Conc.</div>
            <div className="text-sm font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {analysis.standardPrep.calculatedConcUgMl !== null
                ? `${analysis.standardPrep.calculatedConcUgMl.toFixed(2)} µg/mL`
                : 'Invalid / Missing'}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{SST_RELEASE_NOTICE}</span>
        </div>

        {feedback && (
          <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200">
            {feedback}
          </div>
        )}

        {ev && ev.warnings.length > 0 && (
          <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 space-y-1">
            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Validation Warnings ({ev.warnings.length})
            </div>
            <ul className="list-disc pl-5 text-[11px] text-amber-800 dark:text-amber-200 space-y-0.5">
              {ev.warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </div>
        )}
      </div>

      {/* Parameter Calculation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {analysis.calculations.map((calc) => {
          const isOpen = expandedKey === calc.parameterKey;
          return (
            <div
              key={calc.parameterKey}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{calc.parameterName}</div>
                    <div className="text-[10px] text-slate-500">{calc.convention}</div>
                  </div>
                  <span className="text-[10px] font-mono uppercase text-slate-400">{calc.dataSource}</span>
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold mt-2 text-slate-900 dark:text-white">
                  {calc.available ? `${calc.formattedValue} ${calc.unit}` : 'N/A'}
                </div>
                <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400 mt-1">
                  {calc.formula}
                </div>
                {!calc.available && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1.5">
                    {calc.unavailableReason}
                  </p>
                )}
              </div>

              {calc.available && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isOpen ? null : calc.parameterKey)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {isOpen ? 'Hide derivation' : 'Show step-by-step derivation'}
                  </button>
                  {isOpen && (
                    <div className="mt-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-[11px] font-mono space-y-1 text-slate-700 dark:text-slate-300">
                      <div className="text-slate-500">Substituted: {calc.substitutedExpression}</div>
                      {calc.steps.map((s, i) => <div key={i}>• {s}</div>)}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Criteria Comparison Table */}
      {ev && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Acceptance Criteria Evaluation Matrix
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="p-2.5">Parameter</th>
                  <th className="p-2.5">Result</th>
                  <th className="p-2.5">Required Criterion</th>
                  <th className="p-2.5">Source / Approval</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {ev.items.map((it, idx) => (
                  <tr key={`${it.parameterKey}-${idx}`}>
                    <td className="p-2.5 font-semibold text-slate-900 dark:text-white">{it.parameterName}</td>
                    <td className="p-2.5 font-mono tabular-nums">{it.formattedResult} {it.unit}</td>
                    <td className="p-2.5 font-mono">{it.requiredCriterionText}</td>
                    <td className="p-2.5 text-[11px] text-slate-500">{it.criterionSourceType} · {it.criterionApprovalStatus}</td>
                    <td className="p-2.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_STYLE[it.status]}`}>
                        {it.status === 'PASS' && <CheckCircle2 className="w-3 h-3" />}
                        {it.status === 'FAIL' && <XCircle className="w-3 h-3" />}
                        {it.status}
                      </span>
                    </td>
                    <td className="p-2.5 text-[11px] text-slate-600 dark:text-slate-400">{it.explanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recharts Visualizations */}
      {chartSeries.length >= 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-xs font-bold text-slate-900 dark:text-white mb-3">
              Peak Area Precision Across Replicates
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={70} />
                  <Tooltip />
                  <Bar dataKey="area" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-xs font-bold text-slate-900 dark:text-white mb-3">
              Retention Time Consistency (min)
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} width={55} />
                  <Tooltip />
                  <Line type="monotone" dataKey="rt" stroke="#0284c7" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Reconstructed Chromatogram Preview */}
      {previewCurve.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-teal-600" />
              Reconstructed Gaussian Chromatogram Preview
            </div>
            <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
              {analysis.analysisType === 'simulation'
                ? 'EDUCATIONAL SIMULATION PREVIEW'
                : 'RECONSTRUCTED FROM ENTERED tR / WIDTH / HEIGHT — NOT RAW DETECTOR TRACE'}
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={previewCurve}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} label={{ value: 'Time (min)', position: 'insideBottomRight', offset: -2, fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} width={55} />
                <Tooltip />
                <Area type="monotone" dataKey="signal" stroke="#0d9488" fill="#14b8a6" fillOpacity={0.2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Human Review Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-sky-600" />
          Human Reviewer Log (Separated from Technical Calculation)
        </div>
        {analysis.reviews.length === 0 ? (
          <p className="text-xs text-slate-500">No reviewer decisions recorded yet. Signatures are never auto-generated.</p>
        ) : (
          <div className="space-y-2">
            {analysis.reviews.map((r) => (
              <div key={r.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {r.decision} — <span className="font-mono text-[11px] text-slate-500">{r.reviewerEmail}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{r.comments || 'No comments.'}</div>
                <div className="text-[10px] font-mono text-slate-400 mt-1">{r.createdAt}</div>
              </div>
            ))}
          </div>
        )}

        {canReview && ev && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2 items-end">
            <div>
              <label className="block text-[10px] uppercase text-slate-500 mb-1">Decision</label>
              <select
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                value={reviewDecision}
                onChange={(e) => setReviewDecision(e.target.value as SSTReviewStatus)}
              >
                <option value="Reviewed - Accepted">Reviewed - Accepted</option>
                <option value="Reviewed - Returned">Reviewed - Returned (Unlock for edits)</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] uppercase text-slate-500 mb-1">Reviewer Comments</label>
              <input
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                value={reviewComments}
                onChange={(e) => setReviewComments(e.target.value)}
                placeholder="Document technical justification or return instructions…"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction(() => onRecordReview(reviewDecision, reviewComments), 'Reviewer decision logged to audit trail.')}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              Record Review
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

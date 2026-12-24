import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Split,
  Merge,
  RotateCcw,
  Trash2,
  History,
  AlertTriangle,
  Calculator,
} from 'lucide-react';
import { calculatePeakParameters } from '../../../lib/chromatogramEngine';
import { InteractiveChromatogramViewer } from './InteractiveChromatogramViewer';
import type { ChromatogramAnalysisRecord, DetectedPeak } from '../../../types/chromatogram';

interface PeakWorkspaceProps {
  mode: 'integration' | 'manual' | 'parameters';
  analysis: ChromatogramAnalysisRecord;
  selectedPeakId: string | null;
  onSelectPeak: (id: string) => void;
  onMutatePeak: (mutation: Record<string, unknown>) => Promise<void>;
  saving?: boolean;
}

export const ChromatogramPeakWorkspace: React.FC<PeakWorkspaceProps> = ({
  mode,
  analysis,
  selectedPeakId,
  onSelectPeak,
  onMutatePeak,
  saving = false,
}) => {
  const [reason, setReason] = useState('');
  const [startIdxInput, setStartIdxInput] = useState('');
  const [endIdxInput, setEndIdxInput] = useState('');
  const [splitIdxInput, setSplitIdxInput] = useState('');
  const [mergePartnerId, setMergePartnerId] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [compoundInput, setCompoundInput] = useState('');
  const [peakTypeInput, setPeakTypeInput] = useState<DetectedPeak['peakType']>('Analyte');
  const [commentInput, setCommentInput] = useState('');

  const selectedPeak = useMemo(
    () => analysis.peaks.find((p) => p.id === selectedPeakId) || analysis.peaks[0] || null,
    [analysis.peaks, selectedPeakId]
  );

  const paramCalcs = useMemo(
    () =>
      calculatePeakParameters(
        analysis.peaks,
        analysis.metadata.holdUpTimeMin,
        analysis.baselineNoiseHeight
      ),
    [analysis.peaks, analysis.metadata.holdUpTimeMin, analysis.baselineNoiseHeight]
  );

  const hydrateEditor = (pk: DetectedPeak) => {
    onSelectPeak(pk.id);
    setStartIdxInput(String(pk.startIdx));
    setEndIdxInput(String(pk.endIdx));
    setSplitIdxInput(String(Math.floor((pk.startIdx + pk.endIdx) / 2)));
    setLabelInput(pk.label);
    setCompoundInput(pk.compoundName);
    setPeakTypeInput(pk.peakType);
    setCommentInput(pk.comments);
  };

  const handleAdjustBounds = async () => {
    if (!selectedPeak) return;
    await onMutatePeak({
      type: 'ADJUST_BOUNDARY',
      peakId: selectedPeak.id,
      startIdx: Number(startIdxInput || selectedPeak.startIdx),
      endIdx: Number(endIdxInput || selectedPeak.endIdx),
      reason: reason.trim() || 'Manual boundary adjustment',
    });
    setReason('');
  };

  const handleSplit = async () => {
    if (!selectedPeak) return;
    const splitIdx = Number(splitIdxInput || Math.floor((selectedPeak.startIdx + selectedPeak.endIdx) / 2));
    await onMutatePeak({
      type: 'SPLIT',
      peakId: selectedPeak.id,
      splitIdx,
      reason: reason.trim() || 'Manual peak split',
    });
    setReason('');
  };

  const handleMerge = async () => {
    if (!selectedPeak || !mergePartnerId) return;
    await onMutatePeak({
      type: 'MERGE',
      peakIdA: selectedPeak.id,
      peakIdB: mergePartnerId,
      reason: reason.trim() || 'Manual peak merge',
    });
    setMergePartnerId('');
    setReason('');
  };

  const handleMetaSave = async (reviewStatus?: DetectedPeak['reviewStatus']) => {
    if (!selectedPeak) return;
    await onMutatePeak({
      type: 'UPDATE_META',
      peakId: selectedPeak.id,
      label: labelInput || selectedPeak.label,
      compoundName: compoundInput,
      peakType: peakTypeInput,
      comments: commentInput,
      reviewStatus: reviewStatus || selectedPeak.reviewStatus,
      reason: reason.trim() || (reviewStatus ? `Peak marked ${reviewStatus}` : 'Updated peak annotation'),
    });
    setReason('');
  };

  if (mode === 'parameters') {
    const grouped = analysis.peaks.map((pk) => ({
      peak: pk,
      items: paramCalcs.filter((c) => c.peakId === pk.id),
    }));
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-sky-600" />
            <span>
              Deterministic calculations keeping <strong>W (baseline)</strong>, <strong>W0.5 (half-height)</strong>, and <strong>W0.05/f (tailing)</strong> strictly separate.
            </span>
          </div>
          <span className="font-mono">
            t0 = {analysis.metadata.holdUpTimeMin ? `${analysis.metadata.holdUpTimeMin} min` : 'Not provided (k\' & α disabled)'}
          </span>
        </div>

        {grouped.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
            No peaks integrated yet. Run automated detection or add a manual peak.
          </div>
        ) : (
          grouped.map(({ peak, items }) => (
            <div key={peak.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-sm text-slate-900 dark:text-white">
                  {peak.label} {peak.compoundName ? `— ${peak.compoundName}` : ''} · tR {peak.retentionTimeMin.toFixed(3)} min
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  Source: {peak.source} · Area: {peak.peakArea.toFixed(2)} ({peak.areaPercent.toFixed(2)}%)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 px-3">Parameter</th>
                      <th className="py-2 px-3">Result</th>
                      <th className="py-2 px-3">Formula & Convention</th>
                      <th className="py-2 px-3">Substituted Expression</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((it, i) => (
                      <tr key={i} className="align-top">
                        <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">{it.parameterName}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-900 dark:text-white">
                          {it.formattedValue} {it.unit && <span className="text-slate-400 font-normal">{it.unit}</span>}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          <div>{it.formula}</div>
                          <div className="text-slate-400 font-sans">{it.convention}</div>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                          <div>{it.substitutedExpression}</div>
                          {it.warnings.map((w, wi) => (
                            <div key={wi} className="text-amber-600 dark:text-amber-400 font-sans mt-0.5">⚠ {w}</div>
                          ))}
                        </td>
                        <td className="py-2 px-3 font-mono text-[10px] font-semibold">
                          <span className={
                            it.status === 'CALCULATED'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : it.status === 'UNCERTAIN'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500'
                          }>
                            {it.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <InteractiveChromatogramViewer
        title={`${analysis.analysisCode} — ${mode === 'manual' ? 'Manual Peak Review & Boundaries' : 'Integrated Peaks'}`}
        processedPoints={analysis.processedPoints}
        baselinePoints={analysis.baselinePoints}
        peaks={analysis.peaks}
        selectedPeakId={selectedPeak?.id || null}
        onSelectPeak={(id) => {
          const pk = analysis.peaks.find((p) => p.id === id);
          if (pk) hydrateEditor(pk);
        }}
        responseUnit={analysis.metadata.responseUnit}
        isSimulation={analysis.isSimulation}
        height={320}
      />

      {/* Side-by-side Auto vs Active count */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <span>Auto Snapshot: <strong>{analysis.automatedPeaks.length}</strong> peaks</span>
          <span>Working Peaks: <strong>{analysis.peaks.length}</strong> peaks</span>
          <span>Manual Edits: <strong>{analysis.peakEdits.length}</strong></span>
        </div>
        {mode === 'manual' && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onMutatePeak({ type: 'RESET_TO_AUTO', reason: 'Restored automated peak snapshot' })}
            className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center gap-1 hover:bg-white dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset to Auto
          </button>
        )}
      </div>

      {/* Peak Integration Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <th className="py-2.5 px-3">Peak</th>
              <th className="py-2.5 px-3">tR (min)</th>
              <th className="py-2.5 px-3">Height</th>
              <th className="py-2.5 px-3">Area</th>
              <th className="py-2.5 px-3">% Area</th>
              <th className="py-2.5 px-3">W</th>
              <th className="py-2.5 px-3">W0.5</th>
              <th className="py-2.5 px-3">W0.05 / f</th>
              <th className="py-2.5 px-3">Source</th>
              <th className="py-2.5 px-3">Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
            {analysis.peaks.map((pk) => {
              const active = pk.id === selectedPeak?.id;
              return (
                <tr
                  key={pk.id}
                  onClick={() => hydrateEditor(pk)}
                  className={`cursor-pointer transition ${active ? 'bg-sky-50/80 dark:bg-sky-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}
                >
                  <td className="py-2 px-3 font-sans font-semibold text-slate-900 dark:text-white">
                    {pk.label}
                    {pk.isOverlapping && (
                      <span title="Overlapping peak" className="inline-flex ml-1 align-middle">
                        <AlertTriangle className="w-3 h-3 text-amber-500" />
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3">{pk.retentionTimeMin.toFixed(3)}</td>
                  <td className="py-2 px-3">{pk.peakHeight.toFixed(2)}</td>
                  <td className="py-2 px-3">{pk.peakArea.toFixed(2)}</td>
                  <td className="py-2 px-3">{pk.areaPercent.toFixed(2)}%</td>
                  <td className="py-2 px-3">{pk.widthBaselineMin !== null ? pk.widthBaselineMin.toFixed(3) : '—'}</td>
                  <td className="py-2 px-3">{pk.widthHalfHeightMin !== null ? pk.widthHalfHeightMin.toFixed(3) : '—'}</td>
                  <td className="py-2 px-3">
                    {pk.width5PctMin !== null ? pk.width5PctMin.toFixed(3) : '—'} / {pk.leadingEdge5PctMin !== null ? pk.leadingEdge5PctMin.toFixed(3) : '—'}
                  </td>
                  <td className="py-2 px-3 font-sans text-[11px]">{pk.source}</td>
                  <td className="py-2 px-3 font-sans text-[11px] font-semibold">
                    <span className={
                      pk.reviewStatus === 'Approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : pk.reviewStatus === 'Rejected'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }>
                      {pk.reviewStatus}
                    </span>
                  </td>
                </tr>
              );
            })}
            {analysis.peaks.length === 0 && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-slate-400 font-sans">
                  No peaks detected. Adjust peak detection settings or add a manual peak.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Manual Review & Edit Controls */}
      {mode === 'manual' && selectedPeak && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Edit Peak: {selectedPeak.label} (Indices {selectedPeak.startIdx}–{selectedPeak.endIdx})
            </h4>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Start Index</label>
                <input type="number" value={startIdxInput} onChange={(e) => setStartIdxInput(e.target.value)} placeholder={String(selectedPeak.startIdx)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">End Index</label>
                <input type="number" value={endIdxInput} onChange={(e) => setEndIdxInput(e.target.value)} placeholder={String(selectedPeak.endIdx)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Label</label>
                <input value={labelInput} onChange={(e) => setLabelInput(e.target.value)} placeholder={selectedPeak.label} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Peak Type</label>
                <select value={peakTypeInput} onChange={(e) => setPeakTypeInput(e.target.value as DetectedPeak['peakType'])} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs">
                  <option value="Analyte">Analyte</option>
                  <option value="Reference">Reference</option>
                  <option value="Impurity">Impurity</option>
                  <option value="Unknown">Unknown</option>
                  <option value="Solvent">Solvent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Compound Name / Note</label>
              <input value={compoundInput} onChange={(e) => setCompoundInput(e.target.value)} placeholder="Tentative name (never definitive from RT alone)" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs" />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Audit Reason (required for traceability)</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Adjusted trailing tail endpoint" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs" />
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={saving} onClick={handleAdjustBounds} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50">
                Apply Boundaries
              </button>
              <button type="button" disabled={saving} onClick={() => handleMetaSave()} className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700">
                Save Label/Type
              </button>
              <button type="button" disabled={saving} onClick={() => handleMetaSave('Approved')} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
              </button>
              <button type="button" disabled={saving} onClick={() => handleMetaSave('Rejected')} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> Reject
              </button>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
              <input type="number" value={splitIdxInput} onChange={(e) => setSplitIdxInput(e.target.value)} placeholder="Split idx" className="w-24 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 font-mono bg-white dark:bg-slate-900" />
              <button type="button" disabled={saving} onClick={handleSplit} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 flex items-center gap-1">
                <Split className="w-3 h-3" /> Split Peak
              </button>
              <select value={mergePartnerId} onChange={(e) => setMergePartnerId(e.target.value)} className="rounded border border-slate-300 dark:border-slate-700 px-2 py-1 bg-white dark:bg-slate-900">
                <option value="">Merge with...</option>
                {analysis.peaks.filter((p) => p.id !== selectedPeak.id).map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
              <button type="button" disabled={saving || !mergePartnerId} onClick={handleMerge} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 flex items-center gap-1 disabled:opacity-40">
                <Merge className="w-3 h-3" /> Merge
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onMutatePeak({ type: 'DELETE', peakId: selectedPeak.id, reason: reason || 'Deleted false peak' })}
                className="ml-auto px-2.5 py-1 rounded border border-red-300 dark:border-red-800 text-red-600 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>
          </div>

          {/* Immutable Manual Edit Audit Log */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <History className="w-4 h-4 text-slate-500" />
              Immutable Manual Edit History ({analysis.peakEdits.length})
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {analysis.peakEdits.length === 0 ? (
                <p className="text-xs text-slate-400">No manual peak edits logged yet.</p>
              ) : (
                analysis.peakEdits.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-0.5">
                    <div className="flex justify-between font-mono text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{log.action}</span>
                      <span>{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{log.reason}</div>
                    <div className="text-[11px] text-slate-400">By {log.actorEmail} · v{log.processingVersion}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

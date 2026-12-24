import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';
import { ChromatogramService } from '../../../services/chromatogramService';
import { HplcSstService } from '../../../services/hplcSstService';
import type {
  ChromatogramAnalysisRecord,
  ChromatogramSSTTransferRecord,
} from '../../../types/chromatogram';
import type { SSTAnalysisRecord } from '../../../types/hplcSst';

interface SSTTransferProps {
  allAnalyses: ChromatogramAnalysisRecord[];
  transfers: ChromatogramSSTTransferRecord[];
  onTransferred: () => Promise<void>;
  onOpenHplcSst?: () => void;
}

export const ChromatogramSSTTransfer: React.FC<SSTTransferProps> = ({
  allAnalyses,
  transfers,
  onTransferred,
  onOpenHplcSst,
}) => {
  const [selected, setSelected] = useState<Array<{ chromatogramId: string; peakId: string }>>([]);
  const [targetMode, setTargetMode] = useState<'create' | 'append'>('create');
  const [sstAnalyses, setSstAnalyses] = useState<SSTAnalysisRecord[]>([]);
  const [targetSstId, setTargetSstId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [productName, setProductName] = useState('');
  const [analyteName, setAnalyteName] = useState('');
  const [methodId, setMethodId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    HplcSstService.bootstrap()
      .then((res) => {
        setSstAnalyses((res.analyses || []).filter((a) => !a.isLocked));
      })
      .catch(() => {
        setSstAnalyses([]);
      });
  }, []);

  const togglePeak = (chromatogramId: string, peakId: string) => {
    setSelected((prev) => {
      const exists = prev.some((s) => s.chromatogramId === chromatogramId && s.peakId === peakId);
      if (exists) return prev.filter((s) => !(s.chromatogramId === chromatogramId && s.peakId === peakId));
      return [...prev, { chromatogramId, peakId }];
    });
  };

  const selectedUnreviewedCount = selected.reduce((acc, s) => {
    const chrom = allAnalyses.find((a) => a.id === s.chromatogramId);
    const pk = chrom?.peaks.find((p) => p.id === s.peakId);
    if (!pk?.isReviewed && chrom?.reviewStatus !== 'Reviewed - Accepted') return acc + 1;
    return acc;
  }, 0);

  const handleTransfer = async () => {
    if (selected.length === 0) {
      setError('Select at least one peak from a chromatogram to transfer.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await ChromatogramService.transferToSST({
        selections: selected,
        targetMode,
        targetSstAnalysisId: targetMode === 'append' ? targetSstId : undefined,
        newSstTitle: newTitle || undefined,
        productName: productName || undefined,
        analyteName: analyteName || undefined,
        methodId: methodId || undefined,
        notes: notes || undefined,
      });
      setSuccessMsg(
        `Transferred ${res.transfer.transferredInjectionCount} peak(s) to Phase 2 SST analysis ${res.transfer.targetSstAnalysisCode}. Evaluation must be run manually inside HPLC SST.`
      );
      setSelected([]);
      await onTransferred();
    } catch (err: any) {
      setError(err?.message || 'Transfer failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-sky-600" />
              Send Peak Data to Phase 2 HPLC SST Analysis
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Directly connects to <code>HplcSSTRepository</code>. Transfers exact tR, Height, Area, W, W0.5, W0.05/f, t0, and S/N with full provenance — never auto-passes SST.
            </p>
          </div>
          {onOpenHplcSst && (
            <button
              type="button"
              onClick={onOpenHplcSst}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 flex items-center gap-1"
            >
              Open HPLC SST Module <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {successMsg}
          </div>
        )}
        {selectedUnreviewedCount > 0 && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {selectedUnreviewedCount} selected peak(s) have not been manually reviewed. They will be flagged UNREVIEWED in the SST audit trail.
          </div>
        )}

        {/* Peak Selection List */}
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {allAnalyses.map((chrom) => (
            <div key={chrom.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {chrom.analysisCode} — {chrom.title} ({chrom.metadata.dataRole})
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  t0: {chrom.metadata.holdUpTimeMin ?? 'missing'} · Review: {chrom.reviewStatus}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {chrom.peaks.map((pk) => {
                  const checked = selected.some((s) => s.chromatogramId === chrom.id && s.peakId === pk.id);
                  return (
                    <button
                      key={pk.id}
                      type="button"
                      onClick={() => togglePeak(chrom.id, pk.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border transition ${
                        checked
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {pk.label}: tR {pk.retentionTimeMin.toFixed(2)} | A {pk.peakArea.toFixed(1)}
                      {!pk.isReviewed ? ' *' : ''}
                    </button>
                  );
                })}
                {chrom.peaks.length === 0 && (
                  <span className="text-[11px] text-slate-400">No integrated peaks.</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Target SST Configuration */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex gap-2 md:col-span-2">
            <button
              type="button"
              onClick={() => setTargetMode('create')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                targetMode === 'create' ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Create New SST Analysis
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('append')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                targetMode === 'append' ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Append to Existing Unlocked SST
            </button>
          </div>

          {targetMode === 'create' ? (
            <>
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="New SST analysis title" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
              <input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="Product name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
              <input value={analyteName} onChange={(e) => setAnalyteName(e.target.value)} placeholder="Analyte name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
              <input value={methodId} onChange={(e) => setMethodId(e.target.value)} placeholder="Method ID" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
            </>
          ) : (
            <select value={targetSstId} onChange={(e) => setTargetSstId(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
              <option value="">Select unlocked SST analysis...</option>
              {sstAnalyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.analysisCode} — {a.title} ({a.injections.length} injections)
                </option>
              ))}
            </select>
          )}
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Transfer notes / observations" className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={submitting || selected.length === 0 || (targetMode === 'append' && !targetSstId)}
            onClick={handleTransfer}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
          >
            {submitting ? 'Transferring...' : `Send ${selected.length} Peak(s) to SST Analysis`}
          </button>
        </div>
      </div>

      {/* Transfer Audit History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
          SST Transfer History ({transfers.length})
        </h4>
        {transfers.length === 0 ? (
          <p className="text-xs text-slate-400">No chromatogram peak transfers recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {transfers.map((tr) => (
              <div key={tr.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    → {tr.targetSstAnalysisCode} ({tr.transferredInjectionCount} injection(s))
                  </div>
                  <div className="text-slate-500">By {tr.transferredBy} · {new Date(tr.createdAt).toLocaleString()}</div>
                  {tr.includedUnreviewed && <div className="text-amber-600 text-[11px]">Included unreviewed peak(s)</div>}
                </div>
                {tr.missingFieldWarnings.length > 0 && (
                  <span className="text-[11px] font-mono text-amber-600">
                    {tr.missingFieldWarnings.length} missing-field warning(s)
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

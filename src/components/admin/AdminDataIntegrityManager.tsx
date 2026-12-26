import React, { useEffect, useState } from 'react';
import { GitMerge, Loader2, RefreshCw, RotateCcw, ShieldCheck, Split } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type { DataIntegrityOverview, DuplicatePolicySettings } from '../../types/discoveryAi';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminDataIntegrityManager: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<DataIntegrityOverview | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.adminGetDataIntegrity();
      setOverview(res.overview);
    } catch (e: any) {
      setError(e?.message || 'Failed to load data integrity overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const togglePolicy = async (key: keyof DuplicatePolicySettings) => {
    if (!overview || key === 'updatedAt') return;
    try {
      const res = await DiscoveryAiClient.adminUpdateDuplicatePolicies({
        [key]: !overview.policies[key],
      });
      setOverview({ ...overview, policies: res.policies });
    } catch (e: any) {
      setError(e?.message || 'Policy update failed.');
    }
  };

  const resolve = async (id: string, decision: 'merge' | 'keep_separate') => {
    setBusyId(id);
    try {
      await DiscoveryAiClient.adminResolveDuplicateReview(id, decision);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Could not resolve duplicate item.');
    } finally {
      setBusyId(null);
    }
  };

  const restore = async (mergeId: string) => {
    setBusyId(mergeId);
    try {
      await DiscoveryAiClient.adminRestoreMerge(mergeId);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Could not restore merged record.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading Data Integrity & Duplicate Manager…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-teal-600" />
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Data Integrity & Duplicate Manager</h2>
            <p className="text-xs text-slate-500">
              Global SHA-256 file registry, paper DOI/PMID/PMCID deduplication, stereo-safe compound separation, and reversible merges.
            </p>
          </div>
        </div>
        <button onClick={load} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>}

      {overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ['Registered Files', overview.stats.totalFiles],
              ['Uploads Prevented', overview.stats.duplicateUploadsPrevented],
              ['Papers Deduplicated', overview.stats.duplicatePapersPrevented],
              ['Storage Saved', formatBytes(overview.stats.storageBytesSaved)],
              ['Compounds Matched', overview.stats.duplicateCompoundsDetected],
              ['Proteins Matched', overview.stats.duplicateProteinsDetected],
              ['AI Retries Deduped', overview.stats.duplicateAiOutputsPrevented],
              ['Pending Reviews', overview.stats.pendingReviews],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">{k}</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{v}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Deduplication Policies</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {(
                [
                  ['enableFileDedup', 'SHA-256 File Upload Deduplication'],
                  ['enablePaperDedup', 'Paper DOI/PMID/Title Deduplication'],
                  ['enableCompoundDedup', 'Compound Registry Deduplication'],
                  ['enableProteinDedup', 'Protein Registry Deduplication'],
                  ['enableAiOutputDedup', 'AI Output Idempotency Keys'],
                  ['strictStereoSeparation', 'Preserve Stereoisomers & Salts'],
                  ['strictIsoformSeparation', 'Preserve Isoforms & PDB Chains'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => togglePolicy(key)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left font-semibold transition ${
                    overview.policies[key]
                      ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <span>{label}</span>
                  <span className="text-[10px] uppercase">{overview.policies[key] ? 'ON' : 'OFF'}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pending Duplicate Review Queue ({overview.reviewQueue.filter((r) => r.status === 'pending').length})
            </h3>
            {overview.reviewQueue.length === 0 ? (
              <p className="text-xs text-slate-500">No ambiguous duplicate pairs queued for manual review.</p>
            ) : (
              <div className="space-y-2">
                {overview.reviewQueue.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-900 dark:text-white">
                        [{item.dataType}] {item.recordATitle} ↔ {item.recordBTitle}
                      </p>
                      <p className="text-[11px] text-slate-500">{item.matchReason} · Confidence: {Math.round(item.confidence * 100)}%</p>
                    </div>
                    {item.status === 'pending' ? (
                      <div className="flex gap-1.5">
                        <button disabled={busyId === item.id} onClick={() => resolve(item.id, 'keep_separate')} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1">
                          <Split className="h-3.5 w-3.5" /> Keep Separate
                        </button>
                        <button disabled={busyId === item.id} onClick={() => resolve(item.id, 'merge')} className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold inline-flex items-center gap-1">
                          <GitMerge className="h-3.5 w-3.5" /> Merge
                        </button>
                      </div>
                    ) : (
                      <span className="uppercase text-[10px] font-bold text-slate-500">{item.status}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {overview.mergeHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Merge History (Reversible)</h3>
              {overview.mergeHistory.map((m) => (
                <div key={m.mergeId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>Merged <strong className="font-mono">{m.mergedId}</strong> into <strong className="font-mono">{m.primaryId}</strong> ({m.dataType})</span>
                  {m.status === 'merged' ? (
                    <button disabled={busyId === m.mergeId} onClick={() => restore(m.mergeId)} className="px-2.5 py-1 rounded-lg border border-teal-500 text-teal-700 dark:text-teal-300 font-semibold inline-flex items-center gap-1">
                      <RotateCcw className="h-3 w-3" /> Restore
                    </button>
                  ) : (
                    <span className="text-emerald-700 font-semibold">Restored</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Integrity Events</h3>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {overview.recentLogs.length === 0 ? (
                <p className="text-slate-500 py-3">No events logged yet.</p>
              ) : (
                overview.recentLogs.map((l) => (
                  <div key={l.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 mr-2">{l.dataType}</span>
                      <span className="text-slate-700 dark:text-slate-300">{l.detail}</span>
                    </div>
                    <span className="text-[10px] text-slate-500">{l.outcome.replace(/_/g, ' ')} · {new Date(l.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

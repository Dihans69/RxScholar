import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, RotateCcw, Ban, Loader2, Activity } from 'lucide-react';
import { pubmedPhase2Client } from '../../../services/pubmedPhase2Client';
import type { PubMedImportResult, ResearchJobDoc } from '../../../types/firebasePhase1';

interface ResearchJobMonitorProps {
  refreshSignal: number;
  onJobActionCompleted: (summary?: PubMedImportResult) => void;
  onStatusBanner: (msg: string, isError?: boolean) => void;
}

export const ResearchJobMonitor: React.FC<ResearchJobMonitorProps> = ({
  refreshSignal,
  onJobActionCompleted,
  onStatusBanner,
}) => {
  const [jobs, setJobs] = useState<ResearchJobDoc[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [actingJobId, setActingJobId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const items = await pubmedPhase2Client.listJobs({
        status: statusFilter,
        limitCount: 50,
      });
      setJobs(items);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Failed to load research jobs.', true);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onStatusBanner]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs, refreshSignal]);

  const handleRetry = async (jobId: string) => {
    setActingJobId(jobId);
    try {
      const summary = await pubmedPhase2Client.retryJob(jobId);
      onJobActionCompleted(summary);
      await loadJobs();
    } catch (err: any) {
      onStatusBanner(err?.message || 'Job retry failed.', true);
    } finally {
      setActingJobId(null);
    }
  };

  const handleCancel = async (jobId: string) => {
    setActingJobId(jobId);
    try {
      await pubmedPhase2Client.cancelJob(jobId);
      onStatusBanner(`Job ${jobId} cancelled.`);
      await loadJobs();
    } catch (err: any) {
      onStatusBanner(err?.message || 'Job cancel failed.', true);
    } finally {
      setActingJobId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Activity className="w-4 h-4 text-sky-400" />
          <span>PubMed Ingestion &amp; Scheduler Job Monitor</span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Job status filter"
            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="running">Running</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="queued">Queued</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <button
            type="button"
            onClick={loadJobs}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading && jobs.length === 0 ? (
        <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          <span>Loading research jobs...</span>
        </div>
      ) : jobs.length === 0 ? (
        <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
          No research ingestion jobs recorded yet. Run a PubMed search import or topic discovery to populate telemetry.
        </div>
      ) : (
        <div className="space-y-2">
          {jobs.map((job) => {
            const jid = job.jobId || job.id || '';
            const discovered = job.papersDiscovered ?? job.totalItems ?? 0;
            const imported = job.papersImported ?? job.processedItems ?? 0;
            const skipped = job.papersSkippedDuplicates ?? 0;
            const failed = job.failedRecords ?? job.failedItems ?? 0;
            const isBusy = actingJobId === jid;

            return (
              <div
                key={jid}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold uppercase ${
                        job.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : job.status === 'running'
                          ? 'bg-sky-500/15 text-sky-300'
                          : job.status === 'failed'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {job.status}
                    </span>
                    <span className="text-slate-300">{jid}</span>
                    <span className="text-slate-500">· topic:{job.topicId || 'general'}</span>
                    <span className="text-slate-500">· by {job.createdBy}</span>
                  </div>

                  <div className="text-xs text-slate-300 font-mono tabular-nums flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>Discovered: {discovered}</span>
                    <span className="text-emerald-400">Imported: {imported}</span>
                    <span className="text-amber-300">Duplicates skipped: {skipped}</span>
                    <span className={failed > 0 ? 'text-rose-400' : 'text-slate-400'}>Failed: {failed}</span>
                    {job.startedAt && (
                      <span className="text-slate-500">
                        Started: {String(job.startedAt).slice(0, 19).replace('T', ' ')}
                      </span>
                    )}
                  </div>

                  {job.errorMessage && (
                    <div className="text-xs text-rose-300 bg-rose-950/30 border border-rose-500/30 rounded px-2.5 py-1.5 mt-1">
                      {job.errorMessage}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(job.status === 'failed' || job.status === 'cancelled' || job.status === 'completed') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRetry(jid)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-sky-500/60 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                      <span>Retry</span>
                    </button>
                  )}
                  {(job.status === 'running' || job.status === 'queued') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCancel(jid)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

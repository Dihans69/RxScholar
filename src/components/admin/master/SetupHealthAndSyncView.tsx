import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2,
  RefreshCw,
  Play,
  ArrowRight,
  Radio,
  Monitor,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Rocket,
  ExternalLink,
} from 'lucide-react';
import { masterAdminClient } from '../../../services/masterAdminClient';
import type { PropagationTelemetry, SetupScanReport } from '../../../types/setupWizard';
import { DEPLOYMENT_STATUS_META, SetupStatusBadge } from './setupStatusUi';

interface SetupHealthAndSyncViewProps {
  mode: 'health' | 'sync';
  onOpenWizard: () => void;
  onJumpToMasterSection: (section: string) => void;
  onJumpToAdminTab?: (tabId: string) => void;
}

export const SetupHealthAndSyncView: React.FC<SetupHealthAndSyncViewProps> = ({
  mode,
  onOpenWizard,
  onJumpToMasterSection,
  onJumpToAdminTab,
}) => {
  const [report, setReport] = useState<SetupScanReport | null>(null);
  const [telemetry, setTelemetry] = useState<PropagationTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [scan, prop] = await Promise.all([
        masterAdminClient.runSetupScan(),
        masterAdminClient.getPropagationTelemetry(),
      ]);
      setReport(scan);
      setTelemetry(prop);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to refresh health status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTest = async (testKey: string) => {
    setTestingKey(testKey);
    setNotice('');
    try {
      const res = await masterAdminClient.runDiagnosticTest(testKey);
      setNotice(`${testKey}: ${res.status.toUpperCase()} — ${res.message} (${res.latencyMs}ms)`);
      await loadAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Diagnostic failed.');
    } finally {
      setTestingKey(null);
    }
  };

  const handleRunAll = async () => {
    setRunningAll(true);
    setNotice('');
    try {
      const { results, report: updated } = await masterAdminClient.runAllDiagnostics();
      setReport(updated);
      const prop = await masterAdminClient.getPropagationTelemetry();
      setTelemetry(prop);
      const passed = results.filter((r) => r.status === 'pass').length;
      setNotice(`Diagnostics complete: ${passed}/${results.length} passed.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Full diagnostic failed.');
    } finally {
      setRunningAll(false);
    }
  };

  if (loading && !report && !telemetry) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
        <span className="text-xs font-medium">Refreshing Setup Health &amp; Sync Telemetry...</span>
      </div>
    );
  }

  if (mode === 'sync' && telemetry) {
    const statusMeta = DEPLOYMENT_STATUS_META[telemetry.deploymentStatus] || DEPLOYMENT_STATUS_META.published;
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-900 border border-slate-700/80 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400" />
              <span className="text-sm font-extrabold text-white">
                Propagation &amp; Client Synchronization Status
              </span>
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.cls}`}>
                {statusMeta.label}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Latest published v{telemetry.latestPublishedVersion} · Published{' '}
              {new Date(telemetry.publishedAt).toLocaleString()} · Min supported app v
              {telemetry.minimumSupportedAppVersion}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Telemetry
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 font-semibold">Live Version</div>
            <div className="text-lg font-extrabold text-white">v{telemetry.activeVersionNumber}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 font-semibold">Web Clients</div>
            <div className="text-lg font-extrabold text-sky-300">{telemetry.connectedWebClients}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 font-semibold">Android Clients</div>
            <div className="text-lg font-extrabold text-indigo-300">{telemetry.connectedAndroidClients}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 font-semibold">Verified Synced</div>
            <div className="text-lg font-extrabold text-emerald-300">{telemetry.verifiedClients}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 font-semibold">Outdated</div>
            <div className="text-lg font-extrabold text-amber-300">{telemetry.outdatedClients}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 font-semibold">Failed Sync</div>
            <div className="text-lg font-extrabold text-rose-300">{telemetry.failedClients}</div>
          </div>
        </div>

        {/* Connected Client Heartbeats */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Connected Client Heartbeats (Live Non-PII Reports)</h3>
            <span className="text-[10px] text-slate-500">
              Last fetch: {telemetry.lastClientFetchAt ? new Date(telemetry.lastClientFetchAt).toLocaleTimeString() : 'Waiting for client'}
            </span>
          </div>
          {telemetry.recentClients.length === 0 ? (
            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
              No client sync heartbeats recorded yet. Reload the app or publish a configuration change — connected browser tabs report their applied version automatically via <code>/api/platform/sync-ack</code>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Client</th>
                    <th className="py-2 pr-3">Platform</th>
                    <th className="py-2 pr-3">Applied</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Last Fetch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {telemetry.recentClients.map((c) => (
                    <tr key={c.clientId}>
                      <td className="py-2 pr-3 font-mono text-slate-300">{c.clientId.slice(0, 18)}</td>
                      <td className="py-2 pr-3">
                        <span className="inline-flex items-center gap-1 text-slate-200">
                          {c.platform === 'android' ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                          {c.platform} ({c.appVersion})
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-bold text-white">v{c.appliedVersion}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            c.status === 'verified'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : c.status === 'outdated'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-slate-400">
                        {new Date(c.lastFetchAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Version Deployment Status History */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-white">Recent Version Propagation History</h3>
          <div className="space-y-2">
            {telemetry.versionStatuses.map((v) => {
              const sm = DEPLOYMENT_STATUS_META[v.deploymentStatus] || DEPLOYMENT_STATUS_META.applied;
              return (
                <div
                  key={v.versionId}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-white mr-2">v{v.versionNumber}</span>
                    <span className="text-slate-300">{v.summary}</span>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {new Date(v.publishedAt).toLocaleString()} · by {v.publishedBy} · sections:{' '}
                      {v.changedSections.join(', ')}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${sm.cls}`}>
                    {sm.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (!report) return null;

  const missingTasks = report.stages
    .flatMap((s) => s.checks)
    .filter(
      (c) =>
        c.status === 'needs_credential' ||
        c.status === 'needs_attention' ||
        c.status === 'external_action_required' ||
        c.status === 'deployment_required' ||
        c.status === 'build_required'
    );

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900 border border-slate-700/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-white">
              PROJECT SETUP HEALTH — {report.overallCompletionPct}%
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300">
              {report.architecture.environment.toUpperCase()}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Last scanned {new Date(report.scannedAt).toLocaleTimeString()} · Click any health tile to configure or retest.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={runningAll}
            onClick={handleRunAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {runningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Retest All
          </button>
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5" />
            Open Setup Wizard
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/35 text-xs text-sky-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Clickable Health Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {report.healthTiles.map((tile) => (
          <div
            key={tile.key}
            className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2 flex flex-col justify-between"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{tile.label}</span>
              </div>
              <SetupStatusBadge status={tile.status} compact />
              <div className="text-[10px] text-slate-400">{tile.detail}</div>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tile.testKey && (
                <button
                  type="button"
                  disabled={testingKey === tile.testKey}
                  onClick={() => handleTest(tile.testKey!)}
                  className="px-2 py-1 rounded bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-200 text-[10px] font-semibold cursor-pointer"
                >
                  {testingKey === tile.testKey ? 'Testing...' : 'Test'}
                </button>
              )}
              {tile.masterSectionTarget && (
                <button
                  type="button"
                  onClick={() => onJumpToMasterSection(tile.masterSectionTarget!)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-semibold cursor-pointer inline-flex items-center gap-0.5"
                >
                  Open <ArrowRight className="w-2.5 h-2.5" />
                </button>
              )}
              {tile.adminTabTarget && onJumpToAdminTab && (
                <button
                  type="button"
                  onClick={() => onJumpToAdminTab(tile.adminTabTarget!)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-semibold cursor-pointer inline-flex items-center gap-0.5"
                >
                  Configure <ArrowRight className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Pending Actions & Generated Setup Guides */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            Pending Setup Tasks &amp; Auto-Generated Guides ({missingTasks.length})
          </h3>
        </div>
        {missingTasks.length === 0 ? (
          <div className="p-4 rounded-lg bg-emerald-950/35 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            All detected project checks are configured or verified!
          </div>
        ) : (
          <div className="space-y-2.5">
            {missingTasks.map((task) => (
              <div key={task.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="font-bold text-white">{task.title}</span>
                    <SetupStatusBadge status={task.status} compact />
                    <span className="text-[10px] text-slate-500">Stage {task.stageNumber}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {task.guide.docsUrl && (
                      <a
                        href={task.guide.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-sky-300 text-[10px]"
                      >
                        Docs <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                    {task.masterSectionTarget && (
                      <button
                        type="button"
                        onClick={() => onJumpToMasterSection(task.masterSectionTarget!)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[10px] font-semibold cursor-pointer"
                      >
                        Go to Setting
                      </button>
                    )}
                    {task.adminTabTarget && onJumpToAdminTab && (
                      <button
                        type="button"
                        onClick={() => onJumpToAdminTab(task.adminTabTarget!)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[10px] font-semibold cursor-pointer"
                      >
                        Open Admin Tab
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">{task.summary}</p>
                <div className="text-[11px] text-slate-300 bg-slate-900/70 p-2.5 rounded-lg border border-slate-800/80 space-y-1">
                  <div><strong>Where to get:</strong> {task.guide.whereToObtain}</div>
                  <div><strong>Where to enter:</strong> {task.guide.whereToEnter}</div>
                  <div><strong>Next step:</strong> {task.guide.howToConfigure[0]}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

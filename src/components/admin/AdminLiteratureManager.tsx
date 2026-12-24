import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Settings,
  GitMerge,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import type {
  LiteratureDuplicateCandidate,
  LiteratureProviderConfig,
  LiteratureSettings,
} from '../../types/literatureCenter';
import type { CitationStyleKey } from '../../types/writingStudioTypes';
import {
  LiteratureAdminOverviewResponse,
  LiteratureCenterService,
} from '../../services/literatureCenterService';

const CITATION_STYLE_OPTIONS: CitationStyleKey[] = [
  'Vancouver',
  'APA7',
  'Harvard',
  'MLA',
  'Chicago',
  'IEEE',
  'AMA',
  'Nature',
  'ACS',
  'NLM',
];

export const AdminLiteratureManager: React.FC = () => {
  const [data, setData] = useState<LiteratureAdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [draftSettings, setDraftSettings] = useState<Partial<LiteratureSettings>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await LiteratureCenterService.getAdminOverview();
      setData(res);
      setDraftSettings(res.settings);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Literature Center admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleToggleProvider = async (p: LiteratureProviderConfig) => {
    try {
      const res = await LiteratureCenterService.updateProvider(p.key, { enabled: !p.enabled });
      setData((prev) =>
        prev
          ? {
              ...prev,
              providers: prev.providers.map((x) => (x.key === p.key ? res.provider : x)),
            }
          : prev
      );
      flash(`${p.name} ${res.provider.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update provider.');
    }
  };

  const handleUpdateProviderNumber = async (
    p: LiteratureProviderConfig,
    field: 'priority' | 'rateLimitPerMinute',
    val: number
  ) => {
    if (!Number.isFinite(val) || val < 1) return;
    try {
      const res = await LiteratureCenterService.updateProvider(p.key, { [field]: val });
      setData((prev) =>
        prev
          ? {
              ...prev,
              providers: prev.providers.map((x) => (x.key === p.key ? res.provider : x)),
            }
          : prev
      );
      flash(`Updated ${p.name} ${field}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update provider setting.');
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setError(null);
    try {
      const res = await LiteratureCenterService.updateSettings({
        maxFileSizeMb: Number(draftSettings.maxFileSizeMb) || 20,
        maxComparisonPapers: Number(draftSettings.maxComparisonPapers) || 5,
        defaultCitationStyle: draftSettings.defaultCitationStyle,
        aiEnabled: Boolean(draftSettings.aiEnabled),
        recommendationsEnabled: Boolean(draftSettings.recommendationsEnabled),
        defaultLanguage: draftSettings.defaultLanguage || 'en',
      });
      setData((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      setDraftSettings(res.settings);
      flash('Literature Center settings saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResolveDuplicate = async (d: LiteratureDuplicateCandidate, status: 'merged' | 'kept-separate') => {
    try {
      await LiteratureCenterService.resolveDuplicate(d.id, status);
      setData((prev) =>
        prev
          ? {
              ...prev,
              duplicateReviews: prev.duplicateReviews.map((item) =>
                item.id === d.id ? { ...item, status } : item
              ),
            }
          : prev
      );
      flash(`Duplicate candidate marked as ${status}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to resolve duplicate.');
    }
  };

  return (
    <div className="space-y-5 text-slate-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-400" />
            <span>Literature &amp; Research Paper Center — Admin Control</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage federated search providers, rate limits, global settings, duplicate review queue, and audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {loading && !data ? (
        <div className="p-10 text-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
          Loading Literature Center telemetry...
        </div>
      ) : null}

      {data && (
        <>
          {/* Usage Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              ['Saved Entries', data.stats.totalLibraryEntries],
              ['Collections', data.stats.totalCollections],
              ['Annotations', data.stats.totalAnnotations],
              ['Reviews', data.stats.totalReviews],
              ['Alerts', data.stats.totalAlerts],
              ['Searches', data.stats.totalSearches],
              ['AI Analyses', data.stats.totalAnalyses],
            ].map(([label, val]) => (
              <div key={label as string} className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">{label}</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          {/* Providers */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">External Literature Providers</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-left text-slate-400">
                    <th className="py-2 pr-3">Provider</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-2">Priority</th>
                    <th className="py-2 px-2">Rate / min</th>
                    <th className="py-2 px-2">Last Result</th>
                    <th className="py-2 pl-2 text-right">Enabled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {data.providers.map((p) => (
                    <tr key={p.key}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-white">{p.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono truncate max-w-[260px]">{p.endpointUrl}</div>
                      </td>
                      <td className="py-2.5 px-2 font-mono">
                        <span
                          className={
                            p.lastStatus === 'ok'
                              ? 'text-emerald-400'
                              : p.lastStatus === 'rate-limited'
                              ? 'text-amber-400'
                              : p.lastStatus === 'error'
                              ? 'text-rose-400'
                              : 'text-slate-500'
                          }
                          title={p.lastError || ''}
                        >
                          {p.lastStatus || 'never'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={1}
                          max={20}
                          defaultValue={p.priority}
                          onBlur={(e) => handleUpdateProviderNumber(p, 'priority', Number(e.target.value))}
                          className="w-16 px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-white"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={1}
                          max={600}
                          defaultValue={p.rateLimitPerMinute}
                          onBlur={(e) => handleUpdateProviderNumber(p, 'rateLimitPerMinute', Number(e.target.value))}
                          className="w-20 px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-white"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-slate-400 font-mono">
                        {p.lastResultCount ?? 0} rec
                        {p.lastError ? <div className="text-[10px] text-rose-400 max-w-[180px] truncate">{p.lastError}</div> : null}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleProvider(p)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            p.enabled
                              ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-700/60'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {p.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Settings */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-indigo-400" />
              Global Literature Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1 block">
                <span className="text-slate-400">Max PDF Upload Size (MB)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draftSettings.maxFileSizeMb ?? 20}
                  onChange={(e) => setDraftSettings({ ...draftSettings, maxFileSizeMb: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-slate-400">Max Comparison Papers</span>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={draftSettings.maxComparisonPapers ?? 5}
                  onChange={(e) => setDraftSettings({ ...draftSettings, maxComparisonPapers: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-slate-400">Default Citation Style</span>
                <select
                  value={draftSettings.defaultCitationStyle || 'Vancouver'}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, defaultCitationStyle: e.target.value as CitationStyleKey })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                >
                  {CITATION_STYLE_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draftSettings.aiEnabled)}
                  onChange={(e) => setDraftSettings({ ...draftSettings, aiEnabled: e.target.checked })}
                />
                <span>AI Paper Analyzer &amp; Synthesis Enabled</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draftSettings.recommendationsEnabled)}
                  onChange={(e) => setDraftSettings({ ...draftSettings, recommendationsEnabled: e.target.checked })}
                />
                <span>Personalized Recommendations Enabled</span>
              </label>
              <span className="text-slate-500 font-mono">
                OCR Engine: {data.settings.ocrConfigured ? 'configured' : 'not configured (read-only)'}
              </span>
              <span className="text-slate-500 font-mono">
                Scheduler: {data.settings.schedulerEnabledOnServer ? 'active' : 'manual only'}
              </span>
            </div>
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </section>

          {/* Duplicate Review Queue */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-amber-400" />
              Duplicate Review Queue ({data.duplicateReviews.length})
            </h3>
            {data.duplicateReviews.length === 0 ? (
              <p className="text-slate-500">No duplicate candidates logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-800">
                {data.duplicateReviews.slice(0, 25).map((d) => (
                  <div key={d.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-white truncate">{d.secondaryTitle}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {d.secondarySource} · {d.reason} · {d.confidence} · status: {d.status}
                      </div>
                    </div>
                    {d.status === 'pending-review' && (
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResolveDuplicate(d, 'merged')}
                          className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold cursor-pointer"
                        >
                          Merge
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveDuplicate(d, 'kept-separate')}
                          className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white font-semibold cursor-pointer"
                        >
                          Keep Separate
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Audit Logs */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Recent Audit Logs ({data.auditLogs.length})
            </h3>
            {data.auditLogs.length === 0 ? (
              <p className="text-slate-500">No Literature Center audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-800 max-h-64 overflow-y-auto">
                {data.auditLogs.slice(0, 40).map((log) => (
                  <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-indigo-400">{log.action}</span>{' '}
                      <span className="text-slate-300">{log.summary}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {log.actorEmail} · {new Date(log.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

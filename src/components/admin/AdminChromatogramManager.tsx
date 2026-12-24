import React, { useEffect, useState } from 'react';
import { Activity, Save, RefreshCw, ShieldCheck, History } from 'lucide-react';
import { ChromatogramService } from '../../services/chromatogramService';
import { DEFAULT_CHROMATOGRAM_SETTINGS } from '../../data/chromatogramSeedData';
import type {
  BaselineMethod,
  ChromatogramAuditLogEntry,
  ChromatogramDashboardStats,
  ChromatogramSettings,
  ChromatogramTimeUnit,
  DetectionSensitivity,
} from '../../types/chromatogram';

export const AdminChromatogramManager: React.FC = () => {
  const [settings, setSettings] = useState<ChromatogramSettings>(DEFAULT_CHROMATOGRAM_SETTINGS);
  const [stats, setStats] = useState<ChromatogramDashboardStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<ChromatogramAuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await ChromatogramService.bootstrap();
      setSettings(res.settings);
      setStats(res.stats);
      setAuditLogs(res.auditLogs || []);
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to load settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await ChromatogramService.updateSettings(settings);
      setSettings(res.settings);
      setMessage({ type: 'ok', text: 'Chromatogram Analyzer settings saved.' });
      await load();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading Chromatogram Analyzer administration...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-sky-600" />
            Pharma Lab Management — Chromatogram Analyzer
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure Phase 3 file limits, default processing algorithms, simulation availability, AI quotas, and audit logs.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="px-3 py-2 rounded-lg text-xs border border-slate-300 dark:border-slate-700 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`rounded-lg border p-3 text-xs ${
            message.type === 'ok'
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
              : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Analyses', value: stats.totalChromatograms },
            { label: 'Peaks Detected', value: stats.totalPeaksDetected },
            { label: 'Awaiting Review', value: stats.awaitingReview },
            { label: 'Completed', value: stats.completedAnalyses },
            { label: 'SST Transfers', value: stats.sstTransfersCreated },
            { label: 'Simulations', value: stats.simulationCount },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-[11px] text-slate-500">{k.label}</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">{k.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Settings Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Module Controls & Defaults
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
            />
            <span className="font-medium">Enable Chromatogram Analyzer</span>
          </label>
          <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            <input
              type="checkbox"
              checked={settings.allowEducationalSimulations}
              onChange={(e) => setSettings((s) => ({ ...s, allowEducationalSimulations: e.target.checked }))}
            />
            <span className="font-medium">Allow Educational Simulations</span>
          </label>
          <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            <input
              type="checkbox"
              checked={settings.aiEnabled}
              onChange={(e) => setSettings((s) => ({ ...s, aiEnabled: e.target.checked }))}
            />
            <span className="font-medium">Enable AI Assistant</span>
          </label>
          <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 md:col-span-2">
            <input
              type="checkbox"
              checked={settings.allowRawAiDataTransmission}
              onChange={(e) => setSettings((s) => ({ ...s, allowRawAiDataTransmission: e.target.checked }))}
            />
            <span className="font-medium">Allow Sending Peak Summary Context to Gemini AI</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Max Upload Size (MB)</label>
            <input
              type="number"
              min={1}
              max={50}
              value={settings.maxFileSizeMb}
              onChange={(e) => setSettings((s) => ({ ...s, maxFileSizeMb: Number(e.target.value) || 10 }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Default Time Unit</label>
            <select
              value={settings.defaultTimeUnit}
              onChange={(e) => setSettings((s) => ({ ...s, defaultTimeUnit: e.target.value as ChromatogramTimeUnit }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            >
              <option value="min">Minutes (min)</option>
              <option value="s">Seconds (s)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Default Baseline Method</label>
            <select
              value={settings.defaultBaselineMethod}
              onChange={(e) => setSettings((s) => ({ ...s, defaultBaselineMethod: e.target.value as BaselineMethod }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            >
              <option value="straight-line">Straight Line</option>
              <option value="local">Local Linear</option>
              <option value="polynomial">Polynomial</option>
              <option value="rolling-minimum">Rolling Minimum</option>
              <option value="asls">AsLS (Recommended)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Default Peak Sensitivity</label>
            <select
              value={settings.defaultDetectionSensitivity}
              onChange={(e) => setSettings((s) => ({ ...s, defaultDetectionSensitivity: e.target.value as DetectionSensitivity }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Daily AI Quota (Free)</label>
            <input
              type="number"
              min={0}
              value={settings.aiDailyLimitFree}
              onChange={(e) => setSettings((s) => ({ ...s, aiDailyLimitFree: Number(e.target.value) || 0 }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Daily AI Quota (Pro)</label>
            <input
              type="number"
              min={0}
              value={settings.aiDailyLimitPro}
              onChange={(e) => setSettings((s) => ({ ...s, aiDailyLimitPro: Number(e.target.value) || 0 }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="block text-slate-500 mb-1">Allowed Extensions (comma-separated)</label>
          <input
            value={settings.supportedExtensions.join(', ')}
            onChange={(e) =>
              setSettings((s) => ({
                ...s,
                supportedExtensions: e.target.value
                  .split(',')
                  .map((x) => x.trim().toLowerCase().replace(/^\./, ''))
                  .filter(Boolean),
              }))
            }
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
          />
        </div>

        <div className="text-xs">
          <label className="block text-slate-500 mb-1">Report Footer Disclaimer</label>
          <textarea
            rows={2}
            value={settings.reportFooterDisclaimer}
            onChange={(e) => setSettings((s) => ({ ...s, reportFooterDisclaimer: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
          />
        </div>

        <div className="text-xs">
          <label className="block text-slate-500 mb-1">AI System Prompt Override (optional)</label>
          <textarea
            rows={2}
            value={settings.aiSystemPromptOverride || ''}
            onChange={(e) => setSettings((s) => ({ ...s, aiSystemPromptOverride: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
          />
        </div>
      </div>

      {/* Audit Log Viewer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <History className="w-4 h-4 text-slate-500" />
          Recent Audit Logs ({auditLogs.length})
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{log.action}</span>{' '}
                <span className="text-slate-600 dark:text-slate-300">— {log.summary}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                {log.actorEmail} · {new Date(log.timestamp).toLocaleString()}
              </div>
            </div>
          ))}
          {auditLogs.length === 0 && (
            <div className="py-4 text-slate-400 text-center">No audit events recorded yet.</div>
          )}
        </div>
      </div>
    </div>
  );
};

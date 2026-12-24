import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { DissolutionService } from '../../services/dissolutionService';
import type {
  DissolutionAuditLogEntry,
  DissolutionDashboardStats,
  DissolutionSettings,
} from '../../types/dissolution';

export const AdminDissolutionManager: React.FC = () => {
  const [settings, setSettings] = useState<DissolutionSettings | null>(null);
  const [stats, setStats] = useState<DissolutionDashboardStats | null>(null);
  const [logs, setLogs] = useState<DissolutionAuditLogEntry[]>([]);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await DissolutionService.bootstrap();
      setSettings(res.settings);
      setStats(res.stats);
      setLogs(res.auditLogs || []);
    } catch (err: any) {
      setMsg(err.message || 'Failed to load Dissolution Testing settings.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setMsg('');
    try {
      const res = await DissolutionService.updateSettings(settings);
      setSettings(res.settings);
      setMsg('Phase 5 Dissolution Testing settings saved.');
      await load();
    } catch (err: any) {
      setMsg(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Loading Phase 5 Dissolution Testing Admin settings…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-600" /> Dissolution Testing Management (Phase 5)
          </h2>
          <p className="text-xs text-slate-500">
            Configure module availability, upload limits, f₂ rule defaults, AI quotas, report disclaimers, and review audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            ['Experiments', stats.experimentsCount],
            ['Methods', stats.methodsCount],
            ['Criteria', stats.criteriaCount],
            ['Evaluations', stats.evaluationsCount],
            ['IVRT / IVPT', stats.ivrtStudiesCount + stats.ivptStudiesCount],
            ['Simulations', stats.simulationCount],
          ].map(([k, v]) => (
            <div
              key={String(k)}
              className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <p className="text-[10px] uppercase font-semibold text-slate-500">{k}</p>
              <p className="text-xl font-bold font-mono tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.moduleEnabled}
              onChange={(e) => setSettings({ ...settings, moduleEnabled: e.target.checked })}
            />
            Enable Dissolution Module
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.allowEducationalExamples}
              onChange={(e) =>
                setSettings({ ...settings, allowEducationalExamples: e.target.checked })
              }
            />
            Show Educational Examples
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.aiEnabled}
              onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })}
            />
            Enable AI Assistant
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label>
            Max Upload Size (MB)
            <input
              type="number"
              min={1}
              max={50}
              value={settings.maxFileSizeMb}
              onChange={(e) =>
                setSettings({ ...settings, maxFileSizeMb: Number(e.target.value) })
              }
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
          <label>
            AI Daily Limit (Free)
            <input
              type="number"
              min={0}
              value={settings.aiDailyLimitFree}
              onChange={(e) =>
                setSettings({ ...settings, aiDailyLimitFree: Number(e.target.value) })
              }
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
          <label>
            AI Daily Limit (Pro)
            <input
              type="number"
              min={0}
              value={settings.aiDailyLimitPro}
              onChange={(e) =>
                setSettings({ ...settings, aiDailyLimitPro: Number(e.target.value) })
              }
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
        </div>

        <label className="block">
          Report Compliance Disclaimer
          <textarea
            rows={2}
            value={settings.reportDisclaimer}
            onChange={(e) => setSettings({ ...settings, reportDisclaimer: e.target.value })}
            className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Settings'}
          </button>
          {msg && (
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{msg}</span>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase text-slate-500">
          Recent Dissolution Audit Logs ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit log entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                <tr>
                  <th className="p-2">Time</th>
                  <th className="p-2">Actor</th>
                  <th className="p-2">Action</th>
                  <th className="p-2">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.slice(0, 30).map((log) => (
                  <tr key={log.id}>
                    <td className="p-2 whitespace-nowrap">{log.timestamp.slice(0, 19).replace('T', ' ')}</td>
                    <td className="p-2">{log.actorEmail}</td>
                    <td className="p-2 font-semibold">{log.action}</td>
                    <td className="p-2">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

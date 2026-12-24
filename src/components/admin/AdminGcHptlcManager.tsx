import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { GcHptlcService } from '../../services/gcHptlcService';
import type { Phase4AuditLogEntry, Phase4DashboardStats, Phase4Settings } from '../../types/gcHptlc';

export const AdminGcHptlcManager: React.FC = () => {
  const [settings, setSettings] = useState<Phase4Settings | null>(null);
  const [stats, setStats] = useState<Phase4DashboardStats | null>(null);
  const [logs, setLogs] = useState<Phase4AuditLogEntry[]>([]);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await GcHptlcService.bootstrap();
      setSettings(res.settings);
      setStats(res.stats);
      setLogs(res.auditLogs || []);
    } catch (err: any) {
      setMsg(err.message || 'Failed to load Phase 4 settings.');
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
      const res = await GcHptlcService.updateSettings(settings);
      setSettings(res.settings);
      setMsg('Phase 4 GC & HPTLC settings saved.');
      await load();
    } catch (err: any) {
      setMsg(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return <div className="p-6 text-sm text-slate-500">Loading Phase 4 GC & HPTLC Admin settings…</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-600" /> GC & HPTLC Management (Phase 4)
          </h2>
          <p className="text-xs text-slate-500">Control module flags, file size limits, educational examples, AI quotas, report disclaimers, and review audit logs.</p>
        </div>
        <button type="button" onClick={load} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            ['GC Methods', stats.gcMethodsCount],
            ['GC Signals', stats.gcChromatogramsCount],
            ['HPTLC Methods', stats.hptlcMethodsCount],
            ['HPTLC Plates', stats.hptlcPlatesCount],
            ['Simulations', stats.simulationCount],
          ].map(([k, v]) => (
            <div key={String(k)} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-[10px] uppercase font-semibold text-slate-500">{k}</p>
              <p className="text-xl font-bold font-mono">{v}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.gcEnabled} onChange={(e) => setSettings({ ...settings, gcEnabled: e.target.checked })} /> Enable GC Workspace</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.hptlcEnabled} onChange={(e) => setSettings({ ...settings, hptlcEnabled: e.target.checked })} /> Enable HPTLC Workspace</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.allowEducationalExamples} onChange={(e) => setSettings({ ...settings, allowEducationalExamples: e.target.checked })} /> Show Educational Examples</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.aiEnabled} onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })} /> Enable AI Assistant</label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label>Max Upload Size (MB)<input type="number" min={1} max={50} value={settings.maxFileSizeMb} onChange={(e) => setSettings({ ...settings, maxFileSizeMb: Number(e.target.value) })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
          <label>AI Daily Limit (Free)<input type="number" min={0} value={settings.aiDailyLimitFree} onChange={(e) => setSettings({ ...settings, aiDailyLimitFree: Number(e.target.value) })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
          <label>AI Daily Limit (Pro)<input type="number" min={0} value={settings.aiDailyLimitPro} onChange={(e) => setSettings({ ...settings, aiDailyLimitPro: Number(e.target.value) })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
        </div>
        <label className="block">Report Compliance Disclaimer<textarea rows={2} value={settings.reportDisclaimer} onChange={(e) => setSettings({ ...settings, reportDisclaimer: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></label>
        <div className="flex items-center gap-3">
          <button type="button" onClick={handleSave} disabled={saving} className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
          {msg && <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{msg}</span>}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Recent Phase 4 Audit Logs ({logs.length})</h3>
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {logs.length === 0 && <p className="text-slate-500 py-2">No audit events recorded yet.</p>}
          {logs.map((l) => (
            <div key={l.id} className="py-1.5 flex flex-wrap justify-between gap-2">
              <span><strong className="font-mono text-cyan-600">[{l.domain.toUpperCase()}]</strong> {l.summary}</span>
              <span className="font-mono text-[10px] text-slate-500">{l.actorEmail} · {l.timestamp.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

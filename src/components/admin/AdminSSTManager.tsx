import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { HplcSstService, type SSTPermissions } from '../../services/hplcSstService';
import { DEFAULT_SST_SETTINGS } from '../../data/hplcSstSeedData';
import type {
  SSTAuditLogEntry,
  SSTMethodRecord,
  SSTSettings,
} from '../../types/hplcSst';

export const AdminSSTManager: React.FC = () => {
  const [tab, setTab] = useState<'methods' | 'settings' | 'audit'>('methods');
  const [methods, setMethods] = useState<SSTMethodRecord[]>([]);
  const [logs, setLogs] = useState<SSTAuditLogEntry[]>([]);
  const [settings, setSettings] = useState<SSTSettings>(DEFAULT_SST_SETTINGS);
  const [permissions, setPermissions] = useState<SSTPermissions>({
    canManageMethods: false,
    canApproveCriteria: false,
    canReviewAnalyses: false,
    canManageSettings: false,
    canViewAuditLogs: false,
  });
  const [stats, setStats] = useState({
    totalAnalyses: 0,
    passedAnalyses: 0,
    failedAnalyses: 0,
    pendingReviews: 0,
    draftMethods: 0,
    simulatedCount: 0,
    actualAndUploadedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await HplcSstService.bootstrap();
      setMethods(res.methods);
      setSettings(res.settings);
      setPermissions(res.permissions);
      setStats(res.stats);
      setLogs(res.auditLogs || []);
      if (res.permissions.canViewAuditLogs) {
        const auditRes = await HplcSstService.listAuditLogs().catch(() => null);
        if (auditRes) setLogs(auditRes.logs);
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load SST admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleApproveMethod = async (id: string) => {
    setMsg(null);
    setError(null);
    try {
      await HplcSstService.approveMethod(id);
      setMsg('Method approved and logged to immutable audit trail.');
      await load();
    } catch (e: any) {
      setError(e?.message || 'Approval failed.');
    }
  };

  const handleApproveCriterion = async (cId: string) => {
    setMsg(null);
    setError(null);
    try {
      await HplcSstService.approveCriterion(cId);
      setMsg('Acceptance criterion approved and logged.');
      await load();
    } catch (e: any) {
      setError(e?.message || 'Criterion approval failed.');
    }
  };

  const handleSaveSettings = async () => {
    setMsg(null);
    setError(null);
    try {
      const res = await HplcSstService.updateSettings({
        aiEnabled: settings.aiEnabled,
        aiDailyLimitFree: Number(settings.aiDailyLimitFree) || 10,
        aiDailyLimitPro: Number(settings.aiDailyLimitPro) || 100,
        requireApprovedCriteriaForControlledAnalysis: settings.requireApprovedCriteriaForControlledAnalysis,
        allowEducationalSimulations: settings.allowEducationalSimulations,
        reportFooterDisclaimer: settings.reportFooterDisclaimer,
        aiSystemPromptOverride: settings.aiSystemPromptOverride,
      });
      setSettings(res.settings);
      setMsg('HPLC SST global settings saved.');
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to save settings.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-teal-600" />
            SST Management (HPLC System Suitability)
          </h2>
          <p className="text-xs text-slate-500">
            Manage HPLC methods, approve versioned acceptance criteria, control simulations & AI guardrails, and inspect audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Analyses', val: stats.totalAnalyses },
          { label: 'Controlled Passed', val: stats.passedAnalyses },
          { label: 'Controlled Failed', val: stats.failedAnalyses },
          { label: 'Pending Reviews', val: stats.pendingReviews },
          { label: 'Draft Methods', val: stats.draftMethods },
        ].map((k) => (
          <div key={k.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-500">{k.label}</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-0.5">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'methods', label: 'Methods & Criteria Approvals', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          { id: 'settings', label: 'Module Settings & AI Prompt', icon: <Settings2 className="w-3.5 h-3.5" /> },
          { id: 'audit', label: `Audit Logs (${logs.length})`, icon: <ClipboardList className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
              tab === t.id
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">{msg}</div>}
      {error && <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">{error}</div>}

      {/* METHODS & CRITERIA */}
      {tab === 'methods' && (
        <div className="space-y-3">
          {methods.map((m) => (
            <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
                    {m.methodId} v{m.version} · {m.sourceType}{m.isSimulationOnly ? ' · SIM' : ''}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{m.title}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-500">{m.approvalStatus}</span>
                  {permissions.canApproveCriteria && m.approvalStatus !== 'Approved' && (
                    <button
                      type="button"
                      onClick={() => handleApproveMethod(m.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Method
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {m.criteria.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">{c.parameterName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {c.operator} {c.operator === 'range' ? `${c.limitMin}–${c.limitMax}` : c.limitValue ?? c.customRuleDescription} {c.unit} · {c.approvalStatus}
                      </div>
                    </div>
                    {permissions.canApproveCriteria && c.approvalStatus !== 'Approved' && (
                      <button
                        type="button"
                        onClick={() => handleApproveCriterion(c.id)}
                        className="px-2 py-1 text-[10px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
                      >
                        Approve
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.aiEnabled} onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })} />
              Enable AI HPLC SST Assistant
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.allowEducationalSimulations} onChange={(e) => setSettings({ ...settings, allowEducationalSimulations: e.target.checked })} />
              Allow Educational Simulation Datasets
            </label>
            <label className="flex items-center gap-2 md:col-span-2">
              <input
                type="checkbox"
                checked={settings.requireApprovedCriteriaForControlledAnalysis}
                onChange={(e) => setSettings({ ...settings, requireApprovedCriteriaForControlledAnalysis: e.target.checked })}
              />
              Require Approved Criteria for Actual/Uploaded Controlled Analyses (Recommended)
            </label>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">AI Daily Quota (Free Users)</label>
              <input type="number" className="w-full px-3 py-2 font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" value={settings.aiDailyLimitFree} onChange={(e) => setSettings({ ...settings, aiDailyLimitFree: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">AI Daily Quota (Pro / Admins)</label>
              <input type="number" className="w-full px-3 py-2 font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" value={settings.aiDailyLimitPro} onChange={(e) => setSettings({ ...settings, aiDailyLimitPro: Number(e.target.value) })} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] text-slate-500 mb-1">Report Footer Disclaimer</label>
              <textarea rows={2} className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" value={settings.reportFooterDisclaimer} onChange={(e) => setSettings({ ...settings, reportFooterDisclaimer: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] text-slate-500 mb-1">AI System Prompt Override (Optional — appends to safety rules)</label>
              <textarea rows={3} className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" value={settings.aiSystemPromptOverride || ''} onChange={(e) => setSettings({ ...settings, aiSystemPromptOverride: e.target.value })} placeholder="Add institutional teaching emphasis without weakening anti-fabrication guardrails…" />
            </div>
          </div>
          {permissions.canManageSettings && (
            <button type="button" onClick={handleSaveSettings} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700">
              <Save className="w-3.5 h-3.5" /> Save SST Settings
            </button>
          )}
        </div>
      )}

      {/* AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="p-2.5">Timestamp</th>
                <th className="p-2.5">Actor</th>
                <th className="p-2.5">Action</th>
                <th className="p-2.5">Entity</th>
                <th className="p-2.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-2.5 font-mono text-[11px] whitespace-nowrap">{l.timestamp}</td>
                  <td className="p-2.5 font-mono text-[11px]">{l.actorEmail}</td>
                  <td className="p-2.5 font-mono text-[11px] text-teal-700 dark:text-teal-400">{l.action}</td>
                  <td className="p-2.5 text-[11px]">{l.entityType} ({l.entityId})</td>
                  <td className="p-2.5 text-[11px]">{l.summary}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr><td colSpan={5} className="p-6 text-center text-slate-500">No SST audit events recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

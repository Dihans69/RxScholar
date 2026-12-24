import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_PHARMA_SUITE_SETTINGS,
  PHARMA_SUITE_PHASE_META,
} from '../../data/pharmaSuiteSeedData';
import { PharmaSuiteService } from '../../services/pharmaSuiteService';
import type {
  PharmaSuiteAuditLog,
  PharmaSuiteSettings,
} from '../../types/pharmaSuite';

const COUNT_LABELS: Array<{ key: string; label: string }> = [
  { key: 'formulationProjects', label: 'P6 Formulation & QbD' },
  { key: 'preformulationStudies', label: 'P7 Preformulation' },
  { key: 'stabilityStudies', label: 'P8 Stability Studies' },
  { key: 'validationStudies', label: 'P9 Method Validations' },
  { key: 'qcTests', label: 'P10 QC / OOS Records' },
  { key: 'qaRecords', label: 'P11 QA / GMP Docs' },
  { key: 'manufacturingStudies', label: 'P12 Manufacturing' },
  { key: 'nanoFormulations', label: 'P13 Nanotechnology' },
  { key: 'pkStudies', label: 'P14 PK & Biopharm' },
  { key: 'researchProjects', label: 'P15 Research Projects' },
];

export const AdminPharmaSuiteManager: React.FC = () => {
  const [settings, setSettings] = useState<PharmaSuiteSettings>(DEFAULT_PHARMA_SUITE_SETTINGS);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [auditLogs, setAuditLogs] = useState<PharmaSuiteAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setStatus(null);
    try {
      const boot = await PharmaSuiteService.bootstrap();
      setSettings(boot.settings || DEFAULT_PHARMA_SUITE_SETTINGS);
      setCounts(boot.counts || {});
      try {
        const logs = await PharmaSuiteService.listAuditLogs();
        setAuditLogs(logs.auditLogs || []);
      } catch {
        setAuditLogs(boot.auditLogs || []);
      }
    } catch (e: any) {
      setStatus({ kind: 'err', text: e?.message || 'Failed to load Pharma Lab Suite settings.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleTogglePhase = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      enabledPhases: {
        ...prev.enabledPhases,
        [id]: prev.enabledPhases?.[id] === false,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await PharmaSuiteService.updateSettings({
        enabledPhases: settings.enabledPhases,
        allowEducationalExamples: settings.allowEducationalExamples,
        maxFileSizeMb: Number(settings.maxFileSizeMb) || 15,
        aiEnabled: settings.aiEnabled,
        aiDailyLimitFree: Number(settings.aiDailyLimitFree) || 20,
        aiDailyLimitPro: Number(settings.aiDailyLimitPro) || 100,
        aiSystemPromptOverride: settings.aiSystemPromptOverride,
        complianceDisclaimer: settings.complianceDisclaimer,
      });
      setSettings(res.settings);
      setStatus({ kind: 'ok', text: 'Advanced Pharma Lab (Phases 6–15) settings saved.' });
      load();
    } catch (e: any) {
      setStatus({ kind: 'err', text: e?.message || 'Unable to save settings (check admin permissions).' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase text-indigo-600 dark:text-indigo-400">
            <FlaskConical className="w-4 h-4" />
            Phases 6–15 Administration
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            Advanced Pharma Lab Suite Manager
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Enable or disable individual Phases 6–15, configure AI quotas and guardrails, update the compliance disclaimer, and review audit logs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>

      {status && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center gap-2 ${
            status.kind === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
          }`}
        >
          {status.kind === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}

      {/* Counts Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {COUNT_LABELS.map((item) => (
          <div
            key={item.key}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5"
          >
            <div className="text-[11px] text-slate-500 truncate">{item.label}</div>
            <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
              {Number(counts?.[item.key] ?? 0)}
            </div>
          </div>
        ))}
      </div>

      {/* Phase Enable/Disable Toggles */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Module Availability (Phases 6–15)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {PHARMA_SUITE_PHASE_META.map((p) => {
            const enabled = settings.enabledPhases?.[p.id] !== false;
            return (
              <label
                key={p.id}
                className="flex items-start justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Phase {p.num}: {p.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{p.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => handleTogglePhase(p.id)}
                  className="mt-0.5 accent-indigo-600 w-4 h-4 shrink-0"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Controls & AI Quotas */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-600" />
          Governance, File Limits &amp; AI Guardrails
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={settings.allowEducationalExamples}
              onChange={(e) =>
                setSettings((p) => ({ ...p, allowEducationalExamples: e.target.checked }))
              }
              className="accent-indigo-600 w-4 h-4"
            />
            Allow educational simulations
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={settings.aiEnabled}
              onChange={(e) => setSettings((p) => ({ ...p, aiEnabled: e.target.checked }))}
              className="accent-teal-600 w-4 h-4"
            />
            Enable Unified AI Assistant
          </label>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Max Upload Size (MB)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.maxFileSizeMb}
              onChange={(e) =>
                setSettings((p) => ({ ...p, maxFileSizeMb: Number(e.target.value) }))
              }
              className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                AI Free / day
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={settings.aiDailyLimitFree}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, aiDailyLimitFree: Number(e.target.value) }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                AI Pro / day
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={settings.aiDailyLimitPro}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, aiDailyLimitPro: Number(e.target.value) }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Compliance Disclaimer Banner
          </label>
          <textarea
            rows={2}
            value={settings.complianceDisclaimer}
            onChange={(e) =>
              setSettings((p) => ({ ...p, complianceDisclaimer: e.target.value }))
            }
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Optional AI System Prompt Addendum (guardrails stay enforced server-side)
          </label>
          <textarea
            rows={2}
            value={settings.aiSystemPromptOverride}
            onChange={(e) =>
              setSettings((p) => ({ ...p, aiSystemPromptOverride: e.target.value }))
            }
            placeholder="Additional academic tone or syllabus emphasis..."
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Audit Logs ({auditLogs.length})
          </h3>
          <span className="text-[11px] text-slate-500 font-mono">
            Non-21 CFR Part 11 application audit trail
          </span>
        </div>
        {auditLogs.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            No Phase 6–15 audit events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-[11px] text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Timestamp</th>
                  <th className="py-2 pr-3 font-semibold">Actor</th>
                  <th className="py-2 pr-3 font-semibold">Phase</th>
                  <th className="py-2 pr-3 font-semibold">Action</th>
                  <th className="py-2 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {auditLogs.slice(0, 40).map((log) => (
                  <tr key={log.id} className="text-slate-700 dark:text-slate-300">
                    <td className="py-2 pr-3 font-mono text-[11px] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">{log.actorEmail || log.actorUid}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] whitespace-nowrap">{log.phase}</td>
                    <td className="py-2 pr-3 font-semibold whitespace-nowrap">{log.action}</td>
                    <td className="py-2">{log.summary}</td>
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

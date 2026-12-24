import React, { useEffect, useState } from 'react';
import {
  Activity,
  Brain,
  ClipboardList,
  FileCode2,
  History,
  Lock,
  RefreshCw,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { PvCenterService } from '../../services/pvCenterService';
import type {
  PVAIJobRecord,
  PVAdminAuditLog,
  PVAnalyticsSummary,
  PVCaseAuditLog,
  PVCaseRecord,
  PVLanguage,
  PVReportPathway,
  PVSafetyAlertRecord,
  PVSafetySignalRecord,
  PVSettingsConfig,
  PVTerminologyEntry,
} from '../../types/pharmacovigilanceCenter';

interface AdminPharmacovigilanceManagerProps {
  onStatusMessage?: (msg: string, isError?: boolean) => void;
  onNavigateToIntegrations?: () => void;
}

type AdminPVTab =
  | 'reporting'
  | 'cases'
  | 'signals'
  | 'ai'
  | 'regulatory'
  | 'privacy'
  | 'analytics';

const ALL_PATHWAYS: PVReportPathway[] = [
  'adr_hcp',
  'adr_patient',
  'adverse_event',
  'vaccine_aefi',
  'pregnancy_lactation',
  'paediatric',
  'geriatric',
  'medication_error',
  'product_quality',
  'lack_of_efficacy',
];

export const AdminPharmacovigilanceManager: React.FC<AdminPharmacovigilanceManagerProps> = ({
  onStatusMessage,
  onNavigateToIntegrations,
}) => {
  const [tab, setTab] = useState<AdminPVTab>('reporting');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [settings, setSettings] = useState<PVSettingsConfig | null>(null);
  const [analyticsReal, setAnalyticsReal] = useState<PVAnalyticsSummary | null>(null);
  const [analyticsAll, setAnalyticsAll] = useState<PVAnalyticsSummary | null>(null);
  const [cases, setCases] = useState<PVCaseRecord[]>([]);
  const [signals, setSignals] = useState<PVSafetySignalRecord[]>([]);
  const [alerts, setAlerts] = useState<PVSafetyAlertRecord[]>([]);
  const [terminology, setTerminology] = useState<PVTerminologyEntry[]>([]);
  const [aiJobs, setAiJobs] = useState<PVAIJobRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<PVCaseAuditLog[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<PVAdminAuditLog[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  // Add terminology entry form
  const [newTerm, setNewTerm] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newSystem, setNewSystem] = useState<PVTerminologyEntry['system']>('RxScholar Basic Classification (Unlicensed)');

  const load = async () => {
    setLoading(true);
    try {
      const res = await PvCenterService.adminOverview();
      setSettings(res.settings);
      setAnalyticsReal(res.analyticsRealOnly);
      setAnalyticsAll(res.analyticsWithSimulations);
      setCases(res.cases);
      setSignals(res.signals);
      setAlerts(res.alerts);
      setTerminology(res.terminology);
      setAiJobs(res.aiJobs);
      setAuditLogs(res.auditLogs);
      setAdminAuditLogs(res.adminAuditLogs);
      setGeminiConfigured(res.geminiConfigured);
    } catch (err: any) {
      onStatusMessage?.(err?.message || 'Failed to load PV Admin Overview.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveSettings = async (patch: Partial<PVSettingsConfig>) => {
    setSaving(true);
    try {
      const res = await PvCenterService.adminUpdateSettings(patch);
      setSettings(res.settings);
      onStatusMessage?.('Pharmacovigilance settings saved.');
    } catch (err: any) {
      onStatusMessage?.(err?.message || 'Failed to save settings (requires managePVSettings).', true);
    } finally {
      setSaving(false);
    }
  };

  const togglePathway = (p: PVReportPathway) => {
    if (!settings) return;
    const next = settings.enabledPathways.includes(p)
      ? settings.enabledPathways.filter((x) => x !== p)
      : [...settings.enabledPathways, p];
    setSettings({ ...settings, enabledPathways: next });
  };

  const toggleLang = (l: PVLanguage) => {
    if (!settings) return;
    const next = settings.enabledLanguages.includes(l)
      ? settings.enabledLanguages.filter((x) => x !== l)
      : [...settings.enabledLanguages, l];
    if (!next.length) return;
    setSettings({ ...settings, enabledLanguages: next });
  };

  const handleAddTerminology = async () => {
    if (!newTerm.trim() || !newCode.trim()) return;
    try {
      const res = await PvCenterService.adminUpsertTerminology({
        term: newTerm,
        code: newCode,
        system: newSystem,
        isLicenseVerified: false,
      });
      setTerminology((prev) => [res.entry, ...prev]);
      setNewTerm('');
      setNewCode('');
      onStatusMessage?.(`Saved terminology entry ${res.entry.code}.`);
    } catch (err: any) {
      onStatusMessage?.(err?.message || 'Requires managePVTerminology permission.', true);
    }
  };

  if (loading && !settings) {
    return <div className="p-6 text-sm text-slate-500">Loading Pharmacovigilance Admin Management…</div>;
  }

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-teal-600" />
            Pharmacovigilance Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure reporting pathways, languages, case workflow queues, terminology licensing status, AI guardrails, E2B(R3), privacy retention, and audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* 7 Admin Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {([
          ['reporting', 'Reporting Config', Settings],
          ['cases', `Case Queue (${cases.length})`, ClipboardList],
          ['signals', `Signals & Terminology (${terminology.length})`, Activity],
          ['ai', `AI Management (${aiJobs.length})`, Brain],
          ['regulatory', 'Regulatory & E2B(R3)', FileCode2],
          ['privacy', 'Privacy & Retention', Lock],
          ['analytics', 'Analytics & Audit Logs', History],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
              tab === id
                ? 'bg-slate-900 text-white dark:bg-teal-700'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {settings && tab === 'reporting' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div>
            <p className="font-semibold mb-2">Enabled Reporting Pathways</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {ALL_PATHWAYS.map((p) => (
                <label key={p} className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-800 px-2.5 py-2 cursor-pointer">
                  <input type="checkbox" checked={settings.enabledPathways.includes(p)} onChange={() => togglePathway(p)} />
                  <span>{p}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className="font-semibold mb-2">Enabled Patient Form Languages</p>
            <div className="flex gap-3">
              {(['en', 'hi', 'bn'] as PVLanguage[]).map((l) => (
                <label key={l} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={settings.enabledLanguages.includes(l)} onChange={() => toggleLang(l)} />
                  <span className="uppercase">{l}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Consent Notice Text</label>
              <textarea rows={3} value={settings.consentText} onChange={(e) => setSettings({ ...settings, consentText: e.target.value })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Emergency Guidance Text</label>
              <textarea rows={3} value={settings.emergencyGuidanceText} onChange={(e) => setSettings({ ...settings, emergencyGuidanceText: e.target.value })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2" />
            </div>
          </div>
          <button type="button" disabled={saving} onClick={() => saveSettings(settings)} className="rounded-lg bg-teal-700 text-white px-4 py-2 font-medium disabled:opacity-60">
            Save Reporting Configuration
          </button>
        </div>
      )}

      {tab === 'cases' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="p-3">Internal Case ID</th>
                <th className="p-3">Pathway</th>
                <th className="p-3">Status</th>
                <th className="p-3">Serious</th>
                <th className="p-3">Drugs</th>
                <th className="p-3">Reactions</th>
                <th className="p-3">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cases.length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-slate-500">No submitted cases yet.</td></tr>
              ) : (
                cases.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-mono font-semibold tabular-nums">{c.internalCaseId}</td>
                    <td className="p-3">{c.pathway}</td>
                    <td className="p-3">{c.status}</td>
                    <td className="p-3">{c.isSerious ? 'Yes' : 'No'}</td>
                    <td className="p-3">{c.suspectedDrugs.join(', ')}</td>
                    <td className="p-3">{c.reactionTerms.join(', ')}</td>
                    <td className="p-3">{c.isEducationalSimulation ? 'Simulation' : 'Real'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {settings && tab === 'signals' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold block mb-1">PRR Screening Threshold</label>
              <input type="number" step="0.1" value={settings.signalPrrThreshold} onChange={(e) => setSettings({ ...settings, signalPrrThreshold: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Minimum Case Count</label>
              <input type="number" value={settings.signalMinCaseCount} onChange={(e) => setSettings({ ...settings, signalMinCaseCount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
            </div>
            <div className="flex items-end">
              <button type="button" onClick={() => saveSettings({ signalPrrThreshold: settings.signalPrrThreshold, signalMinCaseCount: settings.signalMinCaseCount })} className="rounded-lg bg-teal-700 text-white px-4 py-1.5 font-medium">Save Thresholds</button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-semibold">Terminology Entries ({terminology.length}) — Signals ({signals.length}) · Alerts ({alerts.length})</h3>
              <span className="text-amber-700 dark:text-amber-400 font-medium">{settings.meddraVersionLabel}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input value={newTerm} onChange={(e) => setNewTerm(e.target.value)} placeholder="Reference term" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
              <input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="Local/ATC code" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
              <select value={newSystem} onChange={(e) => setNewSystem(e.target.value as any)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5">
                <option value="RxScholar Basic Classification (Unlicensed)">Basic (Unlicensed)</option>
                <option value="ATC / INN">ATC / INN</option>
              </select>
              <button type="button" onClick={handleAddTerminology} className="rounded-lg bg-teal-700 text-white px-3 py-1.5 font-medium">Add Term</button>
            </div>
          </div>
        </div>
      )}

      {settings && tab === 'ai' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="font-semibold">Gemini Backend Status: {geminiConfigured ? 'Configured' : 'Awaiting Configuration'}</span>
              {onNavigateToIntegrations && (
                <button type="button" onClick={onNavigateToIntegrations} className="text-teal-700 dark:text-teal-400 underline font-medium">
                  Open API & Integrations Manager
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.aiAssistantEnabled} onChange={(e) => setSettings({ ...settings, aiAssistantEnabled: e.target.checked })} />
                Enable PV Assistant
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.aiDeidentifyByDefault} onChange={(e) => setSettings({ ...settings, aiDeidentifyByDefault: e.target.checked })} />
                Force De-identification Before AI Calls
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.aiRequireHumanApproval} onChange={(e) => setSettings({ ...settings, aiRequireHumanApproval: e.target.checked })} />
                Require Human Medical Approval
              </label>
            </div>
            <button type="button" onClick={() => saveSettings({ aiAssistantEnabled: settings.aiAssistantEnabled, aiDeidentifyByDefault: settings.aiDeidentifyByDefault, aiRequireHumanApproval: settings.aiRequireHumanApproval })} className="rounded-lg bg-teal-700 text-white px-4 py-1.5 font-medium">
              Save AI Guardrails
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 max-h-72 overflow-y-auto">
            <h3 className="font-semibold">Recent AI Jobs ({aiJobs.length})</h3>
            {aiJobs.map((j) => (
              <div key={j.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5 text-[11px]">
                <span><strong>{j.taskType}</strong> · {j.modelUsed} · De-ID: {j.deidentifiedPayloadUsed ? 'Yes' : 'No'} · {j.success ? 'OK' : 'Failed'}</span>
                <span className="text-slate-400 tabular-nums">{j.durationMs} ms · {new Date(j.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {settings && tab === 'regulatory' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/25 p-3 text-amber-900 dark:text-amber-200">
            <strong>Direct Electronic Regulatory Submission:</strong> Not implemented (requires official PvPI/CDSCO/EMA/FDA gateway authorization & credentials). E2B(R3) export currently generates validated draft structures for authorized human review.
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={settings.e2bR3ExportEnabled} onChange={(e) => saveSettings({ e2bR3ExportEnabled: e.target.checked })} />
            Enable ICH E2B(R3) Readiness Preview & Draft XML Export
          </label>
          <p className="text-slate-500">MedDRA License Status: <strong>{settings.meddraLicenseStatus}</strong> — {settings.meddraVersionLabel}</p>
        </div>
      )}

      {settings && tab === 'privacy' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Record Retention Period (Years)</label>
              <input type="number" min={1} max={50} value={settings.retentionPolicyYears} onChange={(e) => setSettings({ ...settings, retentionPolicyYears: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Max Attachment Size (MB)</label>
              <input type="number" min={1} max={50} value={settings.maxAttachmentSizeMb} onChange={(e) => setSettings({ ...settings, maxAttachmentSizeMb: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
            </div>
          </div>
          <textarea rows={2} value={settings.privacyNoticeText} onChange={(e) => setSettings({ ...settings, privacyNoticeText: e.target.value })} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2" />
          <p className="text-[11px] text-slate-500">{settings.retentionNote}</p>
          <button type="button" onClick={() => saveSettings({ retentionPolicyYears: settings.retentionPolicyYears, maxAttachmentSizeMb: settings.maxAttachmentSizeMb, privacyNoticeText: settings.privacyNoticeText })} className="rounded-lg bg-teal-700 text-white px-4 py-1.5 font-medium">
            Save Privacy & Retention Policy
          </button>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-4">
          {analyticsReal && analyticsAll && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"><span className="text-slate-500 block">Real Reports</span><strong className="text-lg">{analyticsReal.realReports}</strong></div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"><span className="text-slate-500 block">Simulations</span><strong className="text-lg">{analyticsAll.simulationReports}</strong></div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"><span className="text-slate-500 block">Case Audit Entries</span><strong className="text-lg">{auditLogs.length}</strong></div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"><span className="text-slate-500 block">Admin Audit Entries</span><strong className="text-lg">{adminAuditLogs.length}</strong></div>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5 max-h-72 overflow-y-auto">
              <h3 className="font-semibold">Recent Case Audit Trail</h3>
              {auditLogs.slice(0, 40).map((l) => (
                <div key={l.id} className="border-b border-slate-100 dark:border-slate-800 pb-1 text-[11px]">
                  <strong>{l.action}</strong> ({l.internalCaseId}) — {l.details} <span className="text-slate-400">· {l.actorEmail}</span>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5 max-h-72 overflow-y-auto">
              <h3 className="font-semibold">Admin Configuration Audit Log</h3>
              {adminAuditLogs.slice(0, 40).map((l) => (
                <div key={l.id} className="border-b border-slate-100 dark:border-slate-800 pb-1 text-[11px]">
                  <strong>{l.action}</strong> [{l.section}] — {l.details} <span className="text-slate-400">· {l.actorEmail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

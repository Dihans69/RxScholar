import React, { useEffect, useState } from 'react';
import {
  Activity,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
} from 'lucide-react';
import { IndustrialPharmacyService } from '../../services/industrialPharmacyService';
import type {
  IndustrialAdminAuditLog,
  IndustrialEditorialStatus,
  IndustrialHubSettings,
  IndustrialQARecord,
  IndustrialTopicRecord,
} from '../../types/industrialPharmacyHub';

export const AdminIndustrialPharmacyManager: React.FC = () => {
  const [tab, setTab] = useState<'analytics' | 'content' | 'qa' | 'settings' | 'audit'>('analytics');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [settings, setSettings] = useState<IndustrialHubSettings | null>(null);
  const [analytics, setAnalytics] = useState<Record<string, number>>({});
  const [topics, setTopics] = useState<IndustrialTopicRecord[]>([]);
  const [qaRecords, setQaRecords] = useState<IndustrialQARecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<IndustrialAdminAuditLog[]>([]);

  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicCategory, setNewTopicCategory] = useState<IndustrialTopicRecord['category']>('Fundamentals');
  const [newTopicStatus, setNewTopicStatus] = useState<IndustrialEditorialStatus>('Draft');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await IndustrialPharmacyService.getAdminOverview();
      setSettings(res.settings);
      setAnalytics(res.analytics);
      setTopics(res.topics);
      setQaRecords(res.qaRecords);
      setAuditLogs(res.auditLogs);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Industrial Pharmacy admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveTopic = async () => {
    if (!newTopicTitle.trim()) return;
    setNotice(null);
    setError(null);
    try {
      await IndustrialPharmacyService.saveAdminTopic({
        title: newTopicTitle.trim(),
        category: newTopicCategory,
        editorialStatus: newTopicStatus,
      });
      setNewTopicTitle('');
      setNotice('Topic saved and audit logged.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to save topic.');
    }
  };

  const updateTopicStatus = async (t: IndustrialTopicRecord, status: IndustrialEditorialStatus) => {
    setNotice(null);
    setError(null);
    try {
      await IndustrialPharmacyService.saveAdminTopic({
        ...t,
        editorialStatus: status,
      });
      setNotice(`Updated "${t.title}" → ${status}.`);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Status update failed.');
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    setNotice(null);
    setError(null);
    try {
      const res = await IndustrialPharmacyService.updateAdminSettings(settings);
      setSettings(res.settings);
      setNotice('Industrial Pharmacy Hub settings saved.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to save settings.');
    }
  };

  if (loading && !settings) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
        Loading Industrial Pharmacy Management...
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold">Industrial Pharmacy Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Editorial workflow, AI quotas, certificate rules, QA draft oversight, analytics, and immutable audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-md border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="text-xs px-3 py-2 rounded-md border border-teal-300 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300">
          {notice}
        </div>
      )}

      <div className="flex items-center gap-4 overflow-x-auto border-b border-slate-200 dark:border-slate-800 text-xs font-medium">
        {[
          { id: 'analytics', label: 'Analytics', icon: Activity },
          { id: 'content', label: 'Content & Editorial', icon: FileText },
          { id: 'qa', label: 'QA Records Queue', icon: Shield },
          { id: 'settings', label: 'AI & Hub Settings', icon: Settings },
          { id: 'audit', label: 'Audit Logs', icon: Shield },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as any)}
            className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 whitespace-nowrap ${
              tab === item.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Object.entries(analytics).map(([k, v]) => (
            <div key={k} className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</div>
              <div className="text-2xl font-semibold font-mono tabular-nums mt-1">{v}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'content' && (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-2.5 items-end text-xs">
            <div className="md:col-span-2">
              <label className="text-slate-500 block mb-1">New Topic Title</label>
              <input value={newTopicTitle} onChange={(e) => setNewTopicTitle(e.target.value)} placeholder="e.g., Continuous Twin-Screw Granulation" className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Category</label>
              <select value={newTopicCategory} onChange={(e) => setNewTopicCategory(e.target.value as any)} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['Fundamentals', 'Dosage Form Manufacturing', 'Industrial Processes', 'Scale-Up & QbD', 'GMP & Compliance', 'Quality Control', 'Validation', 'Packaging', 'Utilities & Plant Design'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <select value={newTopicStatus} onChange={(e) => setNewTopicStatus(e.target.value as any)} className="flex-1 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {(['Draft', 'Under review', 'Approved', 'Published', 'Archived'] as IndustrialEditorialStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" onClick={() => void saveTopic()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-teal-700 text-white font-medium hover:bg-teal-800 whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Title</th>
                  <th className="py-2.5 px-3 font-medium">Category</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Workflow</th>
                </tr>
              </thead>
              <tbody>
                {topics.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 px-3 font-medium">{t.title}</td>
                    <td className="py-2.5 px-3 text-slate-500">{t.category}</td>
                    <td className="py-2.5 px-3 font-mono">{t.editorialStatus}</td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      {(['Under review', 'Published', 'Archived'] as IndustrialEditorialStatus[]).map((st) => (
                        <button key={st} type="button" onClick={() => void updateTopicStatus(t, st)} className="text-teal-700 dark:text-teal-400 hover:underline">
                          {st}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'qa' && (
        <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2.5 px-3 font-medium">Record #</th>
                <th className="py-2.5 px-3 font-medium">Type</th>
                <th className="py-2.5 px-3 font-medium">Title</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium">Owner</th>
              </tr>
            </thead>
            <tbody>
              {qaRecords.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-slate-500">No educational QA records submitted yet.</td></tr>
              ) : (
                qaRecords.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 px-3 font-mono">{r.recordNumber}</td>
                    <td className="py-2.5 px-3">{r.recordType}</td>
                    <td className="py-2.5 px-3 font-medium">{r.title}</td>
                    <td className="py-2.5 px-3 font-mono text-teal-700 dark:text-teal-400">{r.status}</td>
                    <td className="py-2.5 px-3 text-slate-500">{r.ownerEmail || r.ownerUid}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'settings' && settings && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.aiEnabled} onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })} />
              <span>Enable Industrial AI Assistant</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.requireEditorialApproval} onChange={(e) => setSettings({ ...settings, requireEditorialApproval: e.target.checked })} />
              <span>Require Editorial Approval to Publish</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.allowUserCertificates} onChange={(e) => setSettings({ ...settings, allowUserCertificates: e.target.checked })} />
              <span>Allow Learning-Completion Certificates</span>
            </label>
            <div>
              <label className="text-slate-500 block mb-1">Free Daily AI Quota</label>
              <input type="number" value={settings.aiDailyQuotaFree} onChange={(e) => setSettings({ ...settings, aiDailyQuotaFree: Number(e.target.value) })} className="w-full px-3 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Pro Daily AI Quota</label>
              <input type="number" value={settings.aiDailyQuotaPro} onChange={(e) => setSettings({ ...settings, aiDailyQuotaPro: Number(e.target.value) })} className="w-full px-3 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Certificate Min Topics</label>
              <input type="number" value={settings.certificateMinTopics} onChange={(e) => setSettings({ ...settings, certificateMinTopics: Number(e.target.value) })} className="w-full px-3 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
          </div>
          <div>
            <label className="text-slate-500 block mb-1">Global Disclaimer Banner</label>
            <textarea rows={2} value={settings.disclaimerBannerText} onChange={(e) => setSettings({ ...settings, disclaimerBannerText: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <button type="button" onClick={() => void saveSettings()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-700 text-white font-medium hover:bg-teal-800">
            <Save className="w-3.5 h-3.5" />
            Save Settings
          </button>
        </div>
      )}

      {tab === 'audit' && (
        <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2.5 px-3 font-medium">Timestamp</th>
                <th className="py-2.5 px-3 font-medium">Actor</th>
                <th className="py-2.5 px-3 font-medium">Action</th>
                <th className="py-2.5 px-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr><td colSpan={4} className="py-6 text-center text-slate-500">No admin actions recorded yet.</td></tr>
              ) : (
                auditLogs.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 px-3 font-mono whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="py-2 px-3">{l.actorEmail || l.actorUid}</td>
                    <td className="py-2 px-3 font-mono text-teal-700 dark:text-teal-400">{l.action}</td>
                    <td className="py-2 px-3">{l.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

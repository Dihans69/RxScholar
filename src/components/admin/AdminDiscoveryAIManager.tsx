import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, Save, TestTube2, XCircle } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type { DiscoveryComputeProviderId, DiscoverySettings, DiscoveryToolStatus } from '../../types/discoveryAi';

export const AdminDiscoveryAIManager: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<DiscoverySettings | null>(null);
  const [tools, setTools] = useState<DiscoveryToolStatus[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.adminGetOverview();
      setSettings(res.settings);
      setTools(res.tools);
      setGeminiConfigured(res.geminiConfigured);
      setStats(res.stats);
    } catch (e: any) {
      setError(e?.message || 'Failed to load Discovery AI admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.adminUpdateSettings(settings);
      setSettings(res.settings);
    } catch (e: any) {
      setError(e?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (providerId: DiscoveryComputeProviderId) => {
    try {
      const res = await DiscoveryAiClient.adminTestProvider(providerId);
      setTestResults((prev) => ({ ...prev, [providerId]: { ok: res.ok, message: res.message } }));
    } catch (e: any) {
      setTestResults((prev) => ({ ...prev, [providerId]: { ok: false, message: e?.message || 'Test failed' } }));
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading Discovery AI Manager…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Discovery AI Manager</h2>
          <p className="text-xs text-slate-500">
            Configure quotas, tier access, agent model defaults, and test external computational chemistry worker endpoints.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save Settings
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            ['Projects', stats.totalProjects],
            ['Compute Jobs', stats.totalJobs],
            ['Workflows', stats.totalWorkflows],
            ['Agent Sessions', stats.totalAgentSessions],
            ['Saved Proteins', stats.totalProteins],
            ['Saved Compounds', stats.totalCompounds],
            ['Reports', stats.totalReports],
            ['Gemini Status', geminiConfigured ? 'Connected' : 'Missing Key'],
          ].map(([k, v]) => (
            <div key={String(k)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">{k}</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{v}</p>
            </div>
          ))}
        </div>
      )}

      {settings && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Module Controls & Quotas</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Free Monthly Jobs</span>
              <input type="number" value={settings.freeTierMonthlyJobs} onChange={(e) => setSettings({ ...settings, freeTierMonthlyJobs: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Pro Monthly Jobs</span>
              <input type="number" value={settings.proTierMonthlyJobs} onChange={(e) => setSettings({ ...settings, proTierMonthlyJobs: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Max Concurrent Jobs</span>
              <input type="number" value={settings.maxConcurrentJobs} onChange={(e) => setSettings({ ...settings, maxConcurrentJobs: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Default Agent Model</span>
              <input value={settings.defaultAgentModel} onChange={(e) => setSettings({ ...settings, defaultAgentModel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Agent System Prompt</span>
            <textarea rows={3} value={settings.agentSystemPrompt} onChange={(e) => setSettings({ ...settings, agentSystemPrompt: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </label>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">External Compute Providers</h3>
        <div className="space-y-2.5">
          {tools.map((t) => (
            <div key={t.providerId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{t.name}</span>
                  <span className="font-mono text-[10px] text-slate-500">{t.providerId}</span>
                  {t.configured ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold"><CheckCircle2 className="h-3.5 w-3.5" /> Connected</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold"><XCircle className="h-3.5 w-3.5" /> Not Configured</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">{t.setupInstructions}</p>
                {testResults[t.providerId] && (
                  <p className={`text-[11px] font-medium ${testResults[t.providerId].ok ? 'text-emerald-700' : 'text-amber-700 dark:text-amber-300'}`}>
                    Test result: {testResults[t.providerId].message}
                  </p>
                )}
              </div>
              <button
                onClick={() => handleTest(t.providerId)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <TestTube2 className="h-3.5 w-3.5" /> Test Endpoint
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

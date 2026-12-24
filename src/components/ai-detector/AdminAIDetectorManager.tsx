import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Crown,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { AdminSession } from '../../types';
import type {
  AIDetectorAdminConfig,
  AdminDetectorAnalytics,
  DetectorProviderConfig,
  MembershipDetectorQuotaTier,
} from '../../types/aiDetectorTypes';
import { AIDetectorService } from '../../services/aiDetectorService';

interface AdminAIDetectorManagerProps {
  embeddedInAdminPanel?: boolean;
  session?: AdminSession;
  onStatusMessage?: (msg: string) => void;
}

export const AdminAIDetectorManager: React.FC<AdminAIDetectorManagerProps> = ({
  embeddedInAdminPanel = false,
  onStatusMessage,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [config, setConfig] = useState<AIDetectorAdminConfig | null>(null);
  const [providers, setProviders] = useState<DetectorProviderConfig[]>([]);
  const [analytics, setAnalytics] = useState<AdminDetectorAnalytics | null>(null);

  // Add/edit provider state
  const [newProvName, setNewProvName] = useState<string>('');
  const [newProvType, setNewProvType] = useState<'ai-detector' | 'plagiarism-checker'>('ai-detector');
  const [newProvIntegrationId, setNewProvIntegrationId] = useState<string>('external-ai-detector');
  const [newProvUrl, setNewProvUrl] = useState<string>('');
  const [newProvModel, setNewProvModel] = useState<string>('');
  const [newProvCalibrated, setNewProvCalibrated] = useState<boolean>(true);
  const [confirmDeleteProvId, setConfirmDeleteProvId] = useState<string | null>(null);

  const dark = embeddedInAdminPanel;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    onStatusMessage?.(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await AIDetectorService.adminGetOverview();
      setConfig(data.config);
      setProviders(data.providers || []);
      setAnalytics(data.analytics);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load AI Detector Admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveConfig = async (patch?: Partial<AIDetectorAdminConfig>) => {
    if (!config) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const next = await AIDetectorService.adminUpdateConfig(patch || config);
      setConfig(next);
      notify('AI Writing Detector configuration saved.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProvName.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const created = await AIDetectorService.adminUpsertProvider({
        name: newProvName.trim(),
        providerType: newProvType,
        integrationId: newProvIntegrationId.trim() || 'external-ai-detector',
        endpointUrl: newProvUrl.trim(),
        modelVersion: newProvModel.trim() || 'v1',
        isEnabled: false,
        isCalibrated: newProvCalibrated,
        supportedLanguages: ['en'],
        supportedFileTypes: ['pdf', 'docx', 'txt', 'md'],
      });
      setProviders((prev) => {
        const exists = prev.some((p) => p.id === created.id);
        return exists ? prev.map((p) => (p.id === created.id ? created : p)) : [...prev, created];
      });
      setNewProvName('');
      setNewProvUrl('');
      setNewProvModel('');
      notify(`Saved provider "${created.name}".`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add provider.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProvider = async (prov: DetectorProviderConfig) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await AIDetectorService.adminUpsertProvider({
        ...prov,
        isEnabled: !prov.isEnabled,
      });
      setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      notify(`${updated.name} ${updated.isEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update provider status.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestProvider = async (prov: DetectorProviderConfig) => {
    setTestingId(prov.id);
    setErrorMsg(null);
    try {
      const res = await AIDetectorService.adminTestProvider(prov.id);
      setProviders((prev) => prev.map((p) => (p.id === res.provider.id ? res.provider : p)));
      if (res.testResult.ok) {
        notify(`${prov.name}: ${res.testResult.message}`);
      } else {
        setErrorMsg(`${prov.name}: ${res.testResult.message}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Provider connection test failed.');
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteProvider = async (id: string) => {
    setSaving(true);
    try {
      await AIDetectorService.adminDeleteProvider(id);
      setProviders((prev) => prev.filter((p) => p.id !== id));
      setConfirmDeleteProvId(null);
      notify('Detector provider deleted.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete provider.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTier = async (planId: 'free' | 'premium' | 'professional') => {
    if (!config) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await AIDetectorService.adminUpdateTier(planId, config.membershipTiers[planId]);
      setConfig(updated);
      notify(`Updated ${planId.toUpperCase()} tier detector limits.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update tier quota.');
    } finally {
      setSaving(false);
    }
  };

  const updateTierField = (
    planId: 'free' | 'premium' | 'professional',
    patch: Partial<MembershipDetectorQuotaTier>
  ) => {
    if (!config) return;
    setConfig({
      ...config,
      membershipTiers: {
        ...config.membershipTiers,
        [planId]: {
          ...config.membershipTiers[planId],
          ...patch,
        },
      },
    });
  };

  const cardClass = dark
    ? 'bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100'
    : 'bg-white border border-slate-200 rounded-2xl p-5 text-slate-900';

  const subCardClass = dark
    ? 'bg-slate-950 border border-slate-800 rounded-xl p-4'
    : 'bg-slate-50 border border-slate-200 rounded-xl p-4';

  const inputClass = dark
    ? 'w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-slate-100'
    : 'w-full px-3 py-2 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900';

  if (loading || !config) {
    return (
      <div className={`${cardClass} p-12 text-center`}>
        <Loader2 className="w-7 h-7 animate-spin text-teal-500 mx-auto" />
        <p className="text-xs text-slate-400 mt-2">Loading AI Writing Detector Governance...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-400" />
              AI Writing Detector Governance, Providers &amp; Analytics
            </h3>
            <p className={`text-xs mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Manage detector providers, feature flags, membership quotas, retention rules, and view measured analytics without reading private manuscripts.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                dark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveConfig()}
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save All Settings
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-200 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-2 cursor-pointer">
            ×
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Privacy Notice */}
      <div className={`${subCardClass} flex items-center justify-between flex-wrap gap-3 text-xs`}>
        <div className="flex items-center gap-2.5">
          <Shield className="w-4 h-4 text-teal-500 shrink-0" />
          <span>
            <strong>Privacy-Minimal Admin Isolation:</strong> Admin analytics track counts, file types, categories, and latency only. Full user manuscripts are never exposed here.
          </span>
        </div>
        <span className="font-mono text-[11px] text-teal-500 font-semibold">
          Retention: {config.privacyRetentionDays} days • Raw Text Stored: {config.retainRawSubmittedText ? 'YES' : 'NO'}
        </span>
      </div>

      {/* Measured Analytics */}
      {analytics && (
        <div className={cardClass}>
          <h4 className="text-sm font-bold flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-sky-400" />
            Measured Detector Usage Analytics
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div className={subCardClass}>
              <div className="font-sans text-slate-400">Total Analyses</div>
              <div className="text-lg font-bold mt-1">{analytics.totalAnalyses}</div>
              <div className="font-sans text-[11px] text-emerald-500">{analytics.successfulAnalyses} succeeded</div>
            </div>
            <div className={subCardClass}>
              <div className="font-sans text-slate-400">Words Analyzed</div>
              <div className="text-lg font-bold mt-1">{analytics.totalWordsAnalyzed.toLocaleString()}</div>
              <div className="font-sans text-[11px] text-slate-400">{analytics.totalPagesAnalyzed} pages</div>
            </div>
            <div className={subCardClass}>
              <div className="font-sans text-slate-400">Avg Latency</div>
              <div className="text-lg font-bold mt-1">{analytics.avgProcessingTimeMs} ms</div>
              <div className="font-sans text-[11px] text-slate-400">{analytics.failedAnalyses} failed</div>
            </div>
            <div className={subCardClass}>
              <div className="font-sans text-slate-400">Top Category</div>
              <div className="text-sm font-bold mt-1 truncate">{analytics.mostUsedDocumentCategory}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-xs">
            <div className={subCardClass}>
              <div className="font-semibold mb-1.5">By File Type</div>
              {Object.keys(analytics.byFileType || {}).length === 0 ? (
                <div className="text-slate-400">No uploads logged yet.</div>
              ) : (
                Object.entries(analytics.byFileType).map(([k, v]) => (
                  <div key={k} className="flex justify-between font-mono tabular-nums py-0.5">
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))
              )}
            </div>
            <div className={subCardClass}>
              <div className="font-semibold mb-1.5">By Document Category</div>
              {Object.keys(analytics.byCategory || {}).length === 0 ? (
                <div className="text-slate-400">No reports logged yet.</div>
              ) : (
                Object.entries(analytics.byCategory).map(([k, v]) => (
                  <div key={k} className="flex justify-between font-mono tabular-nums py-0.5">
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))
              )}
            </div>
            <div className={subCardClass}>
              <div className="font-semibold mb-1.5">By Analysis Method</div>
              {Object.keys(analytics.byMethod || {}).length === 0 ? (
                <div className="text-slate-400">No runs logged yet.</div>
              ) : (
                Object.entries(analytics.byMethod).map(([k, v]) => (
                  <div key={k} className="flex justify-between font-mono tabular-nums py-0.5">
                    <span className="truncate mr-2">{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Feature Flags & Constraints */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={cardClass}>
          <h4 className="text-sm font-bold mb-3">Feature Toggles &amp; AI Model</h4>
          <div className="space-y-2.5 text-xs">
            {(
              [
                ['isDetectorActive', 'Enable AI Writing Detector Workspace'],
                ['enablePlagiarismCheck', 'Enable Separated Similarity / Plagiarism Check'],
                ['enableWritingImprovement', 'Enable Scholarly Writing Improvement Workbench'],
                ['enableSectionAnalysis', 'Enable Section-by-Section & Consistency Engine'],
                ['enablePdfExport', 'Enable PDF Report Downloads'],
                ['allowAiAssistedQualitativeObservations', 'Allow Gemini Qualitative Editorial Observations'],
                ['retainRawSubmittedText', 'Retain Raw Manuscript Text in Saved Reports (Off Recommended)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2 py-1 cursor-pointer">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(config[key])}
                  onChange={(e) => setConfig({ ...config, [key]: e.target.checked })}
                />
              </label>
            ))}

            <div className="pt-2">
              <label className="font-semibold block mb-1">Active Gemini Editorial Model</label>
              <input
                type="text"
                value={config.activeAiModel}
                onChange={(e) => setConfig({ ...config, activeAiModel: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className={cardClass}>
          <h4 className="text-sm font-bold mb-3">Upload Limits, Length Guardrails &amp; Rate Limits</h4>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold block mb-1">Min Words Warning Threshold</label>
              <input
                type="number"
                value={config.minWordCount}
                onChange={(e) => setConfig({ ...config, minWordCount: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Recommended Words</label>
              <input
                type="number"
                value={config.recommendedWordCount}
                onChange={(e) => setConfig({ ...config, recommendedWordCount: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Max Words / Request</label>
              <input
                type="number"
                value={config.maxTextLengthWords}
                onChange={(e) => setConfig({ ...config, maxTextLengthWords: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Max File Size (MB)</label>
              <input
                type="number"
                value={Math.round(config.maxFileSizeBytes / (1024 * 1024))}
                onChange={(e) =>
                  setConfig({ ...config, maxFileSizeBytes: Math.max(1, Number(e.target.value)) * 1024 * 1024 })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Max Pages</label>
              <input
                type="number"
                value={config.maxPages}
                onChange={(e) => setConfig({ ...config, maxPages: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Rate Limit / Minute</label>
              <input
                type="number"
                value={config.rateLimitPerMinute}
                onChange={(e) => setConfig({ ...config, rateLimitPerMinute: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Retention Window (Days)</label>
              <input
                type="number"
                value={config.privacyRetentionDays}
                onChange={(e) => setConfig({ ...config, privacyRetentionDays: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Allowed Extensions</label>
              <input
                type="text"
                value={config.supportedFileTypes.join(', ')}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supportedFileTypes: e.target.value
                      .split(',')
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean),
                  })
                }
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </div>

      {/* External Calibrated Detector & Similarity Providers */}
      <div className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h4 className="text-sm font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-400" />
              Detector &amp; Similarity Providers (Linked with Settings → API &amp; Integrations)
            </h4>
            <p className={`text-xs mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              API keys are managed exclusively in Settings → API &amp; Integrations using integration IDs. Enable calibrated external providers here to surface external scores cleanly.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddProvider} className="grid grid-cols-1 md:grid-cols-12 gap-2 pb-4 mb-4 border-b border-slate-800/30 text-xs">
          <input
            type="text"
            placeholder="Provider display name"
            value={newProvName}
            onChange={(e) => setNewProvName(e.target.value)}
            className={`md:col-span-3 ${inputClass}`}
          />
          <select
            value={newProvType}
            onChange={(e) => setNewProvType(e.target.value as any)}
            className={`md:col-span-2 ${inputClass}`}
          >
            <option value="ai-detector">AI Detector</option>
            <option value="plagiarism-checker">Plagiarism Checker</option>
          </select>
          <input
            type="text"
            placeholder="Integration ID"
            value={newProvIntegrationId}
            onChange={(e) => setNewProvIntegrationId(e.target.value)}
            className={`md:col-span-2 ${inputClass}`}
          />
          <input
            type="text"
            placeholder="https://api.provider.example/v1/detect"
            value={newProvUrl}
            onChange={(e) => setNewProvUrl(e.target.value)}
            className={`md:col-span-3 ${inputClass}`}
          />
          <button
            type="submit"
            disabled={saving}
            className="md:col-span-2 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Provider
          </button>
        </form>

        <div className="space-y-2.5 text-xs">
          {providers.map((prov) => (
            <div key={prov.id} className={`${subCardClass} flex flex-wrap items-center justify-between gap-3`}>
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{prov.name}</span>
                  <span className="font-mono text-[11px] opacity-75">
                    [{prov.providerType}] • Integration: {prov.integrationId} • Status: {prov.connectionStatus}
                  </span>
                </div>
                <div className="text-[11px] opacity-80">{prov.limitationsNote}</div>
                {prov.lastErrorMessage && (
                  <div className="text-[11px] text-rose-400">Last error: {prov.lastErrorMessage}</div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={testingId === prov.id}
                  onClick={() => handleTestProvider(prov)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    dark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {testingId === prov.id ? 'Testing...' : 'Test Connection'}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleProvider(prov)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    prov.isEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {prov.isEnabled ? 'Enabled' : 'Disabled'}
                </button>
                {prov.id !== 'builtin-statistical-stylometry' &&
                  (confirmDeleteProvId === prov.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteProvider(prov.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteProvId(prov.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                      title="Delete provider"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Membership Tier Quotas */}
      <div className={cardClass}>
        <h4 className="text-sm font-bold flex items-center gap-2 mb-3">
          <Crown className="w-4 h-4 text-amber-400" />
          Membership Tier Detector Quotas (Enforced Server-Side)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {(['free', 'premium', 'professional'] as const).map((planId) => {
            const tier = config.membershipTiers[planId];
            return (
              <div key={planId} className={`${subCardClass} space-y-2.5`}>
                <div className="font-bold uppercase tracking-wider">{tier.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] opacity-75 block mb-0.5">Daily Checks</label>
                    <input
                      type="number"
                      value={tier.dailyChecksLimit}
                      onChange={(e) => updateTierField(planId, { dailyChecksLimit: Number(e.target.value) })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] opacity-75 block mb-0.5">Monthly Checks</label>
                    <input
                      type="number"
                      value={tier.monthlyChecksLimit}
                      onChange={(e) => updateTierField(planId, { monthlyChecksLimit: Number(e.target.value) })}
                      className={inputClass}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[11px] opacity-75 block mb-0.5">Max Words / Check</label>
                    <input
                      type="number"
                      value={tier.maxWordsPerCheck}
                      onChange={(e) => updateTierField(planId, { maxWordsPerCheck: Number(e.target.value) })}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="space-y-1 pt-1">
                  {(
                    [
                      ['allowDocumentUpload', 'Allow File Uploads'],
                      ['allowPdfExport', 'Allow PDF Export'],
                      ['allowAiImprovementAssistant', 'Allow Writing Assistant'],
                      ['allowExternalProvider', 'Allow External Calibrated Detector'],
                    ] as const
                  ).map(([flag, label]) => (
                    <label key={flag} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(tier[flag])}
                        onChange={(e) => updateTierField(planId, { [flag]: e.target.checked })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveTier(planId)}
                  className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer"
                >
                  Save {planId.toUpperCase()} Tier
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

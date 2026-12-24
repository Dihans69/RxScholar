import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  researchDrugLabService,
  type AdminOverviewResponse,
} from '../../services/researchDrugLabService';
import type {
  ResearchDrugLabAdminSettings,
  ResearchDrugLabDataSourceConfig,
  ResearchDrugLabPromptConfig,
  ResearchLabProjectType,
} from '../../types/researchDrugLab';

interface AdminResearchDrugLabManagerProps {
  onStatusMessage?: (msg: string) => void;
  onNavigateToIntegrations?: () => void;
}

type ManagerSubTab = 'settings' | 'prompts' | 'sources' | 'analytics';

export const AdminResearchDrugLabManager: React.FC<AdminResearchDrugLabManagerProps> = ({
  onStatusMessage,
  onNavigateToIntegrations,
}) => {
  const [subTab, setSubTab] = useState<ManagerSubTab>('settings');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);

  const [settingsDraft, setSettingsDraft] = useState<ResearchDrugLabAdminSettings | null>(null);
  const [promptsDraft, setPromptsDraft] = useState<ResearchDrugLabPromptConfig[]>([]);
  const [sourcesDraft, setSourcesDraft] = useState<ResearchDrugLabDataSourceConfig[]>([]);

  const [savingSettings, setSavingSettings] = useState(false);
  const [savingPromptId, setSavingPromptId] = useState<string | null>(null);
  const [savingSourceId, setSavingSourceId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await researchDrugLabService.fetchAdminOverview();
      setOverview(data);
      setSettingsDraft(data.settings);
      setPromptsDraft(data.prompts || []);
      setSourcesDraft(data.dataSources || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Research & Drug Lab CMS data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleToggleProjectType = (type: ResearchLabProjectType) => {
    if (!settingsDraft) return;
    const exists = settingsDraft.enabledResearchTypes.includes(type);
    const next = exists
      ? settingsDraft.enabledResearchTypes.filter((item) => item !== type)
      : [...settingsDraft.enabledResearchTypes, type];
    setSettingsDraft({ ...settingsDraft, enabledResearchTypes: next });
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft) return;
    setSavingSettings(true);
    setError(null);
    try {
      const updated = await researchDrugLabService.updateAdminSettings({
        researchLabEnabled: settingsDraft.researchLabEnabled,
        drugLabEnabled: settingsDraft.drugLabEnabled,
        aiAssistantEnabled: settingsDraft.aiAssistantEnabled,
        dockingExecutionEnabled: settingsDraft.dockingExecutionEnabled,
        admetExecutionEnabled: settingsDraft.admetExecutionEnabled,
        pkpdSimulatorEnabled: settingsDraft.pkpdSimulatorEnabled,
        dailyAiLimitFree: Number(settingsDraft.dailyAiLimitFree) || 0,
        dailyAiLimitPro: Number(settingsDraft.dailyAiLimitPro) || 0,
        dailyComputeLimitFree: Number(settingsDraft.dailyComputeLimitFree) || 0,
        dailyComputeLimitPro: Number(settingsDraft.dailyComputeLimitPro) || 0,
        maxUploadSizeMb: Number(settingsDraft.maxUploadSizeMb) || 10,
        enabledResearchTypes: settingsDraft.enabledResearchTypes,
        dockingSetupMessage: settingsDraft.dockingSetupMessage,
        admetSetupMessage: settingsDraft.admetSetupMessage,
      });
      setSettingsDraft(updated);
      onStatusMessage?.('Research & Drug Lab global settings saved.');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to save Research & Drug Lab settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSavePrompt = async (prompt: ResearchDrugLabPromptConfig) => {
    setSavingPromptId(prompt.id);
    setError(null);
    try {
      const updated = await researchDrugLabService.updateAdminPrompt(prompt.id, {
        title: prompt.title,
        systemInstruction: prompt.systemInstruction,
        temperatureNote: prompt.temperatureNote,
        isActive: prompt.isActive,
      });
      setPromptsDraft((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      onStatusMessage?.(`Saved AI prompt for "${prompt.mode}".`);
    } catch (err: any) {
      setError(err?.message || `Failed to save prompt "${prompt.mode}".`);
    } finally {
      setSavingPromptId(null);
    }
  };

  const handleSaveDataSource = async (source: ResearchDrugLabDataSourceConfig) => {
    setSavingSourceId(source.sourceId);
    setError(null);
    try {
      const updated = await researchDrugLabService.updateAdminDataSource(source.sourceId, {
        isEnabled: source.isEnabled,
        rateLimitPerMinute: Number(source.rateLimitPerMinute) || 10,
      });
      setSourcesDraft((prev) => prev.map((s) => (s.sourceId === updated.sourceId ? updated : s)));
      onStatusMessage?.(`Updated data source "${updated.displayName}".`);
    } catch (err: any) {
      setError(err?.message || `Failed to update "${source.displayName}".`);
    } finally {
      setSavingSourceId(null);
    }
  };

  if (loading && !overview) {
    return (
      <div className="p-8 rounded-2xl bg-slate-950 border border-slate-800 text-slate-300 text-sm flex items-center gap-3">
        <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
        <span>Loading Research &amp; Drug Lab CMS...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-slate-100">
      {/* Header */}
      <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              Research Lab &amp; Drug Lab CMS
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Control module availability, daily AI/compute quotas, 7 shared assistant prompts, 13 live scientific APIs, and external compute engine links.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onNavigateToIntegrations && (
            <button
              type="button"
              onClick={onNavigateToIntegrations}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-sky-300 flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>API &amp; Integrations</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/70 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Sub-tab Strip */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'settings' as const, label: 'Settings & Quotas', icon: Sliders },
          { id: 'prompts' as const, label: `AI Prompts (${promptsDraft.length})`, icon: Bot },
          { id: 'sources' as const, label: `Data Sources & Workers (${sourcesDraft.length})`, icon: Database },
          { id: 'analytics' as const, label: 'Analytics & Audit Logs', icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SETTINGS & QUOTAS */}
      {subTab === 'settings' && settingsDraft && (
        <div className="space-y-5">
          {/* Master Feature Switches */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Module &amp; Capability Switches</h3>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums">
                Last updated: {settingsDraft.updatedAt ? new Date(settingsDraft.updatedAt).toLocaleString() : '—'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {[
                {
                  key: 'researchLabEnabled' as const,
                  label: 'Research Lab Workspace',
                  desc: 'Projects, literature, DoE, formulation, bioinformatics, stats, ELN & export.',
                },
                {
                  key: 'drugLabEnabled' as const,
                  label: 'Drug Lab Workspace',
                  desc: 'Compound explorer, targets, 17-stage discovery pipeline, SAR & DDI.',
                },
                {
                  key: 'aiAssistantEnabled' as const,
                  label: 'Shared 7-Mode AI Assistant',
                  desc: 'Gemini-powered planning, gap analysis, and target/compound explanation.',
                },
                {
                  key: 'dockingExecutionEnabled' as const,
                  label: 'Docking Worker Dispatch',
                  desc: 'Allow submitting jobs to configured external HTTPS AutoDock Vina microservice.',
                },
                {
                  key: 'admetExecutionEnabled' as const,
                  label: 'ADMET Worker Dispatch',
                  desc: 'Allow submitting jobs to configured external HTTPS ADMET microservice.',
                },
                {
                  key: 'pkpdSimulatorEnabled' as const,
                  label: 'Educational PK/PD Simulator',
                  desc: 'Interactive deterministic 1-compartment & Hill Emax teaching simulator.',
                },
              ].map((toggle) => {
                const checked = settingsDraft[toggle.key];
                return (
                  <label
                    key={toggle.key}
                    className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-3 cursor-pointer hover:border-slate-700"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{toggle.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{toggle.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, [toggle.key]: e.target.checked })
                      }
                      className="mt-1 h-4 w-4 accent-emerald-500 cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Quotas & Upload Limits */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white">Daily Quotas &amp; Upload Limits</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { key: 'dailyAiLimitFree' as const, label: 'Daily AI Limit (Free)', min: 0, max: 5000 },
                { key: 'dailyAiLimitPro' as const, label: 'Daily AI Limit (Pro)', min: 0, max: 50000 },
                { key: 'dailyComputeLimitFree' as const, label: 'Daily Compute Jobs (Free)', min: 0, max: 5000 },
                { key: 'dailyComputeLimitPro' as const, label: 'Daily Compute Jobs (Pro)', min: 0, max: 50000 },
                { key: 'maxUploadSizeMb' as const, label: 'Max Dataset Upload (MB)', min: 1, max: 100 },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-300">
                    {field.label}
                  </label>
                  <input
                    type="number"
                    min={field.min}
                    max={field.max}
                    value={settingsDraft[field.key]}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        [field.key]: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Enabled Research Project Types (12) */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Allowed Research Project Types ({settingsDraft.enabledResearchTypes.length}/
                {overview?.allResearchTypes.length || 12})
              </h3>
              <span className="text-[11px] text-slate-400">
                Controls which tracks appear in the Research Project Creation Wizard
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(overview?.allResearchTypes || []).map((type) => {
                const active = settingsDraft.enabledResearchTypes.includes(type);
                return (
                  <label
                    key={type}
                    className={`p-2.5 rounded-lg border text-xs flex items-center gap-2.5 cursor-pointer transition ${
                      active
                        ? 'bg-emerald-950/30 border-emerald-700/60 text-emerald-100'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => handleToggleProjectType(type)}
                      className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
                    />
                    <span className="truncate">{type}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* External Worker Setup Instructions */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Setup Notices When External Microservices Are Unconfigured
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Docking Engine Setup Instructions
                </label>
                <textarea
                  rows={3}
                  value={settingsDraft.dockingSetupMessage}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, dockingSetupMessage: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-300">
                  ADMET Engine Setup Instructions
                </label>
                <textarea
                  rows={3}
                  value={settingsDraft.admetSetupMessage}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, admetSetupMessage: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'Saving Settings...' : 'Save Global Settings'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI PROMPTS (7 MODES) */}
      {subTab === 'prompts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {promptsDraft.map((prompt) => (
            <div
              key={prompt.id}
              className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    {prompt.mode}
                  </div>
                  <input
                    type="text"
                    value={prompt.title}
                    onChange={(e) =>
                      setPromptsDraft((prev) =>
                        prev.map((p) => (p.id === prompt.id ? { ...p, title: e.target.value } : p))
                      )
                    }
                    className="mt-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white w-full sm:w-72"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prompt.isActive}
                    onChange={(e) =>
                      setPromptsDraft((prev) =>
                        prev.map((p) =>
                          p.id === prompt.id ? { ...p, isActive: e.target.checked } : p
                        )
                      )
                    }
                    className="h-4 w-4 accent-emerald-500"
                  />
                  <span>Active</span>
                </label>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-400">
                  System Instruction
                </label>
                <textarea
                  rows={4}
                  value={prompt.systemInstruction}
                  onChange={(e) =>
                    setPromptsDraft((prev) =>
                      prev.map((p) =>
                        p.id === prompt.id ? { ...p, systemInstruction: e.target.value } : p
                      )
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <input
                  type="text"
                  value={prompt.temperatureNote}
                  placeholder="Temperature / rigor note"
                  onChange={(e) =>
                    setPromptsDraft((prev) =>
                      prev.map((p) =>
                        p.id === prompt.id ? { ...p, temperatureNote: e.target.value } : p
                      )
                    )
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300"
                />
                <button
                  type="button"
                  onClick={() => handleSavePrompt(prompt)}
                  disabled={savingPromptId === prompt.id}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingPromptId === prompt.id ? 'Saving...' : 'Save Prompt'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: DATA SOURCES & EXTERNAL COMPUTE WORKERS */}
      {subTab === 'sources' && (
        <div className="space-y-5">
          {/* External Compute Engines Read-Only Health Cards */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-bold text-white">
                  External Computational &amp; AI Services Status
                </h3>
              </div>
              {onNavigateToIntegrations && (
                <button
                  type="button"
                  onClick={onNavigateToIntegrations}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Configure Endpoints &amp; Keys</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Gemini Scientific AI</span>
                  <span
                    className={
                      overview?.externalEngines.geminiEnabled
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }
                  >
                    {overview?.externalEngines.geminiEnabled ? 'Configured' : 'Key Missing'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Powers gap inference, hypothesis feedback, and shared 7-mode lab assistant.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Molecular Docking Engine</span>
                  <span
                    className={
                      overview?.externalEngines.dockingEnabled &&
                      overview?.externalEngines.dockingEndpoint
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }
                  >
                    {overview?.externalEngines.dockingEnabled &&
                    overview?.externalEngines.dockingEndpoint
                      ? 'Connected'
                      : 'Configuration Required'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono truncate">
                  {overview?.externalEngines.dockingEndpoint || 'No HTTPS AutoDock Vina worker URL set'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>ADMET Prediction Engine</span>
                  <span
                    className={
                      overview?.externalEngines.admetEnabled &&
                      overview?.externalEngines.admetEndpoint
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }
                  >
                    {overview?.externalEngines.admetEnabled &&
                    overview?.externalEngines.admetEndpoint
                      ? 'Connected'
                      : 'Configuration Required'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono truncate">
                  {overview?.externalEngines.admetEndpoint || 'No HTTPS ADMET microservice URL set'}
                </p>
              </div>
            </div>
          </div>

          {/* 13 Scientific Data Sources Table */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Scientific Literature, Chemistry, Biology &amp; Clinical Sources ({sourcesDraft.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Source</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Base Endpoint</th>
                    <th className="py-2.5 px-3">Rate Limit / min</th>
                    <th className="py-2.5 px-3">Enabled</th>
                    <th className="py-2.5 pl-3 text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {sourcesDraft.map((src) => (
                    <tr key={src.sourceId} className="hover:bg-slate-900/50">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-white">{src.displayName}</div>
                        <div className="text-[11px] text-slate-400">{src.attributionNotice}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{src.category}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400 max-w-xs truncate">
                        {src.baseUrl}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={1}
                          max={600}
                          value={src.rateLimitPerMinute}
                          onChange={(e) =>
                            setSourcesDraft((prev) =>
                              prev.map((s) =>
                                s.sourceId === src.sourceId
                                  ? { ...s, rateLimitPerMinute: Number(e.target.value) }
                                  : s
                              )
                            )
                          }
                          className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={src.isEnabled}
                          onChange={(e) =>
                            setSourcesDraft((prev) =>
                              prev.map((s) =>
                                s.sourceId === src.sourceId ? { ...s, isEnabled: e.target.checked } : s
                              )
                            )
                          }
                          className="h-4 w-4 accent-emerald-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveDataSource(src)}
                          disabled={savingSourceId === src.sourceId}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer transition"
                        >
                          {savingSourceId === src.sourceId ? '...' : 'Update'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANALYTICS & AUDIT LOGS */}
      {subTab === 'analytics' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Research Projects', value: overview.analytics.totalProjects },
              { label: 'ELN Entries', value: overview.analytics.totalNotebooks },
              { label: 'Formulation Batches', value: overview.analytics.totalFormulations },
              { label: 'Uploaded Datasets', value: overview.analytics.totalDatasets },
              { label: 'Discovery Pipelines', value: overview.analytics.totalPipelines },
              { label: 'Computational Jobs', value: overview.analytics.totalJobs },
              { label: 'AI Assistant Calls', value: overview.analytics.aiRequestsCount },
              { label: 'Worker Config/Errors', value: overview.analytics.recentErrorsCount },
            ].map((stat) => (
              <div
                key={stat.label}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1"
              >
                <div className="text-[11px] text-slate-400">{stat.label}</div>
                <div className="text-xl font-bold text-white tabular-nums">{stat.value}</div>
              </div>
            ))}
          </div>

          {/* Jobs By Status */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-white">Computational Job Status Distribution</h3>
            {Object.keys(overview.analytics.jobsByStatus || {}).length === 0 ? (
              <p className="text-xs text-slate-400">No computational jobs have been dispatched yet.</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {Object.entries(overview.analytics.jobsByStatus).map(([status, count]) => (
                  <div
                    key={status}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-slate-300">{status}:</span>
                    <strong className="text-white tabular-nums">{count}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Logs */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                Research &amp; Drug Lab Admin Audit Trail ({overview.auditLogs.length})
              </h3>
            </div>
            {overview.auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400">No administrative changes logged yet.</p>
            ) : (
              <div className="max-h-96 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3">Timestamp</th>
                      <th className="py-2 px-3">Actor</th>
                      <th className="py-2 px-3">Section</th>
                      <th className="py-2 px-3">Action</th>
                      <th className="py-2 pl-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {overview.auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-900/50">
                        <td className="py-2 pr-3 text-slate-400 whitespace-nowrap tabular-nums">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="py-2 px-3 text-slate-200 font-mono text-[11px]">
                          {log.actorEmail}
                        </td>
                        <td className="py-2 px-3 text-emerald-300">{log.section}</td>
                        <td className="py-2 px-3 text-white font-semibold">{log.action}</td>
                        <td className="py-2 pl-3 text-slate-300">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  FileCode2,
  Sliders,
  LayoutTemplate,
  Plus,
  Save,
  RotateCcw,
  Play,
  Trash2,
  History,
  RefreshCw,
  Key,
  CheckCircle2,
  AlertTriangle,
  Power,
} from 'lucide-react';
import { aiPhase3Client } from '../../../services/aiPhase3Client';
import type {
  AIConfigurationDoc,
  AIFeatureKey,
  AIModelConfig,
  AIPromptTemplateDoc,
  AIPromptVersionDoc,
  OutputTemplateDoc,
  ThinkingLevelOption,
} from '../../../types/firebasePhase1';

const ALL_FEATURES: Array<{ key: AIFeatureKey; label: string }> = [
  { key: 'paper_summarization', label: 'Paper Summarization' },
  { key: 'evidence_extraction', label: 'Evidence Extraction' },
  { key: 'literature_review', label: 'Literature Review' },
  { key: 'gap_analysis', label: 'Research Gap Analysis' },
  { key: 'research_question_generation', label: 'Research Questions' },
  { key: 'paper_comparison', label: 'Multi-Paper Comparison' },
  { key: 'paper_qa', label: 'Paper Q&A Assistant' },
  { key: 'pharmacy_notes', label: 'Pharmacy Notes' },
  { key: 'mcq_generation', label: 'MCQ Assessment Builder' },
  { key: 'tutorial_generation', label: 'Step-by-Step Tutorials' },
  { key: 'article_generation', label: 'Research Articles' },
  { key: 'topic_explanation', label: 'Topic & Drug Explanations' },
  { key: 'diagram_specification', label: 'Mechanism Diagrams' },
];

interface AdminAIControlCenterProps {
  onStatusMessage?: (msg: string) => void;
  onNavigateToIntegrations?: () => void;
}

type ControlSubTab = 'models' | 'prompts' | 'templates' | 'policies';

export const AdminAIControlCenter: React.FC<AdminAIControlCenterProps> = ({
  onStatusMessage,
  onNavigateToIntegrations,
}) => {
  const [subTab, setSubTab] = useState<ControlSubTab>('models');
  const [config, setConfig] = useState<AIConfigurationDoc | null>(null);
  const [prompts, setPrompts] = useState<AIPromptTemplateDoc[]>([]);
  const [outputTemplates, setOutputTemplates] = useState<OutputTemplateDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // New model modal state
  const [showAddModel, setShowAddModel] = useState(false);
  const [newModel, setNewModel] = useState<Partial<AIModelConfig>>({
    modelId: '',
    displayName: '',
    role: 'custom',
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    maxOutputTokensCap: 65536,
    inputCostPerMillionUsd: 0.2,
    outputCostPerMillionUsd: 0.8,
  });

  // Prompt state
  const [promptFeatureFilter, setPromptFeatureFilter] = useState<string>('all');
  const [selectedPrompt, setSelectedPrompt] = useState<AIPromptTemplateDoc | null>(null);
  const [promptVersions, setPromptVersions] = useState<AIPromptVersionDoc[]>([]);
  const [showCreatePrompt, setShowCreatePrompt] = useState(false);
  const [newPromptForm, setNewPromptForm] = useState({
    name: '',
    featureKey: 'paper_summarization' as AIFeatureKey,
    description: '',
    systemInstruction: '',
    userPromptTemplate: '',
    outputFormat: 'structured_json' as 'structured_json' | 'markdown' | 'plain_text',
    modelOverride: '',
    isDefaultForFeature: false,
  });
  const [sandboxVars, setSandboxVars] = useState('{"title":"Liposomal Amphotericin B Pharmacokinetics","topic":"Antifungal Nanocarriers","abstract":"Liposomal formulations reduce nephrotoxicity while preserving systemic fungicidal efficacy."}');
  const [sandboxResult, setSandboxResult] = useState<{
    output: string;
    executedModel: string;
    fallbackUsed: boolean;
    latencyMs: number;
    totalTokens: number;
  } | null>(null);
  const [testingPrompt, setTestingPrompt] = useState(false);

  // Output template state
  const [editingTpl, setEditingTpl] = useState<Partial<OutputTemplateDoc> | null>(null);
  const [tplSectionsJson, setTplSectionsJson] = useState('[]');

  // Comma-separated list buffers for Content Defaults
  const [langsInput, setLangsInput] = useState('');
  const [eduInput, setEduInput] = useState('');
  const [catInput, setCatInput] = useState('');

  const notify = (msg: string) => {
    setBanner(msg);
    onStatusMessage?.(msg);
    setTimeout(() => setBanner(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfg, prList, outList] = await Promise.all([
        aiPhase3Client.getConfiguration(),
        aiPhase3Client.listPrompts(),
        aiPhase3Client.listOutputTemplates(),
      ]);
      setConfig(cfg);
      setPrompts(prList);
      setOutputTemplates(outList);
      setLangsInput(cfg.contentDefaults.supportedLanguages.join(', '));
      setEduInput(cfg.contentDefaults.educationLevels.join(', '));
      setCatInput(cfg.contentDefaults.researchCategories.join(', '));
      if (!selectedPrompt && prList.length > 0) {
        setSelectedPrompt(prList[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI Control Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedPrompt?.promptId) {
      setPromptVersions([]);
      return;
    }
    aiPhase3Client
      .getPromptVersions(selectedPrompt.promptId)
      .then(setPromptVersions)
      .catch(() => setPromptVersions([]));
  }, [selectedPrompt?.promptId]);

  const handleSaveConfig = async (updates: Partial<AIConfigurationDoc>, message = 'AI configuration saved.') => {
    setSaving(true);
    setError(null);
    try {
      const next = await aiPhase3Client.updateConfiguration(updates);
      setConfig(next);
      notify(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveModelRouting = async () => {
    if (!config) return;
    setSaving(true);
    setError(null);
    try {
      const next = await aiPhase3Client.setModelRouting({
        activeModel: config.activeModel,
        fallbackModel: config.fallbackModel,
        fallbackChain: config.fallbackChain,
        featureModels: config.featureModels,
      });
      setConfig(next);
      notify('Default, fallback, and per-feature model routing updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save model routing.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModel.modelId?.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const next = await aiPhase3Client.upsertModel({
        ...newModel,
        modelId: newModel.modelId.trim(),
        isEnabled: true,
      });
      setConfig(next);
      setShowAddModel(false);
      setNewModel({ modelId: '', displayName: '', role: 'custom', supportsTemperature: false, supportsThinkingLevel: true });
      notify('Gemini model added to registry.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add model.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSelectedPrompt = async (changeNote: string) => {
    if (!selectedPrompt) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await aiPhase3Client.updatePrompt(selectedPrompt.promptId, {
        name: selectedPrompt.name,
        description: selectedPrompt.description,
        systemInstruction: selectedPrompt.systemInstruction,
        userPromptTemplate: selectedPrompt.userPromptTemplate,
        outputFormat: selectedPrompt.outputFormat,
        modelOverride: selectedPrompt.modelOverride || null,
        isActive: selectedPrompt.isActive,
        isDefaultForFeature: selectedPrompt.isDefaultForFeature,
        changeNote,
      });
      setSelectedPrompt(updated);
      setPrompts((prev) => prev.map((p) => (p.promptId === updated.promptId ? updated : p)));
      const vers = await aiPhase3Client.getPromptVersions(updated.promptId);
      setPromptVersions(vers);
      notify(`Prompt updated to v${updated.currentVersion}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save prompt.');
    } finally {
      setSaving(false);
    }
  };

  const handleRollbackPrompt = async (versionNumber: number) => {
    if (!selectedPrompt) return;
    setSaving(true);
    setError(null);
    try {
      const restored = await aiPhase3Client.rollbackPromptVersion(selectedPrompt.promptId, versionNumber);
      setSelectedPrompt(restored);
      setPrompts((prev) => prev.map((p) => (p.promptId === restored.promptId ? restored : p)));
      const vers = await aiPhase3Client.getPromptVersions(restored.promptId);
      setPromptVersions(vers);
      notify(`Rolled back prompt to snapshot v${versionNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rollback prompt.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await aiPhase3Client.createPrompt({
        ...newPromptForm,
        modelOverride: newPromptForm.modelOverride || null,
      });
      setPrompts((prev) => [created, ...prev]);
      setSelectedPrompt(created);
      setShowCreatePrompt(false);
      notify(`Prompt '${created.name}' created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create prompt.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrompt = async () => {
    if (!selectedPrompt) return;
    setTestingPrompt(true);
    setError(null);
    setSandboxResult(null);
    try {
      let parsedVars: Record<string, string> = {};
      try {
        parsedVars = JSON.parse(sandboxVars);
      } catch {
        throw new Error('Sandbox test variables must be valid JSON.');
      }
      const res = await aiPhase3Client.testPrompt({
        featureKey: selectedPrompt.featureKey as AIFeatureKey,
        systemInstruction: selectedPrompt.systemInstruction,
        userPromptTemplate: selectedPrompt.userPromptTemplate,
        variables: parsedVars,
        modelOverride: selectedPrompt.modelOverride || undefined,
        expectJson: selectedPrompt.outputFormat === 'structured_json',
      });
      setSandboxResult({
        output: res.output,
        executedModel: res.executedModel,
        fallbackUsed: res.fallbackUsed,
        latencyMs: res.latencyMs,
        totalTokens: res.tokenUsage?.totalTokens || 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt sandbox test failed.');
    } finally {
      setTestingPrompt(false);
    }
  };

  const handleSaveOutputTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTpl?.name || !editingTpl?.featureKey) return;
    setSaving(true);
    setError(null);
    try {
      let sections = editingTpl.sections || [];
      try {
        sections = JSON.parse(tplSectionsJson);
      } catch {
        throw new Error('Template sections must be valid JSON array.');
      }
      const saved = await aiPhase3Client.upsertOutputTemplate({
        ...editingTpl,
        name: editingTpl.name,
        featureKey: editingTpl.featureKey,
        sections,
      });
      setOutputTemplates((prev) => {
        const idx = prev.findIndex((t) => t.templateId === saved.templateId);
        return idx >= 0 ? prev.map((t) => (t.templateId === saved.templateId ? saved : t)) : [saved, ...prev];
      });
      setEditingTpl(null);
      notify(`Output template '${saved.name}' saved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save output template.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return (
      <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 text-sm flex items-center gap-3">
        <RefreshCw className="w-4 h-4 animate-spin text-teal-400" />
        <span>Loading AI Control Center configuration...</span>
      </div>
    );
  }

  const filteredPrompts =
    promptFeatureFilter === 'all'
      ? prompts
      : prompts.filter((p) => p.featureKey === promptFeatureFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-400 flex items-center gap-2 mb-1">
            <span>AI Management</span>
            <span aria-hidden="true">/</span>
            <span className="text-teal-400 font-medium">Configuration & Prompt Control</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">v{config.version}</span>
          </div>
          <h2 className="text-lg font-bold text-white">Gemini AI Control Center</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage active Gemini models, fallback chains, prompts, output templates, generation parameters, and automation policies without touching source code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSaveConfig({ aiEnabled: !config.aiEnabled }, config.aiEnabled ? 'AI Engine paused globally.' : 'AI Engine enabled globally.')}
            disabled={saving}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              config.aiEnabled
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-rose-950/60 border-rose-700 text-rose-300 hover:bg-rose-900/60'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{config.aiEnabled ? 'AI Engine Active' : 'AI Engine Paused'}</span>
          </button>

          {onNavigateToIntegrations && (
            <button
              type="button"
              onClick={onNavigateToIntegrations}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span>Gemini API Key</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload</span>
          </button>
        </div>
      </div>

      {banner && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/70 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-700/70 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl w-fit">
        {(
          [
            { id: 'models', label: 'Models & Routing', icon: Cpu },
            { id: 'prompts', label: 'Prompts & Sandbox', icon: FileCode2 },
            { id: 'templates', label: 'Output Templates', icon: LayoutTemplate },
            { id: 'policies', label: 'Parameters, Defaults & Policies', icon: Sliders },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                active ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MODELS & ROUTING */}
      {subTab === 'models' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Active Default & Fallback Routing</h3>
                <p className="text-xs text-slate-400">
                  Fallback activates automatically if the primary model fails or times out.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModel(true)}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Model</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveModelRouting}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Routing</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Active Default Model</span>
                <select
                  value={config.activeModel}
                  onChange={(e) => setConfig({ ...config, activeModel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {config.models.filter((m) => m.isEnabled).map((m) => (
                    <option key={m.modelId} value={m.modelId}>
                      {m.displayName} ({m.modelId})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Primary Fallback Model</span>
                <select
                  value={config.fallbackModel}
                  onChange={(e) => setConfig({ ...config, fallbackModel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {config.models.filter((m) => m.isEnabled).map((m) => (
                    <option key={m.modelId} value={m.modelId}>
                      {m.displayName} ({m.modelId})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Fallback Chain (comma-separated)</span>
                <input
                  type="text"
                  value={(config.fallbackChain || []).join(', ')}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      fallbackChain: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </label>
            </div>
          </div>

          {/* Per-Feature Model & Toggle Matrix */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Per-Feature Model Mapping & Feature Toggles</h3>
                <p className="text-xs text-slate-400">
                  Assign tailored models and enable or pause individual AI capabilities.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleSaveConfig(
                    { featureModels: config.featureModels, enabledFeatures: config.enabledFeatures },
                    'Feature model mapping & switches saved.'
                  )
                }
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Feature Matrix</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">AI Feature</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 pl-4 font-medium">Assigned Gemini Model</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ALL_FEATURES.map((f) => {
                    const enabled = config.enabledFeatures?.[f.key] !== false;
                    const assigned = config.featureModels?.[f.key] || config.activeModel;
                    return (
                      <tr key={f.key} className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-white">{f.label}</div>
                          <div className="text-[11px] font-mono text-slate-500">{f.key}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              setConfig({
                                ...config,
                                enabledFeatures: { ...config.enabledFeatures, [f.key]: !enabled },
                              })
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                              enabled
                                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                                : 'bg-slate-950 border-slate-700 text-slate-400'
                            }`}
                          >
                            {enabled ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>
                        <td className="py-2.5 pl-4">
                          <select
                            value={assigned}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                featureModels: { ...config.featureModels, [f.key]: e.target.value },
                              })
                            }
                            className="w-full max-w-xs px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                          >
                            {config.models.filter((m) => m.isEnabled).map((m) => (
                              <option key={m.modelId} value={m.modelId}>
                                {m.displayName} ({m.modelId})
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Registered Models Capability Registry */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Model Capabilities & Registry</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Model</th>
                    <th className="py-2 px-3 font-medium">Role</th>
                    <th className="py-2 px-3 font-medium">Capabilities</th>
                    <th className="py-2 px-3 font-medium text-right">Max Output</th>
                    <th className="py-2 pl-3 font-medium text-right">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {config.models.map((m) => (
                    <tr key={m.modelId}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-white">{m.displayName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{m.modelId}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{m.role}</td>
                      <td className="py-2.5 px-3 text-slate-400">
                        {m.supportsThinkingLevel ? 'ThinkingLevel' : 'Standard'} ·{' '}
                        {m.supportsTemperature ? 'Temp/TopP' : 'Fixed Sampling'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                        {m.maxOutputTokensCap.toLocaleString()}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = await aiPhase3Client.upsertModel({
                              modelId: m.modelId,
                              isEnabled: !m.isEnabled,
                            });
                            setConfig(updated);
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            m.isEnabled
                              ? 'bg-teal-950/60 text-teal-300 border border-teal-700'
                              : 'bg-slate-950 text-slate-500 border border-slate-800'
                          }`}
                        >
                          {m.isEnabled ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {showAddModel && (
            <form
              onSubmit={handleAddModel}
              className="bg-slate-900 border border-teal-700/60 rounded-2xl p-5 space-y-4"
            >
              <h4 className="text-sm font-bold text-white">Register Custom / New Gemini Model</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Model ID (e.g. gemini-4-helium)"
                  value={newModel.modelId || ''}
                  onChange={(e) => setNewModel({ ...newModel, modelId: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                />
                <input
                  required
                  placeholder="Display Name"
                  value={newModel.displayName || ''}
                  onChange={(e) => setNewModel({ ...newModel, displayName: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <select
                  value={newModel.role || 'custom'}
                  onChange={(e) => setNewModel({ ...newModel, role: e.target.value as AIModelConfig['role'] })}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="default">Default</option>
                  <option value="fast">Fast</option>
                  <option value="reasoning">Reasoning</option>
                  <option value="deep_analysis">Deep Analysis</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(newModel.supportsTemperature)}
                    onChange={(e) =>
                      setNewModel({
                        ...newModel,
                        supportsTemperature: e.target.checked,
                        supportsTopP: e.target.checked,
                        supportsTopK: e.target.checked,
                      })
                    }
                  />
                  <span>Supports temperature / topP / topK (Gemini 3.x / non-4)</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(newModel.supportsThinkingLevel)}
                    onChange={(e) => setNewModel({ ...newModel, supportsThinkingLevel: e.target.checked })}
                  />
                  <span>Supports ThinkingLevel (Gemini 4)</span>
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModel(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded-lg bg-teal-600 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Model
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: PROMPTS & SANDBOX */}
      {subTab === 'prompts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Prompt List Sidebar */}
          <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Prompt Library ({filteredPrompts.length})</h3>
              <button
                type="button"
                onClick={() => setShowCreatePrompt(true)}
                className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Prompt</span>
              </button>
            </div>

            <select
              value={promptFeatureFilter}
              onChange={(e) => setPromptFeatureFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="all">All Features ({prompts.length})</option>
              {ALL_FEATURES.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>

            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredPrompts.map((p) => {
                const active = selectedPrompt?.promptId === p.promptId;
                return (
                  <button
                    key={p.promptId}
                    type="button"
                    onClick={() => {
                      setSelectedPrompt(p);
                      setSandboxResult(null);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'bg-teal-950/50 border-teal-600 text-white'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className="truncate">{p.name}</span>
                      <span className="font-mono text-[11px] text-teal-400">v{p.currentVersion}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {p.featureKey} · {p.isDefaultForFeature ? 'Default' : 'Custom'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prompt Editor & Sandbox */}
          <div className="lg:col-span-8 space-y-5">
            {showCreatePrompt && (
              <form
                onSubmit={handleCreatePrompt}
                className="bg-slate-900 border border-teal-700/70 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">Create Custom Prompt Template</h4>
                  <button
                    type="button"
                    onClick={() => setShowCreatePrompt(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Prompt Name"
                    value={newPromptForm.name}
                    onChange={(e) => setNewPromptForm({ ...newPromptForm, name: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <select
                    value={newPromptForm.featureKey}
                    onChange={(e) =>
                      setNewPromptForm({ ...newPromptForm, featureKey: e.target.value as AIFeatureKey })
                    }
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    {ALL_FEATURES.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  placeholder="System Instruction..."
                  value={newPromptForm.systemInstruction}
                  onChange={(e) => setNewPromptForm({ ...newPromptForm, systemInstruction: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                />
                <textarea
                  required
                  rows={4}
                  placeholder="User Prompt Template using {{topic}}, {{title}}, {{abstract}}..."
                  value={newPromptForm.userPromptTemplate}
                  onChange={(e) => setNewPromptForm({ ...newPromptForm, userPromptTemplate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-teal-600 text-xs font-semibold text-white cursor-pointer"
                  >
                    Create Prompt
                  </button>
                </div>
              </form>
            )}

            {selectedPrompt && (
              <>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {selectedPrompt.name} · v{selectedPrompt.currentVersion}
                      </h4>
                      <p className="text-xs text-slate-400">
                        Variables: {(selectedPrompt.variables || []).map((v) => `{{${v}}}`).join(', ') || 'Custom placeholders'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!selectedPrompt.isDefaultForFeature && (
                        <button
                          type="button"
                          onClick={async () => {
                            await aiPhase3Client.deletePrompt(selectedPrompt.promptId);
                            const remaining = prompts.filter((p) => p.promptId !== selectedPrompt.promptId);
                            setPrompts(remaining);
                            setSelectedPrompt(remaining[0] || null);
                            notify('Custom prompt deleted.');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveSelectedPrompt('Updated via AI Control Center')}
                        disabled={saving}
                        className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save New Version</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Prompt Name</span>
                      <input
                        value={selectedPrompt.name}
                        onChange={(e) => setSelectedPrompt({ ...selectedPrompt, name: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Output Format</span>
                      <select
                        value={selectedPrompt.outputFormat}
                        onChange={(e) =>
                          setSelectedPrompt({
                            ...selectedPrompt,
                            outputFormat: e.target.value as AIPromptTemplateDoc['outputFormat'],
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                      >
                        <option value="structured_json">Structured JSON</option>
                        <option value="markdown">Markdown</option>
                        <option value="plain_text">Plain Text</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Model Override (optional)</span>
                      <select
                        value={selectedPrompt.modelOverride || ''}
                        onChange={(e) =>
                          setSelectedPrompt({ ...selectedPrompt, modelOverride: e.target.value || null })
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                      >
                        <option value="">Use Feature / Global Default</option>
                        {config.models.filter((m) => m.isEnabled).map((m) => (
                          <option key={m.modelId} value={m.modelId}>
                            {m.displayName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">System Instruction</span>
                    <textarea
                      rows={4}
                      value={selectedPrompt.systemInstruction}
                      onChange={(e) =>
                        setSelectedPrompt({ ...selectedPrompt, systemInstruction: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">User Prompt Template</span>
                    <textarea
                      rows={6}
                      value={selectedPrompt.userPromptTemplate}
                      onChange={(e) =>
                        setSelectedPrompt({ ...selectedPrompt, userPromptTemplate: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedPrompt.isActive}
                        onChange={(e) => setSelectedPrompt({ ...selectedPrompt, isActive: e.target.checked })}
                      />
                      <span>Active</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedPrompt.isDefaultForFeature}
                        onChange={(e) =>
                          setSelectedPrompt({ ...selectedPrompt, isDefaultForFeature: e.target.checked })
                        }
                      />
                      <span>Set as Default Prompt for {selectedPrompt.featureKey}</span>
                    </label>
                  </div>
                </div>

                {/* Live Prompt Sandbox */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white">Live Prompt Test Sandbox</h4>
                      <p className="text-xs text-slate-400">
                        Execute this prompt directly against the active backend Gemini provider with sample JSON variables.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleTestPrompt}
                      disabled={testingPrompt}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{testingPrompt ? 'Executing...' : 'Run Test'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={sandboxVars}
                    onChange={(e) => setSandboxVars(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
                  />
                  {sandboxResult && (
                    <div className="space-y-2">
                      <div className="text-xs text-teal-300 font-mono tabular-nums">
                        Executed: {sandboxResult.executedModel} · Fallback: {sandboxResult.fallbackUsed ? 'Yes' : 'No'} ·{' '}
                        {sandboxResult.latencyMs}ms · {sandboxResult.totalTokens} tokens
                      </div>
                      <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 overflow-x-auto max-h-64">
                        {sandboxResult.output}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Version History & Rollback */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <History className="w-4 h-4 text-teal-400" />
                    <span>Prompt Version History ({promptVersions.length})</span>
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {promptVersions.map((ver) => (
                      <div
                        key={ver.versionId}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            v{ver.versionNumber} · {ver.changeNote}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            By {ver.changedBy} · {new Date(ver.createdAt).toLocaleString()}
                          </div>
                        </div>
                        {ver.versionNumber !== selectedPrompt.currentVersion && (
                          <button
                            type="button"
                            onClick={() => handleRollbackPrompt(ver.versionNumber)}
                            disabled={saving}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Rollback</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: OUTPUT TEMPLATES */}
      {subTab === 'templates' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Structured Output Templates ({outputTemplates.length})</h3>
                <p className="text-xs text-slate-400">
                  Define required headings and schema formatting injected into AI generation pipelines.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const defaultSecs = [
                    { key: 'overview', label: 'Clinical Overview', required: true, description: 'Concise mechanism and role' },
                    { key: 'key_points', label: 'Key Pearls', required: true, description: 'High-yield bullet takeaways' },
                  ];
                  setEditingTpl({
                    name: '',
                    featureKey: 'pharmacy_notes',
                    description: '',
                    format: 'structured_json',
                    formattingInstructions: '',
                    isDefault: false,
                    isActive: true,
                    sections: defaultSecs,
                  });
                  setTplSectionsJson(JSON.stringify(defaultSecs, null, 2));
                }}
                className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Output Template</span>
              </button>
            </div>

            {editingTpl && (
              <form onSubmit={handleSaveOutputTemplate} className="p-4 rounded-xl bg-slate-950 border border-teal-700/70 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    required
                    placeholder="Template Name"
                    value={editingTpl.name || ''}
                    onChange={(e) => setEditingTpl({ ...editingTpl, name: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                  />
                  <select
                    value={editingTpl.featureKey || 'pharmacy_notes'}
                    onChange={(e) => setEditingTpl({ ...editingTpl, featureKey: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                  >
                    {ALL_FEATURES.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={editingTpl.format || 'structured_json'}
                    onChange={(e) =>
                      setEditingTpl({ ...editingTpl, format: e.target.value as 'structured_json' | 'markdown' })
                    }
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                  >
                    <option value="structured_json">Structured JSON</option>
                    <option value="markdown">Markdown</option>
                  </select>
                </div>
                <input
                  placeholder="Formatting Instructions"
                  value={editingTpl.formattingInstructions || ''}
                  onChange={(e) => setEditingTpl({ ...editingTpl, formattingInstructions: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                />
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Sections JSON Schema</span>
                  <textarea
                    rows={5}
                    value={tplSectionsJson}
                    onChange={(e) => setTplSectionsJson(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200"
                  />
                </label>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(editingTpl.isDefault)}
                      onChange={(e) => setEditingTpl({ ...editingTpl, isDefault: e.target.checked })}
                    />
                    <span>Default Template for Feature</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingTpl(null)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-1.5 rounded-lg bg-teal-600 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save Template
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {outputTemplates.map((tpl) => (
                <div key={tpl.templateId} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">{tpl.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {tpl.featureKey} · {tpl.format} {tpl.isDefault ? '· Default' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTpl(tpl);
                          setTplSectionsJson(JSON.stringify(tpl.sections || [], null, 2));
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await aiPhase3Client.deleteOutputTemplate(tpl.templateId);
                          setOutputTemplates((prev) => prev.filter((x) => x.templateId !== tpl.templateId));
                          notify('Output template removed.');
                        }}
                        className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900/60 text-xs text-rose-300 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Sections: {(tpl.sections || []).map((s) => s.label).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PARAMETERS, DEFAULTS, POLICIES & SCHEDULES */}
      {subTab === 'policies' && (
        <div className="space-y-5">
          {/* Generation Parameters */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Model Generation Parameters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Temperature (Gemini 3.x)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1.5"
                  value={config.parameters.temperature}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      parameters: { ...config.parameters, temperature: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Max Output Tokens</span>
                <input
                  type="number"
                  min="256"
                  max="65536"
                  step="256"
                  value={config.parameters.maxOutputTokens}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      parameters: { ...config.parameters, maxOutputTokens: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Gemini 4 ThinkingLevel</span>
                <select
                  value={config.parameters.thinkingLevel}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      parameters: { ...config.parameters, thinkingLevel: e.target.value as ThinkingLevelOption },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="MINIMAL">MINIMAL</option>
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Max Retries & Timeout (ms)</span>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    max="4"
                    value={config.parameters.maxRetries}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        parameters: { ...config.parameters, maxRetries: Number(e.target.value) },
                      })
                    }
                    className="w-20 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                  />
                  <input
                    type="number"
                    min="5000"
                    max="240000"
                    step="1000"
                    value={config.parameters.requestTimeoutMs}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        parameters: { ...config.parameters, requestTimeoutMs: Number(e.target.value) },
                      })
                    }
                    className="flex-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Content Taxonomy, Writing Style, Language & Limits */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Content Taxonomy, Languages & Limits</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Default Writing Style</span>
                <select
                  value={config.contentDefaults.defaultWritingStyle}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      contentDefaults: { ...config.contentDefaults, defaultWritingStyle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="academic">Academic</option>
                  <option value="concise">Concise</option>
                  <option value="detailed">Detailed</option>
                  <option value="clinical">Clinical</option>
                  <option value="exam-oriented">Exam-Oriented</option>
                  <option value="beginner-friendly">Beginner-Friendly</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Default Citation Style</span>
                <select
                  value={config.contentDefaults.defaultCitationStyle}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      contentDefaults: {
                        ...config.contentDefaults,
                        defaultCitationStyle: e.target.value as 'Vancouver' | 'APA' | 'AMA' | 'IEEE',
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="Vancouver">Vancouver</option>
                  <option value="APA">APA</option>
                  <option value="AMA">AMA</option>
                  <option value="IEEE">IEEE</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Max Papers Per Batch</span>
                <input
                  type="number"
                  min="1"
                  max="25"
                  value={config.contentDefaults.maxPapersPerBatch}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      contentDefaults: { ...config.contentDefaults, maxPapersPerBatch: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Supported Languages (comma-separated)</span>
                <input
                  value={langsInput}
                  onChange={(e) => setLangsInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Education Levels</span>
                <input
                  value={eduInput}
                  onChange={(e) => setEduInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Research Categories</span>
                <input
                  value={catInput}
                  onChange={(e) => setCatInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 text-xs text-slate-300 pt-1">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.contentDefaults.requireSourceGrounding}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      contentDefaults: { ...config.contentDefaults, requireSourceGrounding: e.target.checked },
                    })
                  }
                />
                <span>Enforce Source Citation Verification</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.contentDefaults.allowAbstractOnlyAnalysis}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      contentDefaults: { ...config.contentDefaults, allowAbstractOnlyAnalysis: e.target.checked },
                    })
                  }
                />
                <span>Allow Abstract-Only Analysis (with transparent basis labeling)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.contentDefaults.enableDiagramSpecification}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      contentDefaults: { ...config.contentDefaults, enableDiagramSpecification: e.target.checked },
                    })
                  }
                />
                <span>Enable Structured Mechanism Diagrams</span>
              </label>
            </div>
          </div>

          {/* Review Governance & Automation Schedules */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Review Governance & Automation Policies</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-300">
              {(
                [
                  ['requireManualReviewBeforePublish', 'Require Manual Admin Approval Before Publish'],
                  ['autoPublishGeneratedNotes', 'Auto-Publish Generated Notes (if manual review off)'],
                  ['autoPublishMcqs', 'Auto-Publish Generated MCQs (if manual review off)'],
                  ['autoPublishResearchSummaries', 'Auto-Publish Paper Summaries (if manual review off)'],
                  ['enableDailyAutoGeneration', 'Daily AI Content Generation Scheduler'],
                  ['enableWeeklyResearchDigest', 'Weekly Research Digest Scheduler'],
                  ['enableWeeklyGapDetection', 'Weekly Research Gap Report Scheduler'],
                  ['enableAutoExpansionOnImport', 'Auto-Queue AI Analysis on PubMed Publish'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(config.policies[field])}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        policies: { ...config.policies, [field]: e.target.checked },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  handleSaveConfig(
                    {
                      parameters: config.parameters,
                      contentDefaults: {
                        ...config.contentDefaults,
                        supportedLanguages: langsInput.split(',').map((s) => s.trim()).filter(Boolean),
                        educationLevels: eduInput.split(',').map((s) => s.trim()).filter(Boolean),
                        researchCategories: catInput.split(',').map((s) => s.trim()).filter(Boolean),
                      },
                      policies: config.policies,
                    },
                    'Parameters, taxonomy defaults, and automation policies saved.'
                  )
                }
                className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save All Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Box,
  CheckCircle2,
  Crown,
  LayoutTemplate,
  Loader2,
  Plus,
  Presentation,
  Save,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PresentationClientService } from '../../services/presentationService';
import type {
  Presentation3DModelItem,
  PresentationAdminSettings,
  PresentationPurpose,
  PresentationTemplateConfig,
} from '../../types/presentationTypes';

interface AdminPresentationStudioManagerProps {
  onStatusMessage?: (msg: string) => void;
}

type AdminPptSubTab = 'features' | 'models-prompts' | 'templates' | '3d-library' | 'quotas' | 'analytics';

export const AdminPresentationStudioManager: React.FC<AdminPresentationStudioManagerProps> = ({
  onStatusMessage,
}) => {
  const [subTab, setSubTab] = useState<AdminPptSubTab>('features');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<PresentationAdminSettings | null>(null);
  const [templates, setTemplates] = useState<PresentationTemplateConfig[]>([]);
  const [models3D, setModels3D] = useState<Presentation3DModelItem[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New template state
  const [newTplName, setNewTplName] = useState('');
  const [newTplDesc, setNewTplDesc] = useState('');
  const [newTplPurpose, setNewTplPurpose] = useState<PresentationPurpose>('academic-lecture');
  const [newTplSlides, setNewTplSlides] = useState(10);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await PresentationClientService.adminGetOverview();
      setSettings(res.settings);
      setTemplates(res.templates);
      setModels3D(res.models3D);
      setAnalytics(res.analytics);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load PPT Studio admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSettings = async (nextSettings: PresentationAdminSettings) => {
    setSaving(true);
    try {
      const updated = await PresentationClientService.adminUpdateSettings(nextSettings);
      setSettings(updated);
      onStatusMessage?.('PPT & Slide Maker settings saved.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim()) return;
    try {
      const created = await PresentationClientService.adminUpsertTemplate({
        name: newTplName.trim(),
        description: newTplDesc.trim() || 'Academic presentation blueprint',
        purpose: newTplPurpose,
        recommendedSlideCount: newTplSlides,
        isActive: true,
      });
      setTemplates((prev) => [created, ...prev]);
      setNewTplName('');
      setNewTplDesc('');
      onStatusMessage?.(`Created template "${created.name}".`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create template.');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await PresentationClientService.adminDeleteTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      onStatusMessage?.('Template deleted.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete template.');
    }
  };

  const handleToggle3DModel = async (model: Presentation3DModelItem) => {
    try {
      const updated = await PresentationClientService.adminUpdate3DModel(model.id, {
        isEnabled: !model.isEnabled,
      });
      setModels3D((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      onStatusMessage?.(`${updated.name} ${updated.isEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update 3D model status.');
    }
  };

  if (loading || !settings) {
    return (
      <div className="p-10 flex items-center justify-center text-slate-400 text-sm gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-teal-400" /> Loading PPT &amp; Slide Maker Admin Controls...
      </div>
    );
  }

  return (
    <div className="space-y-5 text-slate-100">
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Presentation className="w-5 h-5 text-teal-400" />
            <span>PPT &amp; Slide Maker Management (AI, Animation &amp; 3D Studio)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Control presentation modes, Gemini prompts, 3D model catalog moderation, templates, membership quotas, and real usage metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleSaveSettings(settings)}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save All Changes
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-700 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'features', label: 'Features & Modes', icon: Sliders },
          { id: 'models-prompts', label: 'AI Models & Prompts', icon: Sparkles },
          { id: 'templates', label: `Templates (${templates.length})`, icon: LayoutTemplate },
          { id: '3d-library', label: `3D Model Library (${models3D.length})`, icon: Box },
          { id: 'quotas', label: 'Membership Quotas', icon: Crown },
          { id: 'analytics', label: 'Usage & Audit Logs', icon: BarChart3 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as AdminPptSubTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                subTab === t.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'features' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
            <h3 className="font-bold text-sm text-white">Studio Capabilities</h3>
            {[
              { key: 'featureEnabled', label: 'Enable PPT & Slide Maker Module' },
              { key: 'allowStaticMode', label: 'Allow Static Presentations' },
              { key: 'allowAnimatedMode', label: 'Allow Animation Studio & OOXML Transitions' },
              { key: 'allow3DMode', label: 'Allow 3D Model Studio (Three.js)' },
              { key: 'allowCustom3DUploads', label: 'Allow User 3D File Uploads (.glb/.gltf/.obj/.stl)' },
              { key: 'allowPptxImport', label: 'Allow .PPTX Import into Editable Studio' },
              { key: 'allowUrlIngestion', label: 'Allow Web URL Source Extraction' },
              { key: 'allowVideoRecording', label: 'Allow Presenter WebM Video Recording' },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between py-1 border-b border-slate-800/80 cursor-pointer">
                <span className="text-slate-300">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean((settings as any)[item.key])}
                  onChange={(e) =>
                    setSettings({ ...settings, [item.key]: e.target.checked })
                  }
                  className="accent-teal-500 w-4 h-4"
                />
              </label>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
            <h3 className="font-bold text-sm text-white">Safety & Resource Limits</h3>
            <label className="block space-y-1">
              <span className="text-slate-400">Hard Maximum Slides per Presentation</span>
              <input
                type="number"
                min={5}
                max={60}
                value={settings.maxSlidesHardLimit}
                onChange={(e) => setSettings({ ...settings, maxSlidesHardLimit: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-400">Max Upload File Size (MB)</span>
              <input
                type="number"
                min={2}
                max={100}
                value={settings.maxUploadFileSizeMb}
                onChange={(e) => setSettings({ ...settings, maxUploadFileSizeMb: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-400">Rate Limit (Requests / Minute / User)</span>
              <input
                type="number"
                min={2}
                max={60}
                value={settings.rateLimitPerMinute}
                onChange={(e) => setSettings({ ...settings, rateLimitPerMinute: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 font-mono"
              />
            </label>
          </div>
        </div>
      )}

      {subTab === 'models-prompts' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-slate-400 font-semibold">Primary Gemini Model</span>
              <input
                type="text"
                value={settings.defaultModel}
                onChange={(e) => setSettings({ ...settings, defaultModel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-400 font-semibold">Fallback Gemini Model</span>
              <input
                type="text"
                value={settings.fallbackModel}
                onChange={(e) => setSettings({ ...settings, fallbackModel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 font-mono"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-400 font-semibold">Deck Generation System Instruction</span>
            <textarea
              rows={4}
              value={settings.systemPromptTemplate}
              onChange={(e) => setSettings({ ...settings, systemPromptTemplate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-slate-400 font-semibold">AI Slide Designer Refinement Prompt</span>
            <textarea
              rows={3}
              value={settings.slideRefinePromptTemplate}
              onChange={(e) => setSettings({ ...settings, slideRefinePromptTemplate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            />
          </label>
        </div>
      )}

      {subTab === 'templates' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleCreateTemplate} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
              placeholder="New template name..."
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            />
            <input
              type="text"
              value={newTplDesc}
              onChange={(e) => setNewTplDesc(e.target.value)}
              placeholder="Description..."
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
            />
            <input
              type="number"
              min={4}
              max={30}
              value={newTplSlides}
              onChange={(e) => setNewTplSlides(Number(e.target.value))}
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 font-mono"
            />
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Add Template
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {templates.map((tpl) => (
              <div key={tpl.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-100">{tpl.name}</div>
                  <div className="text-slate-400 text-[11px]">{tpl.purpose} · {tpl.recommendedSlideCount} slides</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(tpl.id)}
                  className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === '3d-library' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {models3D.map((m) => (
            <div key={m.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold text-slate-100 truncate">{m.name}</div>
                <div className="text-[11px] text-slate-400">
                  {m.category} · {m.format.toUpperCase()} · {m.sourceType} · {m.authenticityLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleToggle3DModel(m)}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer shrink-0 ${
                  m.isEnabled ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {m.isEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === 'quotas' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {(['free', 'premium', 'professional'] as const).map((planId) => {
            const tier = settings.membershipTiers[planId];
            return (
              <div key={planId} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="font-bold text-sm text-white">{tier.label}</div>
                <label className="block space-y-1">
                  <span className="text-slate-400">Max Decks / Month</span>
                  <input
                    type="number"
                    value={tier.maxDecksPerMonth}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        membershipTiers: {
                          ...settings.membershipTiers,
                          [planId]: { ...tier, maxDecksPerMonth: Number(e.target.value) },
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-400">Max Slides / Deck</span>
                  <input
                    type="number"
                    value={tier.maxSlidesPerDeck}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        membershipTiers: {
                          ...settings.membershipTiers,
                          [planId]: { ...tier, maxSlidesPerDeck: Number(e.target.value) },
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 font-mono"
                  />
                </label>
                {[
                  { k: 'allow3DStudio', lbl: 'Allow 3D Studio' },
                  { k: 'allowAnimationStudio', lbl: 'Allow Animation Studio' },
                  { k: 'allowPptxExport', lbl: 'Allow PPTX Export' },
                  { k: 'allowVideoExport', lbl: 'Allow Video Recording' },
                ].map((opt) => (
                  <label key={opt.k} className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-300">{opt.lbl}</span>
                    <input
                      type="checkbox"
                      checked={Boolean((tier as any)[opt.k])}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          membershipTiers: {
                            ...settings.membershipTiers,
                            [planId]: { ...tier, [opt.k]: e.target.checked },
                          },
                        })
                      }
                      className="accent-teal-500"
                    />
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'analytics' && analytics && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Active Decks</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">{analytics.totalDecks}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Total Slides</div>
              <div className="text-2xl font-bold font-mono text-teal-400 mt-1">{analytics.totalSlides}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Logged Exports</div>
              <div className="text-2xl font-bold font-mono text-indigo-400 mt-1">{analytics.totalExports}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Gemini Integration</div>
              <div className="text-sm font-bold text-emerald-400 mt-2 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                {analytics.geminiConfigured ? 'Configured' : 'Needs API Key'}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
            <div className="font-bold text-white">Recent Export Activity</div>
            {(analytics.recentExports || []).length === 0 ? (
              <p className="text-slate-400">No exports logged yet.</p>
            ) : (
              <div className="space-y-1.5">
                {analytics.recentExports.slice(0, 10).map((ex: any) => (
                  <div key={ex.id} className="flex items-center justify-between py-1 border-b border-slate-800/70">
                    <span className="font-mono text-teal-300">{ex.format.toUpperCase()}</span>
                    <span className="text-slate-300">{ex.slideCount} slides</span>
                    <span className="text-slate-500">{new Date(ex.exportedAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

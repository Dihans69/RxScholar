import React, { useMemo, useState } from 'react';
import {
  ToggleLeft,
  Sliders,
  PlusCircle,
  Search,
  Save,
  ExternalLink,
  RotateCcw,
  Code2,
} from 'lucide-react';
import type {
  FeatureManifestInput,
  FeatureRegistryEntry,
  ServiceAccessTier,
  UniversalSettingDefinition,
} from '../../../types/masterAdmin';

interface MasterFeatureAndSettingsViewProps {
  mode: 'features' | 'settings';
  features: FeatureRegistryEntry[];
  settings: UniversalSettingDefinition[];
  busy: boolean;
  onSaveFeatures: (next: FeatureRegistryEntry[]) => Promise<void>;
  onSaveSettings: (next: UniversalSettingDefinition[]) => Promise<void>;
  onRegisterManifest: (manifest: FeatureManifestInput) => Promise<void>;
  onJumpToAdminTab?: (tabId: string) => void;
}

const TIER_OPTIONS: ServiceAccessTier[] = [
  'free',
  'premium',
  'subscription_required',
  'usage_based',
  'temporarily_free',
  'promotional',
];

export const MasterFeatureAndSettingsView: React.FC<MasterFeatureAndSettingsViewProps> = ({
  mode,
  features,
  settings,
  busy,
  onSaveFeatures,
  onSaveSettings,
  onRegisterManifest,
  onJumpToAdminTab,
}) => {
  const [featureList, setFeatureList] = useState<FeatureRegistryEntry[]>(features);
  const [settingsList, setSettingsList] = useState<UniversalSettingDefinition[]>(settings);
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [showRegister, setShowRegister] = useState(false);
  const [manifest, setManifest] = useState<FeatureManifestInput>({
    id: '',
    appTabId: '',
    name: '',
    description: '',
    category: 'research',
    icon: '🧩',
    accessTier: 'free',
    apiPrefixes: [],
    capability: 'REMOTE_EDITABLE',
    version: '1.0.0',
  });

  const featureCategories = useMemo(
    () => ['all', ...Array.from(new Set(featureList.map((f) => f.category)))],
    [featureList]
  );
  const settingCategories = useMemo(
    () => ['all', ...Array.from(new Set(settingsList.map((s) => s.category)))],
    [settingsList]
  );

  const filteredFeatures = useMemo(
    () =>
      featureList.filter((f) => {
        const matchCat = catFilter === 'all' || f.category === catFilter;
        const q = query.trim().toLowerCase();
        const matchQ =
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.id.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q);
        return matchCat && matchQ;
      }),
    [featureList, catFilter, query]
  );

  const filteredSettings = useMemo(
    () =>
      settingsList.filter((s) => {
        const matchCat = catFilter === 'all' || s.category === catFilter;
        const q = query.trim().toLowerCase();
        const matchQ =
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q);
        return matchCat && matchQ;
      }),
    [settingsList, catFilter, query]
  );

  const updateFeature = (id: string, patch: Partial<FeatureRegistryEntry>) => {
    setFeatureList((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const updateSettingVal = (id: string, value: string | number | boolean) => {
    setSettingsList((prev) => prev.map((s) => (s.id === id ? { ...s, value } : s)));
  };

  const handleManifestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manifest.id.trim() || !manifest.name.trim()) return;
    await onRegisterManifest({
      ...manifest,
      appTabId: manifest.appTabId.trim() || manifest.id.trim(),
    });
    setShowRegister(false);
    setManifest({
      id: '',
      appTabId: '',
      name: '',
      description: '',
      category: 'research',
      icon: '🧩',
      accessTier: 'free',
      apiPrefixes: [],
      capability: 'REMOTE_EDITABLE',
      version: '1.0.0',
    });
  };

  if (mode === 'features') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search modules..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 capitalize"
            >
              {featureCategories.map((c) => (
                <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRegister((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-300 text-xs font-semibold cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Register Future Feature
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveFeatures(featureList)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Feature Registry
            </button>
          </div>
        </div>

        {showRegister && (
          <form
            onSubmit={handleManifestSubmit}
            className="bg-slate-900 border border-sky-500/40 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-sky-300 flex items-center gap-1.5">
                <Code2 className="w-4 h-4" /> Register New Feature Manifest (No-Code Extension Slot)
              </div>
              <span className="text-[10px] text-slate-400">SDK: src/services/featureRegistrySdk.ts</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                required
                placeholder="Feature ID (e.g. clinical-trials)"
                value={manifest.id}
                onChange={(e) => setManifest((m) => ({ ...m, id: e.target.value }))}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
              <input
                required
                placeholder="Display Name"
                value={manifest.name}
                onChange={(e) => setManifest((m) => ({ ...m, name: e.target.value }))}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
              <input
                placeholder="App Tab ID (optional)"
                value={manifest.appTabId}
                onChange={(e) => setManifest((m) => ({ ...m, appTabId: e.target.value }))}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
              <select
                value={manifest.category}
                onChange={(e) =>
                  setManifest((m) => ({
                    ...m,
                    category: e.target.value as FeatureRegistryEntry['category'],
                  }))
                }
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="learning">learning</option>
                <option value="discovery">discovery</option>
                <option value="research">research</option>
                <option value="ai">ai</option>
                <option value="safety">safety</option>
                <option value="career">career</option>
                <option value="workspace">workspace</option>
              </select>
            </div>
            <input
              placeholder="Description"
              value={manifest.description}
              onChange={(e) => setManifest((m) => ({ ...m, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
              >
                Register into Draft
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2.5">
          {filteredFeatures.map((feat) => (
            <div
              key={feat.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base">{feat.icon}</span>
                    <input
                      type="text"
                      value={feat.name}
                      onChange={(e) => updateFeature(feat.id, { name: e.target.value })}
                      className="font-bold text-sm text-white bg-transparent border-b border-transparent focus:border-slate-600 focus:outline-hidden"
                    />
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                      {feat.id}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">
                      {feat.capability}
                    </span>
                    {feat.apiPrefixes.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px]">
                        API enforced
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">{feat.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={feat.enabled}
                      onChange={(e) => updateFeature(feat.id, { enabled: e.target.checked })}
                    />
                    <span className={feat.enabled ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                      {feat.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={feat.visible}
                      onChange={(e) => updateFeature(feat.id, { visible: e.target.checked })}
                    />
                    Visible
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={feat.maintenanceMode}
                      onChange={(e) => updateFeature(feat.id, { maintenanceMode: e.target.checked })}
                    />
                    <span className={feat.maintenanceMode ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                      Maint.
                    </span>
                  </label>
                  {feat.adminTabLink && onJumpToAdminTab && (
                    <button
                      type="button"
                      onClick={() => onJumpToAdminTab(feat.adminTabLink!)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" /> Panel
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Access Tier</span>
                  <select
                    value={feat.accessTier}
                    onChange={(e) =>
                      updateFeature(feat.id, { accessTier: e.target.value as ServiceAccessTier })
                    }
                    className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    {TIER_OPTIONS.map((t) => (
                      <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Monthly Limit (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={feat.usageLimitPerMonth}
                    onChange={(e) =>
                      updateFeature(feat.id, { usageLimitPerMonth: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Maintenance Message (when active)</span>
                  <input
                    type="text"
                    value={feat.maintenanceMessage || ''}
                    onChange={(e) => updateFeature(feat.id, { maintenanceMessage: e.target.value })}
                    placeholder="Temporarily upgrading this module..."
                    className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search settings..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
          >
            {settingCategories.map((c) => (
              <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => onSaveSettings(settingsList)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" /> Save Settings to Draft
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredSettings.map((setting) => (
          <div
            key={setting.id}
            className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-slate-100 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  {setting.name}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{setting.description}</div>
              </div>
              <button
                type="button"
                title="Reset to default"
                onClick={() => updateSettingVal(setting.id, setting.defaultValue)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>

            {setting.type === 'boolean' && (
              <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                <ToggleLeft className="w-4 h-4 text-slate-400" />
                <input
                  type="checkbox"
                  checked={Boolean(setting.value)}
                  onChange={(e) => updateSettingVal(setting.id, e.target.checked)}
                />
                <span className="font-semibold text-slate-200">{setting.value ? 'Enabled' : 'Disabled'}</span>
              </label>
            )}
            {setting.type === 'select' && (
              <select
                value={String(setting.value)}
                onChange={(e) => updateSettingVal(setting.id, e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                {(setting.options || []).map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            )}
            {setting.type === 'number' && (
              <input
                type="number"
                min={setting.min}
                max={setting.max}
                step={setting.step || 1}
                value={Number(setting.value)}
                onChange={(e) => updateSettingVal(setting.id, Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            )}
            {setting.type === 'slider' && (
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={setting.min ?? 0}
                  max={setting.max ?? 100}
                  step={setting.step ?? 1}
                  value={Number(setting.value)}
                  onChange={(e) => updateSettingVal(setting.id, Number(e.target.value))}
                  className="flex-1"
                />
                <span className="font-mono text-emerald-300 w-10 text-right">{String(setting.value)}</span>
              </div>
            )}
            {setting.type === 'textarea' && (
              <textarea
                rows={2}
                value={String(setting.value)}
                onChange={(e) => updateSettingVal(setting.id, e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            )}
            {(setting.type === 'text' || setting.type === 'url' || setting.type === 'color') && (
              <input
                type={setting.type === 'color' ? 'color' : setting.type === 'url' ? 'url' : 'text'}
                value={String(setting.value)}
                onChange={(e) => updateSettingVal(setting.id, e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            )}
            <div className="text-[10px] text-slate-500 font-mono flex justify-between">
              <span>{setting.category}</span>
              <span>{setting.id}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

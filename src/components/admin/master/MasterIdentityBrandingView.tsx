import React, { useState } from 'react';
import { Palette, Globe, Image as ImageIcon, Monitor, Smartphone, Save, Wrench } from 'lucide-react';
import type {
  AppIdentityConfig,
  BrandingConfig,
  MaintenanceConfig,
  ThemeConfig,
} from '../../../types/masterAdmin';

interface MasterIdentityBrandingViewProps {
  identity: AppIdentityConfig;
  branding: BrandingConfig;
  theme: ThemeConfig;
  maintenance: MaintenanceConfig;
  busy: boolean;
  onSaveSection: (
    section: 'appIdentity' | 'branding' | 'theme' | 'maintenance',
    value: unknown
  ) => Promise<void>;
}

const FONT_OPTIONS = [
  'Inter, system-ui, sans-serif',
  'Plus Jakarta Sans, Inter, sans-serif',
  'Roboto, system-ui, sans-serif',
  'Georgia, serif',
  'JetBrains Mono, monospace',
];

export const MasterIdentityBrandingView: React.FC<MasterIdentityBrandingViewProps> = ({
  identity,
  branding,
  theme,
  maintenance,
  busy,
  onSaveSection,
}) => {
  const [idForm, setIdForm] = useState<AppIdentityConfig>(identity);
  const [brandForm, setBrandForm] = useState<BrandingConfig>(branding);
  const [themeForm, setThemeForm] = useState<ThemeConfig>(theme);
  const [maintForm, setMaintForm] = useState<MaintenanceConfig>(maintenance);
  const [previewMode, setPreviewMode] = useState<'web' | 'mobile'>('web');
  const [subTab, setSubTab] = useState<'identity' | 'branding' | 'theme' | 'maintenance'>('identity');

  const handleImageUpload = (field: keyof BrandingConfig, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 1_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setBrandForm((prev) => ({ ...prev, [field]: result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const applyPreset = (presetId: string) => {
    const preset = themeForm.presets.find((p) => p.id === presetId);
    if (!preset) return;
    setThemeForm((prev) => ({
      ...prev,
      activePresetId: preset.id,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      accentColor: preset.accentColor,
      sidebarBg: preset.sidebarBg,
      surfaceLight: preset.surfaceLight,
      surfaceDark: preset.surfaceDark,
      borderRadiusPx: preset.borderRadiusPx,
      fontFamily: preset.fontFamily,
      defaultMode: preset.defaultMode,
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'identity', label: 'Identity & Legal', icon: Globe },
          { id: 'branding', label: 'Logos & Assets', icon: ImageIcon },
          { id: 'theme', label: 'Theme & UI Designer', icon: Palette },
          { id: 'maintenance', label: 'Maintenance & Broadcast', icon: Wrench },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {subTab === 'identity' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {(
              [
                ['appDisplayName', 'Application Display Name'],
                ['websiteName', 'Browser Title / Website Name'],
                ['shortName', 'Short Name'],
                ['tagline', 'Tagline'],
                ['organizationName', 'Organization Name'],
                ['supportEmail', 'Support Email'],
                ['supportContact', 'Support Contact / Phone'],
                ['websiteUrl', 'Primary Website URL'],
                ['copyrightText', 'Copyright Text'],
              ] as Array<[keyof AppIdentityConfig, string]>
            ).map(([key, label]) => (
              <label key={key} className="space-y-1">
                <span className="text-slate-400 font-semibold">{label}</span>
                <input
                  type="text"
                  value={String(idForm[key] || '')}
                  onChange={(e) => setIdForm((p) => ({ ...p, [key]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
            ))}
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400 font-semibold">Platform Description</span>
            <textarea
              rows={2}
              value={idForm.description}
              onChange={(e) => setIdForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400 font-semibold">Footer Educational & Medical Disclaimer</span>
            <textarea
              rows={2}
              value={idForm.disclaimerText}
              onChange={(e) => setIdForm((p) => ({ ...p, disclaimerText: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {(['twitter', 'linkedin', 'youtube', 'github'] as const).map((net) => (
              <label key={net} className="space-y-1">
                <span className="text-slate-400 font-semibold capitalize">{net} URL</span>
                <input
                  type="url"
                  value={idForm.socialLinks[net] || ''}
                  onChange={(e) =>
                    setIdForm((p) => ({
                      ...p,
                      socialLinks: { ...p.socialLinks, [net]: e.target.value },
                    }))
                  }
                  placeholder="https://"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveSection('appIdentity', idForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Identity to Draft
            </button>
          </div>
        </div>
      )}

      {subTab === 'branding' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Monogram / Logo Text (fallback)</span>
              <input
                type="text"
                maxLength={4}
                value={brandForm.logoText}
                onChange={(e) => setBrandForm((p) => ({ ...p, logoText: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            {(
              [
                ['logoLightUrl', 'Primary Sidebar / Light Logo'],
                ['logoDarkUrl', 'Dark Logo'],
                ['faviconUrl', 'Favicon URL'],
                ['loginLogoUrl', 'Sign-In Modal Logo'],
                ['bannerImageUrl', 'Default Hero Banner Image'],
                ['defaultAvatarUrl', 'Default User Avatar'],
              ] as Array<[keyof BrandingConfig, string]>
            ).map(([field, label]) => (
              <div key={field} className="space-y-1.5 bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-semibold">{label}</span>
                  {brandForm[field] && (
                    <button
                      type="button"
                      onClick={() => setBrandForm((p) => ({ ...p, [field]: '' }))}
                      className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={brandForm[field] || ''}
                  onChange={(e) => setBrandForm((p) => ({ ...p, [field]: e.target.value }))}
                  placeholder="https://... or upload below"
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] text-sky-400 hover:underline cursor-pointer">
                    Upload image (&le;1.5 MB)
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => handleImageUpload(field, e.target.files?.[0])}
                    />
                  </label>
                  {brandForm[field] && (
                    <img
                      src={brandForm[field]}
                      alt={label}
                      className="h-8 w-8 rounded object-contain bg-slate-900 border border-slate-700"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveSection('branding', brandForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Branding to Draft
            </button>
          </div>
        </div>
      )}

      {subTab === 'theme' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
            <div>
              <div className="text-slate-300 font-bold mb-2">Theme Presets</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {themeForm.presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                      themeForm.activePresetId === preset.id
                        ? 'border-emerald-500 bg-emerald-950/30'
                        : 'border-slate-700 bg-slate-950 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: preset.secondaryColor }}
                      />
                    </div>
                    <div className="font-bold text-slate-100">{preset.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{preset.defaultMode} mode</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['primaryColor', 'Primary'],
                  ['secondaryColor', 'Secondary'],
                  ['accentColor', 'Accent'],
                  ['sidebarBg', 'Sidebar BG'],
                ] as Array<[keyof ThemeConfig, string]>
              ).map(([field, label]) => (
                <label key={field} className="space-y-1">
                  <span className="text-slate-400 font-semibold">{label}</span>
                  <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-lg p-1.5">
                    <input
                      type="color"
                      value={String(themeForm[field] || '#059669')}
                      onChange={(e) => setThemeForm((p) => ({ ...p, [field]: e.target.value }))}
                      className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={String(themeForm[field] || '')}
                      onChange={(e) => setThemeForm((p) => ({ ...p, [field]: e.target.value }))}
                      className="w-full bg-transparent text-[11px] font-mono text-slate-200 focus:outline-hidden"
                    />
                  </div>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-slate-400 font-semibold">Font Family</span>
                <select
                  value={themeForm.fontFamily}
                  onChange={(e) => setThemeForm((p) => ({ ...p, fontFamily: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>{f.split(',')[0]}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 font-semibold">Base Font ({themeForm.baseFontSizePx}px)</span>
                <input
                  type="range"
                  min={13}
                  max={18}
                  value={themeForm.baseFontSizePx}
                  onChange={(e) => setThemeForm((p) => ({ ...p, baseFontSizePx: Number(e.target.value) }))}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 font-semibold">Border Radius ({themeForm.borderRadiusPx}px)</span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={themeForm.borderRadiusPx}
                  onChange={(e) => setThemeForm((p) => ({ ...p, borderRadiusPx: Number(e.target.value) }))}
                  className="w-full"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              {(
                [
                  ['compactDensity', 'Compact Density'],
                  ['animationsEnabled', 'Animations'],
                  ['shadowsEnabled', 'Elevation Shadows'],
                  ['effects3DEnabled', '3D Card Effects'],
                ] as Array<[keyof ThemeConfig, string]>
              ).map(([field, label]) => (
                <label key={field} className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(themeForm[field])}
                    onChange={(e) => setThemeForm((p) => ({ ...p, [field]: e.target.checked }))}
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => onSaveSection('theme', themeForm)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> Save Theme to Draft
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200">Live Preview</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode('web')}
                  className={`p-1.5 rounded ${previewMode === 'web' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`p-1.5 rounded ${previewMode === 'mobile' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div
              className={`mx-auto border border-slate-700 overflow-hidden transition-all ${
                previewMode === 'mobile' ? 'w-56' : 'w-full'
              }`}
              style={{ borderRadius: `${themeForm.borderRadiusPx}px`, fontFamily: themeForm.fontFamily }}
            >
              <div
                className="p-3 text-white flex items-center gap-2"
                style={{ backgroundColor: themeForm.sidebarBg }}
              >
                <span
                  className="w-7 h-7 flex items-center justify-center font-bold text-xs rounded-md"
                  style={{ backgroundColor: themeForm.primaryColor }}
                >
                  {brandForm.logoText || 'Rx'}
                </span>
                <div className="leading-tight">
                  <div className="text-xs font-bold">{idForm.appDisplayName}</div>
                  <div className="text-[10px] opacity-75">{idForm.tagline}</div>
                </div>
              </div>
              <div className="p-3 bg-slate-950 space-y-2">
                <div className="text-xs font-bold text-slate-100">Sample Module Card</div>
                <div className="text-[11px] text-slate-400">Previewing live radius, palette, and font tokens.</div>
                <div className="flex gap-2">
                  <span
                    className="px-2.5 py-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: themeForm.primaryColor, borderRadius: `${Math.max(4, themeForm.borderRadiusPx - 4)}px` }}
                  >
                    Primary CTA
                  </span>
                  <span
                    className="px-2.5 py-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: themeForm.secondaryColor, borderRadius: `${Math.max(4, themeForm.borderRadiusPx - 4)}px` }}
                  >
                    Secondary
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'maintenance' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={maintForm.enabled}
                onChange={(e) => setMaintForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="mt-0.5"
              />
              <div>
                <div className="font-bold text-amber-300">Global Maintenance Mode</div>
                <div className="text-[11px] text-slate-400">Blocks normal user pages while keeping Admin Console open.</div>
              </div>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={maintForm.bannerActive}
                onChange={(e) => setMaintForm((p) => ({ ...p, bannerActive: e.target.checked }))}
                className="mt-0.5"
              />
              <div>
                <div className="font-bold text-sky-300">Global Notice Banner</div>
                <div className="text-[11px] text-slate-400">Displays an announcement across the user app.</div>
              </div>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-slate-400 font-semibold">Maintenance Message</span>
            <input
              type="text"
              value={maintForm.message}
              onChange={(e) => setMaintForm((p) => ({ ...p, message: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
            />
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Banner Severity</span>
              <select
                value={maintForm.bannerLevel}
                onChange={(e) =>
                  setMaintForm((p) => ({
                    ...p,
                    bannerLevel: e.target.value as MaintenanceConfig['bannerLevel'],
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </label>
            <label className="md:col-span-2 space-y-1">
              <span className="text-slate-400 font-semibold">Banner Message</span>
              <input
                type="text"
                value={maintForm.bannerMessage}
                onChange={(e) => setMaintForm((p) => ({ ...p, bannerMessage: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={maintForm.allowAdminAccess}
                onChange={(e) => setMaintForm((p) => ({ ...p, allowAdminAccess: e.target.checked }))}
              />
              Show Admin Console button on maintenance screen
            </label>
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={maintForm.bannerDismissible}
                onChange={(e) => setMaintForm((p) => ({ ...p, bannerDismissible: e.target.checked }))}
              />
              Allow users to dismiss notice banner
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveSection('maintenance', maintForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Maintenance Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

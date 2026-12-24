import React, { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Plus,
  Edit3,
  Trash2,
  Copy,
  Power,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Layout,
  Globe,
  Link2,
  Code2,
  Eye,
  X,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  BarChart3,
} from 'lucide-react';
import { adService, PLACEMENT_METADATA } from '../../services/adService';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';
import type {
  AdLayoutVariant,
  AdPlacement,
  AdRotationStrategy,
  AdSystemSnapshot,
  AdType,
  AdvertisementItem,
  GlobalAdSettings,
  PlacementSlotConfig,
} from '../../types/ads';

interface AdminAdsManagerProps {
  onSetStatusMessage: (msg: string) => void;
}

const AD_TYPES: Array<{ id: AdType; label: string; short: string }> = [
  { id: 'custom-banner', label: 'Custom Banner / Card Ad', short: 'Custom Ad' },
  { id: 'link-ad', label: 'Link / Sponsored Text Ad', short: 'Link Ad' },
  { id: 'google-ads', label: 'Google Ads (AdSense)', short: 'Google Ads' },
  { id: 'meta-ads', label: 'Meta Ads (Pixel / Audience)', short: 'Meta Ads' },
  { id: 'html-embed', label: 'Custom HTML / Script Embed', short: 'HTML Embed' },
];

const ALL_PLACEMENTS = Object.keys(PLACEMENT_METADATA) as AdPlacement[];

const TARGET_TAB_OPTIONS = [
  { id: 'all', label: 'All Pages & Tabs' },
  { id: 'home', label: 'Home Dashboard' },
  { id: 'notes', label: 'Study Notes' },
  { id: 'mcqs', label: 'MCQs & Tests' },
  { id: 'compounds', label: 'Compound Database' },
  { id: 'medicines', label: 'Medicine Database' },
  { id: 'ddi', label: 'DDI Analyzer' },
  { id: 'search', label: 'Global Search' },
  { id: 'research-lab', label: 'Research & Drug Lab' },
  { id: '3d-equipment-lab', label: '3D Equipment Lab' },
  { id: 'ppt-maker', label: 'PPT & Slide Maker' },
  { id: 'exam-prep', label: 'Exam Prep Center' },
];

const TARGET_ROLE_OPTIONS = [
  { id: 'all', label: 'All Roles' },
  { id: 'student', label: 'Students' },
  { id: 'pharmacist', label: 'Pharmacists' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'contributor', label: 'Contributors' },
];

const COLOR_PRESETS = [
  { name: 'Slate Dark', bg: '#0f172a', text: '#f8fafc', accent: '#2563eb', border: '#1e293b' },
  { name: 'Clinical Blue', bg: '#eff6ff', text: '#0f172a', accent: '#1d4ed8', border: '#bfdbfe' },
  { name: 'Emerald Med', bg: '#ecfdf5', text: '#064e3b', accent: '#059669', border: '#a7f3d0' },
  { name: 'Indigo Lab', bg: '#1e1b4b', text: '#eef2ff', accent: '#4f46e5', border: '#3730a3' },
  { name: 'Clean White', bg: '#ffffff', text: '#0f172a', accent: '#0f172a', border: '#cbd5e1' },
];

function createEmptyCampaignDraft(
  type: AdType = 'custom-banner',
  preselectedPlacement?: AdPlacement
): Omit<AdvertisementItem, 'impressions' | 'clicks' | 'createdAt' | 'updatedAt'> {
  return {
    id: '',
    name: '',
    type,
    status: 'active',
    placements: preselectedPlacement ? [preselectedPlacement] : ['home-feed-top'],
    targetTabs: ['all'],
    targetRoles: ['all'],
    priority: 75,
    weight: 5,
    startDate: '',
    endDate: '',
    dismissible: true,
    openInNewTab: true,
    disclosureLabel: type === 'google-ads' ? 'Advertisement' : 'Sponsored',
    headline: '',
    description: '',
    ctaText: type === 'link-ad' ? 'Open Link' : 'Learn More',
    destinationUrl: '',
    imageUrl: '',
    iconEmoji: type === 'link-ad' ? '🔗' : '📢',
    layoutVariant: preselectedPlacement === 'sidebar-card' ? 'compact' : 'banner',
    backgroundColor: type === 'link-ad' ? '#eff6ff' : '#0f172a',
    textColor: type === 'link-ad' ? '#0f172a' : '#f8fafc',
    accentColor: '#2563eb',
    borderColor: type === 'link-ad' ? '#bfdbfe' : '#1e293b',
    linkId: '',
    relAttribute: 'sponsored noopener noreferrer',
    utmSource: 'rxscholar',
    utmMedium: type === 'link-ad' ? 'text_link' : 'display',
    utmCampaign: '',
    utmContent: '',
    googleAdClientId: '',
    googleAdSlotId: '',
    googleAdFormat: 'auto',
    googleFullWidthResponsive: true,
    googleLayoutKey: '',
    metaPixelId: '',
    metaAppId: '',
    metaPlacementId: '',
    metaAdFormat: 'native',
    metaEventName: 'ViewContent',
    customHtml: '',
    customHeightPx: 110,
  };
}

export const AdminAdsManager: React.FC<AdminAdsManagerProps> = ({
  onSetStatusMessage,
}) => {
  const [snapshot, setSnapshot] = useState<AdSystemSnapshot>(() =>
    adService.getSnapshot()
  );
  const [subTab, setSubTab] = useState<'campaigns' | 'placements' | 'settings'>(
    'campaigns'
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | AdType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'scheduled'>('all');
  const [placementFilter, setPlacementFilter] = useState<'all' | AdPlacement>('all');

  // Campaign Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => createEmptyCampaignDraft());
  const [editorError, setEditorError] = useState<string | null>(null);
  const [previewPlacement, setPreviewPlacement] = useState<AdPlacement>('home-feed-top');

  // Inline Delete Confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetDefaults, setConfirmResetDefaults] = useState(false);

  // Settings Draft State
  const [settingsDraft, setSettingsDraft] = useState<GlobalAdSettings>(
    snapshot.settings
  );

  useEffect(() => {
    const unsub = adService.subscribe((next) => {
      setSnapshot(next);
      setSettingsDraft(next.settings);
    });
    adService
      .loadAdminAds()
      .catch(() => {})
      .finally(() => setLoading(false));
    return unsub;
  }, []);

  const stats = useMemo(() => {
    const campaigns = snapshot.campaigns || [];
    const activeCount = campaigns.filter((c) => c.status === 'active').length;
    const totalImpressions = campaigns.reduce((sum, c) => sum + (c.impressions || 0), 0);
    const totalClicks = campaigns.reduce((sum, c) => sum + (c.clicks || 0), 0);
    const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';
    const enabledPlacements = (
      Object.values(snapshot.settings.placements || {}) as PlacementSlotConfig[]
    ).filter((p) => Boolean(p?.enabled)).length;
    return {
      totalCampaigns: campaigns.length,
      activeCount,
      totalImpressions,
      totalClicks,
      ctr,
      enabledPlacements,
      totalPlacements: ALL_PLACEMENTS.length,
    };
  }, [snapshot]);

  const filteredCampaigns = useMemo(() => {
    return (snapshot.campaigns || []).filter((c) => {
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (placementFilter !== 'all' && !c.placements.includes(placementFilter)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${c.name} ${c.headline} ${c.linkId || ''} ${c.googleAdClientId || ''} ${c.googleAdSlotId || ''} ${c.metaPlacementId || ''} ${c.metaPixelId || ''} ${c.destinationUrl || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.campaigns, typeFilter, statusFilter, placementFilter, searchQuery]);

  const handleToggleMaster = async () => {
    setSaving(true);
    const nextVal = !snapshot.settings.masterEnabled;
    const res = await adService.updateSettings({ masterEnabled: nextVal });
    setSaving(false);
    if (res.success) {
      onSetStatusMessage(
        `Advertisement system globally ${nextVal ? 'ENABLED' : 'DISABLED'}.`
      );
    }
  };

  const handleOpenCreate = (
    type: AdType = 'custom-banner',
    placement?: AdPlacement
  ) => {
    const initial = createEmptyCampaignDraft(type, placement);
    if (type === 'google-ads' && snapshot.settings.googleAdClientId) {
      initial.googleAdClientId = snapshot.settings.googleAdClientId;
    }
    if (type === 'meta-ads') {
      initial.metaPixelId = snapshot.settings.metaPixelId || '';
      initial.metaAppId = snapshot.settings.metaAppId || '';
      initial.metaPlacementId = snapshot.settings.metaDefaultPlacementId || '';
    }
    setEditingId(null);
    setDraft(initial);
    setPreviewPlacement(placement || initial.placements[0] || 'home-feed-top');
    setEditorError(null);
    setEditorOpen(true);
  };

  const handleOpenEdit = (ad: AdvertisementItem) => {
    setEditingId(ad.id);
    setDraft({
      ...createEmptyCampaignDraft(ad.type),
      ...ad,
    });
    setPreviewPlacement(ad.placements[0] || 'home-feed-top');
    setEditorError(null);
    setEditorOpen(true);
  };

  const handleDuplicate = async (ad: AdvertisementItem) => {
    setSaving(true);
    const { id: _id, impressions: _imp, clicks: _clk, createdAt: _c, updatedAt: _u, ...rest } = ad;
    const res = await adService.createCampaign({
      ...rest,
      name: `${ad.name} (Copy)`,
      status: 'paused',
    });
    setSaving(false);
    if (res.success) {
      onSetStatusMessage(`Duplicated "${ad.name}" as paused draft.`);
    }
  };

  const handleToggleAdStatus = async (ad: AdvertisementItem) => {
    const nextStatus = ad.status === 'active' ? 'paused' : 'active';
    const res = await adService.updateCampaign(ad.id, { status: nextStatus });
    if (res.success) {
      onSetStatusMessage(
        `Campaign "${ad.name}" ${nextStatus === 'active' ? 'activated' : 'paused'}.`
      );
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    setSaving(true);
    const res = await adService.deleteCampaign(id);
    setSaving(false);
    setConfirmDeleteId(null);
    if (res.success) {
      onSetStatusMessage('Advertisement campaign permanently deleted.');
    }
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);

    if (!draft.name.trim()) {
      setEditorError('Campaign name is required.');
      return;
    }
    if (!draft.placements || draft.placements.length === 0) {
      setEditorError('Select at least one placement slot.');
      return;
    }
    if (
      (draft.type === 'custom-banner' || draft.type === 'link-ad') &&
      !draft.headline.trim()
    ) {
      setEditorError('Headline text is required for Custom & Link advertisements.');
      return;
    }

    setSaving(true);
    if (editingId) {
      const res = await adService.updateCampaign(editingId, draft);
      setSaving(false);
      if (!res.success) {
        setEditorError(res.error || 'Failed to update campaign.');
        return;
      }
      onSetStatusMessage(`Updated advertisement "${draft.name}".`);
    } else {
      const res = await adService.createCampaign(draft);
      setSaving(false);
      if (!res.success) {
        setEditorError(res.error || 'Failed to create campaign.');
        return;
      }
      onSetStatusMessage(`Created advertisement "${draft.name}".`);
    }
    setEditorOpen(false);
  };

  const handleTogglePlacementSlot = async (placement: AdPlacement) => {
    const current = snapshot.settings.placements[placement];
    if (!current) return;
    const nextEnabled = !current.enabled;
    const res = await adService.updateSettings({
      placements: {
        ...snapshot.settings.placements,
        [placement]: { ...current, enabled: nextEnabled },
      },
    });
    if (res.success) {
      onSetStatusMessage(
        `Placement "${current.label}" ${nextEnabled ? 'enabled' : 'disabled'}.`
      );
    }
  };

  const handleUpdateSlotMaxAds = async (placement: AdPlacement, maxAds: number) => {
    const current = snapshot.settings.placements[placement];
    if (!current) return;
    await adService.updateSettings({
      placements: {
        ...snapshot.settings.placements,
        [placement]: { ...current, maxAds: Math.min(5, Math.max(1, maxAds)) },
      },
    });
  };

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await adService.updateSettings(settingsDraft);
    setSaving(false);
    if (res.success) {
      onSetStatusMessage('Global advertisement & network ID settings saved.');
    }
  };

  const toggleDraftPlacement = (placement: AdPlacement) => {
    setDraft((prev) => {
      const exists = prev.placements.includes(placement);
      const next = exists
        ? prev.placements.filter((p) => p !== placement)
        : [...prev.placements, placement];
      return { ...prev, placements: next };
    });
  };

  const toggleDraftTargetTab = (tabId: string) => {
    setDraft((prev) => {
      if (tabId === 'all') {
        return { ...prev, targetTabs: ['all'] };
      }
      const withoutAll = prev.targetTabs.filter((t) => t !== 'all');
      const exists = withoutAll.includes(tabId);
      const next = exists
        ? withoutAll.filter((t) => t !== tabId)
        : [...withoutAll, tabId];
      return { ...prev, targetTabs: next.length === 0 ? ['all'] : next };
    });
  };

  const toggleDraftTargetRole = (roleId: string) => {
    setDraft((prev) => {
      if (roleId === 'all') {
        return { ...prev, targetRoles: ['all'] };
      }
      const withoutAll = prev.targetRoles.filter((r) => r !== 'all');
      const exists = withoutAll.includes(roleId);
      const next = exists
        ? withoutAll.filter((r) => r !== roleId)
        : [...withoutAll, roleId];
      return { ...prev, targetRoles: next.length === 0 ? ['all'] : next };
    });
  };

  return (
    <div id="admin-ads-manager" className="space-y-5">
      {/* Top Control Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Megaphone className="w-5 h-5 text-blue-400 shrink-0" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              Advertisement Control & Network Manager
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Configure custom banners, sponsored link ads, Google AdSense Publisher/Slot IDs, Meta Pixel/Placement IDs, placement switches, and live creative styling across RxScholar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={handleToggleMaster}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              snapshot.settings.masterEnabled
                ? 'bg-emerald-950/70 border-emerald-700/70 text-emerald-300 hover:bg-emerald-900/70'
                : 'bg-rose-950/70 border-rose-700/70 text-rose-300 hover:bg-rose-900/70'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>
              Ads System: {snapshot.settings.masterEnabled ? 'ACTIVE' : 'DISABLED'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreate('custom-banner')}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Advertisement</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Campaigns
          </div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-white">{stats.activeCount}</span>
            <span className="text-xs text-slate-500">/ {stats.totalCampaigns} total</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Ad Placements
          </div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-white">{stats.enabledPlacements}</span>
            <span className="text-xs text-slate-500">/ {stats.totalPlacements} slots</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Total Impressions
          </div>
          <div className="mt-1 text-2xl font-bold text-white tabular-nums">
            {stats.totalImpressions.toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Total Clicks & CTR
          </div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-emerald-400">
              {stats.totalClicks.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-400">({stats.ctr}% CTR)</span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'campaigns', label: 'Campaigns & Creatives', icon: BarChart3 },
            { id: 'placements', label: 'Placements & Slots Map', icon: Layout },
            { id: 'settings', label: 'Ad Networks & Global Settings', icon: Sliders },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <button
            type="button"
            onClick={() => handleOpenCreate('link-ad')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
          >
            + Link Ad
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreate('google-ads')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
          >
            + Google Ads
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreate('meta-ads')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
          >
            + Meta Ads
          </button>
        </div>
      </div>

      {/* TAB 1: CAMPAIGNS & CREATIVES */}
      {subTab === 'campaigns' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          {/* Filter Controls */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, link ID, ca-pub, pixel..."
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Advertisement Types</option>
              {AD_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <select
              value={placementFilter}
              onChange={(e) => setPlacementFilter(e.target.value as any)}
              className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Placement Slots</option>
              {ALL_PLACEMENTS.map((p) => (
                <option key={p} value={p}>
                  {PLACEMENT_METADATA[p].label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </div>

          {loading ? (
            <div className="space-y-2 py-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-slate-950/60 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-xl space-y-3">
              <Megaphone className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-200">
                  No advertisement campaigns match your filters
                </p>
                <p className="text-xs text-slate-400">
                  Create a custom banner, sponsored link ad, Google AdSense slot, or Meta Ads unit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleOpenCreate('custom-banner')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
              >
                Create First Advertisement
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Campaign & IDs</th>
                    <th className="py-3 px-3 font-semibold">Type</th>
                    <th className="py-3 px-3 font-semibold">Placements</th>
                    <th className="py-3 px-3 font-semibold text-right">Priority</th>
                    <th className="py-3 px-3 font-semibold text-right">Impr / Clicks</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredCampaigns.map((ad) => {
                    const ctr =
                      ad.impressions > 0
                        ? ((ad.clicks / ad.impressions) * 100).toFixed(1)
                        : '0.0';
                    const typeLabel =
                      AD_TYPES.find((t) => t.id === ad.type)?.short || ad.type;

                    return (
                      <tr key={ad.id} className="hover:bg-slate-950/50 transition">
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-bold text-white truncate">{ad.name}</div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {ad.headline || ad.destinationUrl || 'Network Slot'}
                          </div>
                          <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1 font-mono text-[10px] text-slate-500">
                            {ad.linkId && <span>LinkID: {ad.linkId}</span>}
                            {ad.googleAdClientId && <span>{ad.googleAdClientId}</span>}
                            {ad.googleAdSlotId && <span>Slot: {ad.googleAdSlotId}</span>}
                            {ad.metaPixelId && <span>Pixel: {ad.metaPixelId}</span>}
                            {ad.metaPlacementId && <span>Placement: {ad.metaPlacementId}</span>}
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-[11px]">
                            {typeLabel}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {ad.placements.map((pl) => (
                              <span
                                key={pl}
                                className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300 whitespace-nowrap"
                              >
                                {PLACEMENT_METADATA[pl]?.label || pl}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                          {ad.priority}
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="text-white">
                            {(ad.impressions || 0).toLocaleString()} /{' '}
                            <span className="text-emerald-400">
                              {(ad.clicks || 0).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500">{ctr}% CTR</div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleAdStatus(ad)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              ad.status === 'active'
                                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300 hover:bg-emerald-900/60'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                            }`}
                          >
                            {ad.status === 'active' ? 'Active' : 'Paused'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {confirmDeleteId === ad.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteCampaign(ad.id)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(ad)}
                                title="Edit & Customize"
                                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicate(ad)}
                                title="Duplicate Campaign"
                                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => adService.resetCampaignStats(ad.id)}
                                title="Reset Impressions & Clicks"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(ad.id)}
                                title="Delete Campaign"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PLACEMENTS & SLOTS MAP */}
      {subTab === 'placements' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ALL_PLACEMENTS.map((placementKey) => {
            const slot = snapshot.settings.placements[placementKey] || PLACEMENT_METADATA[placementKey];
            const assignedAds = snapshot.campaigns.filter((c) =>
              c.placements.includes(placementKey)
            );
            const activeCount = assignedAds.filter((c) => c.status === 'active').length;

            return (
              <div
                key={placementKey}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white">{slot.label}</h4>
                      <span className="font-mono text-[10px] text-slate-400">
                        ID: {placementKey} · {slot.recommendedSize}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTogglePlacementSlot(placementKey)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer shrink-0 ${
                        slot.enabled
                          ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      {slot.enabled ? 'Slot ON' : 'Slot OFF'}
                    </button>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    {slot.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-slate-300 tabular-nums">
                    <span>
                      Active: <strong className="text-white">{activeCount}</strong> /{' '}
                      {assignedAds.length}
                    </span>
                    <label className="flex items-center gap-1.5 text-slate-400">
                      <span>Max Ads:</span>
                      <select
                        value={slot.maxAds || 1}
                        onChange={(e) =>
                          handleUpdateSlotMaxAds(placementKey, Number(e.target.value))
                        }
                        className="px-2 py-0.5 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                      >
                        {[1, 2, 3].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenCreate('custom-banner', placementKey)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
                  >
                    + Add Ad to Slot
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: AD NETWORKS & GLOBAL SETTINGS */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveGlobalSettings} className="space-y-5">
          {/* General Behavior & Delivery */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Sliders className="w-4 h-4 text-blue-400" />
              <span>Global Ad Delivery & Visibility Controls</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Rotation Strategy
                </label>
                <select
                  value={settingsDraft.rotationStrategy}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      rotationStrategy: e.target.value as AdRotationStrategy,
                    }))
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100"
                >
                  <option value="priority">Highest Priority First</option>
                  <option value="weighted">Weighted Random Rotation</option>
                  <option value="round-robin">Sequential Round-Robin</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Max Ads Per Page View
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={settingsDraft.maxAdsPerPage}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      maxAdsPerPage: Number(e.target.value) || 3,
                    }))
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Default Disclosure Label
                </label>
                <input
                  type="text"
                  value={settingsDraft.defaultDisclosureLabel}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      defaultDisclosureLabel: e.target.value,
                    }))
                  }
                  placeholder="Sponsored"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
              {[
                { key: 'masterEnabled', label: 'Master Ads Enabled' },
                { key: 'hideForAdmins', label: 'Hide Ads for Logged-In Admins' },
                { key: 'trackImpressions', label: 'Track Live Impressions' },
                { key: 'trackClicks', label: 'Track Live Clicks' },
              ].map((item) => {
                const k = item.key as keyof GlobalAdSettings;
                return (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(settingsDraft[k])}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          [k]: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-600 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="font-medium text-slate-200">{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Google Ads (AdSense) & Meta Ads Network IDs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Google AdSense */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <span>Google Ads (AdSense) Global Config</span>
                </h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.googleAdsenseEnabled}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        googleAdsenseEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span>Enable AdSense</span>
                </label>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Default Google Publisher Client ID (ca-pub-*)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.googleAdClientId}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        googleAdClientId: e.target.value.trim(),
                      }))
                    }
                    placeholder="ca-pub-1234567890123456"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                  />
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.googleTestMode}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        googleTestMode: e.target.checked,
                      }))
                    }
                  />
                  <div>
                    <div className="font-semibold text-slate-200">
                      Google AdSense Test Mode (data-adtest="on")
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Keep enabled in staging/development to comply with AdSense testing policy.
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {/* Meta Ads (Pixel & Audience Network) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-indigo-400" />
                  <span>Meta Ads (Pixel & Audience Network)</span>
                </h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.metaAdsEnabled}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        metaAdsEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span>Enable Meta Ads</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Global Meta Pixel ID
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.metaPixelId}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        metaPixelId: e.target.value.trim(),
                      }))
                    }
                    placeholder="e.g. 987654321012345"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Meta App ID
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.metaAppId}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        metaAppId: e.target.value.trim(),
                      }))
                    }
                    placeholder="e.g. 123456789012345"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Default Meta Placement ID
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.metaDefaultPlacementId}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        metaDefaultPlacementId: e.target.value.trim(),
                      }))
                    }
                    placeholder="e.g. 1234567890_9876543210"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                  />
                </div>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.metaAutoTrackEvents}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        metaAutoTrackEvents: e.target.checked,
                      }))
                    }
                  />
                  <span className="font-medium text-slate-200">
                    Auto-dispatch Meta Pixel PageView & AdClick events
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Default Link & UTM Settings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Link2 className="w-4 h-4 text-emerald-400" />
              <span>Default Link Ad & UTM Tracking Parameters</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Default UTM Source
                </label>
                <input
                  type="text"
                  value={settingsDraft.defaultUtmSource}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      defaultUtmSource: e.target.value,
                    }))
                  }
                  placeholder="rxscholar"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Default UTM Medium
                </label>
                <input
                  type="text"
                  value={settingsDraft.defaultUtmMedium}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      defaultUtmMedium: e.target.value,
                    }))
                  }
                  placeholder="display"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Default Link rel Attribute
                </label>
                <input
                  type="text"
                  value={settingsDraft.defaultRelAttribute}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      defaultRelAttribute: e.target.value,
                    }))
                  }
                  placeholder="sponsored noopener noreferrer"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {confirmResetDefaults ? (
                <div className="inline-flex items-center gap-2 text-xs">
                  <span className="text-amber-300 font-semibold">
                    Restore starter ad templates & settings?
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await adService.resetDefaults();
                      setConfirmResetDefaults(false);
                      onSetStatusMessage('Advertisement system reset to defaults.');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  >
                    Yes, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetDefaults(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetDefaults(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Global Ad Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* CREATE / EDIT ADVERTISEMENT MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-950">
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-5 h-5 text-blue-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingId ? 'Edit & Customize Advertisement' : 'Create New Advertisement'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Customize ad type, placement slots, link ID, Google AdSense / Meta Ads IDs, targeting, colors & preview.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Form Body */}
            <form
              onSubmit={handleSaveCampaign}
              className="flex-1 overflow-y-auto p-5 space-y-6 text-xs custom-scrollbar"
            >
              {editorError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700 text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{editorError}</span>
                </div>
              )}

              {/* Live Slot Preview */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-blue-400" />
                    <span>Live Interactive Slot Preview</span>
                  </span>
                  <select
                    value={previewPlacement}
                    onChange={(e) => setPreviewPlacement(e.target.value as AdPlacement)}
                    className="px-2.5 py-1 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-slate-200"
                  >
                    {ALL_PLACEMENTS.map((p) => (
                      <option key={p} value={p}>
                        Preview as: {PLACEMENT_METADATA[p].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-800">
                  <AdSlotRenderer
                    placement={previewPlacement}
                    isPreview={true}
                    previewSettings={settingsDraft}
                    previewAd={{
                      ...draft,
                      id: editingId || 'preview-draft',
                      impressions: 0,
                      clicks: 0,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    }}
                  />
                </div>
              </div>

              {/* Section 1: Ad Type, Name & Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">
                    Campaign Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="e.g. Summer GPAT Prep Partner Banner"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setDraft({ ...draft, status: e.target.value as any })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  >
                    <option value="active">Active (Live)</option>
                    <option value="paused">Paused</option>
                    <option value="scheduled">Scheduled (Uses Start/End Dates)</option>
                  </select>
                </div>
              </div>

              {/* Ad Type Selector */}
              <div className="space-y-2">
                <label className="block font-semibold text-slate-300">
                  Advertisement Type
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {AD_TYPES.map((t) => {
                    const active = draft.type === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDraft({ ...draft, type: t.id })}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-blue-600/20 border-blue-500 text-white font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-xs">{t.short}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Placements ("Place of Ad") */}
              <div className="space-y-2">
                <label className="block font-semibold text-slate-300">
                  Place of Ad (Select one or more slots) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {ALL_PLACEMENTS.map((pl) => {
                    const checked = draft.placements.includes(pl);
                    const meta = PLACEMENT_METADATA[pl];
                    return (
                      <label
                        key={pl}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'bg-blue-950/40 border-blue-600/70 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDraftPlacement(pl)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[11px]">{meta.label}</div>
                          <div className="text-[10px] opacity-75 truncate">
                            {meta.recommendedSize}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Type-Specific Network IDs */}
              {draft.type === 'google-ads' && (
                <div className="p-4 rounded-xl bg-slate-950 border border-sky-800/60 space-y-3">
                  <div className="font-bold text-sky-300 flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    <span>Google Ads / AdSense Unit Identifiers</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Publisher Client ID (ca-pub-*)
                      </label>
                      <input
                        type="text"
                        value={draft.googleAdClientId || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, googleAdClientId: e.target.value.trim() })
                        }
                        placeholder="ca-pub-1234567890123456"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Ad Slot ID (data-ad-slot)
                      </label>
                      <input
                        type="text"
                        value={draft.googleAdSlotId || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, googleAdSlotId: e.target.value.trim() })
                        }
                        placeholder="9876543210"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Ad Format
                      </label>
                      <select
                        value={draft.googleAdFormat || 'auto'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            googleAdFormat: e.target.value as any,
                          })
                        }
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white"
                      >
                        <option value="auto">Auto (Responsive)</option>
                        <option value="horizontal">Horizontal Banner</option>
                        <option value="rectangle">Medium Rectangle</option>
                        <option value="vertical">Vertical</option>
                        <option value="fluid">In-Feed Fluid</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Layout Key (Optional)
                      </label>
                      <input
                        type="text"
                        value={draft.googleLayoutKey || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, googleLayoutKey: e.target.value.trim() })
                        }
                        placeholder="-fb+5w+4e-db+86"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.googleFullWidthResponsive !== false}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          googleFullWidthResponsive: e.target.checked,
                        })
                      }
                    />
                    <span>Enable Full-Width Responsive (data-full-width-responsive="true")</span>
                  </label>
                </div>
              )}

              {draft.type === 'meta-ads' && (
                <div className="p-4 rounded-xl bg-slate-950 border border-indigo-800/60 space-y-3">
                  <div className="font-bold text-indigo-300 flex items-center gap-2">
                    <Megaphone className="w-4 h-4" />
                    <span>Meta Ads / Pixel & Audience Network Identifiers</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Meta Pixel ID
                      </label>
                      <input
                        type="text"
                        value={draft.metaPixelId || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, metaPixelId: e.target.value.trim() })
                        }
                        placeholder="987654321012345"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Meta App ID
                      </label>
                      <input
                        type="text"
                        value={draft.metaAppId || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, metaAppId: e.target.value.trim() })
                        }
                        placeholder="123456789012345"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Meta Placement ID
                      </label>
                      <input
                        type="text"
                        value={draft.metaPlacementId || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, metaPlacementId: e.target.value.trim() })
                        }
                        placeholder="123456_789012"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Meta Pixel Event Name
                      </label>
                      <input
                        type="text"
                        value={draft.metaEventName || 'ViewContent'}
                        onChange={(e) =>
                          setDraft({ ...draft, metaEventName: e.target.value.trim() })
                        }
                        placeholder="ViewContent"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {draft.type === 'html-embed' && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 flex items-center gap-2">
                      <Code2 className="w-4 h-4 text-emerald-400" />
                      <span>Custom HTML / Sandboxed Embed Tag</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="text-slate-400">Height (px):</label>
                      <input
                        type="number"
                        min={50}
                        max={420}
                        value={draft.customHeightPx || 110}
                        onChange={(e) =>
                          setDraft({ ...draft, customHeightPx: Number(e.target.value) || 110 })
                        }
                        className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-white tabular-nums"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    value={draft.customHtml || ''}
                    onChange={(e) => setDraft({ ...draft, customHtml: e.target.value })}
                    placeholder="<div style='padding:12px;background:#0f172a;color:#fff;'>Custom Promotional HTML / Ad Snippet</div>"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100 font-mono text-[11px]"
                  />
                </div>
              )}

              {/* Section 4: Creative Content, Destination Link, Link ID & UTMs */}
              {draft.type !== 'google-ads' && draft.type !== 'html-embed' && (
                <div className="space-y-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="font-bold text-white border-b border-slate-800 pb-2">
                    Creative Content, Destination Link & Visual Styling
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Headline *
                      </label>
                      <input
                        type="text"
                        value={draft.headline}
                        onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                        placeholder="e.g. Master GPAT 2026 Clinical Pharmacology"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Destination URL (https://... or internal #notes, #exam-prep)
                      </label>
                      <input
                        type="text"
                        value={draft.destinationUrl || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, destinationUrl: e.target.value })
                        }
                        placeholder="https://example.com/offer or #exam-prep"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Description / Subtitle
                    </label>
                    <textarea
                      rows={2}
                      value={draft.description || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, description: e.target.value })
                      }
                      placeholder="Concise message explaining the sponsored offer or partner resource..."
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        CTA Button Label
                      </label>
                      <input
                        type="text"
                        value={draft.ctaText || ''}
                        onChange={(e) => setDraft({ ...draft, ctaText: e.target.value })}
                        placeholder="Learn More"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Disclosure Badge
                      </label>
                      <input
                        type="text"
                        value={draft.disclosureLabel}
                        onChange={(e) =>
                          setDraft({ ...draft, disclosureLabel: e.target.value })
                        }
                        placeholder="Sponsored"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Image URL (Optional)
                      </label>
                      <input
                        type="text"
                        value={draft.imageUrl || ''}
                        onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                        placeholder="https://.../banner.png"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Icon / Emoji
                      </label>
                      <input
                        type="text"
                        value={draft.iconEmoji || ''}
                        onChange={(e) => setDraft({ ...draft, iconEmoji: e.target.value })}
                        placeholder="📢"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  {/* Link ID & UTM Tracking */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-800/80">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Link / Tracking ID
                      </label>
                      <input
                        type="text"
                        value={draft.linkId || ''}
                        onChange={(e) => setDraft({ ...draft, linkId: e.target.value })}
                        placeholder="LNK-2026-01"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        utm_source
                      </label>
                      <input
                        type="text"
                        value={draft.utmSource || ''}
                        onChange={(e) => setDraft({ ...draft, utmSource: e.target.value })}
                        placeholder="rxscholar"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        utm_medium
                      </label>
                      <input
                        type="text"
                        value={draft.utmMedium || ''}
                        onChange={(e) => setDraft({ ...draft, utmMedium: e.target.value })}
                        placeholder="banner"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        utm_campaign
                      </label>
                      <input
                        type="text"
                        value={draft.utmCampaign || ''}
                        onChange={(e) => setDraft({ ...draft, utmCampaign: e.target.value })}
                        placeholder="spring_promo"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Link rel Attribute
                      </label>
                      <input
                        type="text"
                        value={draft.relAttribute || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, relAttribute: e.target.value })
                        }
                        placeholder="sponsored noopener noreferrer"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                  </div>

                  {/* Color & Layout Customization */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-300">
                        Color Palette Presets & Custom Hex
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {COLOR_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                backgroundColor: preset.bg,
                                textColor: preset.text,
                                accentColor: preset.accent,
                                borderColor: preset.border,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                          >
                            {preset.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {[
                        { key: 'backgroundColor', label: 'Background' },
                        { key: 'textColor', label: 'Text Color' },
                        { key: 'accentColor', label: 'CTA Accent' },
                        { key: 'borderColor', label: 'Border' },
                      ].map((c) => {
                        const fieldKey = c.key as keyof typeof draft;
                        const val = String(draft[fieldKey] || '#0f172a');
                        return (
                          <div key={c.key}>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              {c.label}
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={/^#[0-9a-fA-F]{6}$/.test(val) ? val : '#0f172a'}
                                onChange={(e) =>
                                  setDraft({ ...draft, [fieldKey]: e.target.value })
                                }
                                className="w-8 h-8 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                              />
                              <input
                                type="text"
                                value={String(draft[fieldKey] || '')}
                                onChange={(e) =>
                                  setDraft({ ...draft, [fieldKey]: e.target.value })
                                }
                                className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-[11px]"
                              />
                            </div>
                          </div>
                        );
                      })}

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Layout Style
                        </label>
                        <select
                          value={draft.layoutVariant}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              layoutVariant: e.target.value as AdLayoutVariant,
                            })
                          }
                          className="w-full px-2.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-[11px]"
                        >
                          <option value="banner">Wide Banner</option>
                          <option value="standard">Standard Card</option>
                          <option value="compact">Compact Sidebar</option>
                          <option value="featured">Featured Block</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 5: Targeting, Priority & Scheduling */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
                <div className="font-bold text-white border-b border-slate-800 pb-2">
                  Targeting, Priority & Schedule
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Priority (1–100)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draft.priority}
                      onChange={(e) =>
                        setDraft({ ...draft, priority: Number(e.target.value) || 50 })
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Rotation Weight (1–10)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draft.weight}
                      onChange={(e) =>
                        setDraft({ ...draft, weight: Number(e.target.value) || 5 })
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Start Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={draft.startDate ? draft.startDate.slice(0, 10) : ''}
                      onChange={(e) =>
                        setDraft({ ...draft, startDate: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      End Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={draft.endDate ? draft.endDate.slice(0, 10) : ''}
                      onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                </div>

                {/* Target Pages/Tabs */}
                <div className="space-y-1.5">
                  <label className="block text-slate-300 font-semibold">
                    Target Pages / Modules
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {TARGET_TAB_OPTIONS.map((t) => {
                      const active = draft.targetTabs.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleDraftTargetTab(t.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                            active
                              ? 'bg-blue-600 border-blue-500 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Target Roles & Behavior */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="space-y-1.5">
                    <label className="block text-slate-300 font-semibold">
                      Target User Roles
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TARGET_ROLE_OPTIONS.map((r) => {
                        const active = draft.targetRoles.includes(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => toggleDraftTargetRole(r.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                              active
                                ? 'bg-emerald-600 border-emerald-500 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {r.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-slate-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.dismissible}
                        onChange={(e) =>
                          setDraft({ ...draft, dismissible: e.target.checked })
                        }
                      />
                      <span>Dismissible by User</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.openInNewTab}
                        onChange={(e) =>
                          setDraft({ ...draft, openInNewTab: e.target.checked })
                        }
                      />
                      <span>Open External Links in New Tab</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Saving...'
                      : editingId
                      ? 'Save Advertisement Changes'
                      : 'Create Advertisement'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

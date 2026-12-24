import React, { useState, useEffect } from 'react';
import {
  Layout,
  Save,
  Megaphone,
  BookOpen,
  CheckSquare,
  Pill,
  Newspaper,
  Microscope,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  HomepageConfig,
  HomepageAnnouncement,
  HomepageSectionConfig,
  NoteItem,
  MCQItem,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
} from '../../types';
import { INITIAL_HOMEPAGE_CONFIG } from '../../data/initialData';
import { DbService } from '../../services/dbService';

interface AdminHomepageManagerProps {
  notes: NoteItem[];
  mcqs: MCQItem[];
  drugs: DrugMonograph[];
  news: PharmaNewsItem[];
  research: ResearchItem[];
  onSetStatusMessage: (msg: string) => void;
}

const DEFAULT_ANNOUNCEMENT: HomepageAnnouncement = INITIAL_HOMEPAGE_CONFIG.announcements[0] || {
  id: 'anno-001',
  title: 'GPAT & NAPLEX 2026 Exam Prep Hub Active',
  message: 'New high-yield Previous Year Questions (PYQs) and clinical monographs have been published.',
  type: 'info',
  active: true,
  link: 'mcqs',
  createdAt: new Date().toISOString(),
};

function normalizeHomepageConfig(raw?: Partial<HomepageConfig> | null): HomepageConfig {
  const legacyAny = (raw || {}) as any;
  const fallbackAnnos = INITIAL_HOMEPAGE_CONFIG.announcements.length > 0
    ? INITIAL_HOMEPAGE_CONFIG.announcements
    : [DEFAULT_ANNOUNCEMENT];

  let announcements: HomepageAnnouncement[] =
    Array.isArray(raw?.announcements) && raw.announcements.length > 0
      ? raw.announcements.map((a, idx) => ({
          id: a?.id || `anno-${idx + 1}`,
          title: a?.title || '',
          message: a?.message || '',
          type: a?.type || 'info',
          active: typeof a?.active === 'boolean' ? a.active : true,
          link: a?.link || '',
          createdAt: a?.createdAt || new Date().toISOString(),
        }))
      : [...fallbackAnnos];

  // Gracefully migrate legacy announcementBanner shape if it existed in localStorage
  if (legacyAny.announcementBanner && (!raw?.announcements || raw.announcements.length === 0)) {
    announcements = [
      {
        ...DEFAULT_ANNOUNCEMENT,
        title: legacyAny.announcementBanner.badge || DEFAULT_ANNOUNCEMENT.title,
        message: legacyAny.announcementBanner.message || DEFAULT_ANNOUNCEMENT.message,
        active: Boolean(legacyAny.announcementBanner.enabled),
        link: legacyAny.announcementBanner.link || DEFAULT_ANNOUNCEMENT.link,
      },
    ];
  }

  const sections: HomepageSectionConfig[] =
    Array.isArray(raw?.sections) && raw.sections.length > 0
      ? raw.sections.map((s, idx) => ({
          id: s?.id || `section-${idx + 1}`,
          name: s?.name || `Section ${idx + 1}`,
          description: s?.description || '',
          enabled: typeof s?.enabled === 'boolean' ? s.enabled : true,
          order: typeof s?.order === 'number' ? s.order : idx + 1,
        }))
      : [...INITIAL_HOMEPAGE_CONFIG.sections];

  return {
    id: raw?.id || INITIAL_HOMEPAGE_CONFIG.id,
    featuredNoteIds:
      Array.isArray(raw?.featuredNoteIds) && raw.featuredNoteIds.length > 0
        ? raw.featuredNoteIds
        : legacyAny.featuredNoteId
        ? [legacyAny.featuredNoteId]
        : [...INITIAL_HOMEPAGE_CONFIG.featuredNoteIds],
    featuredMcqIds:
      Array.isArray(raw?.featuredMcqIds) && raw.featuredMcqIds.length > 0
        ? raw.featuredMcqIds
        : legacyAny.dailyMcqId
        ? [legacyAny.dailyMcqId]
        : [...INITIAL_HOMEPAGE_CONFIG.featuredMcqIds],
    featuredNewsIds:
      Array.isArray(raw?.featuredNewsIds) && raw.featuredNewsIds.length > 0
        ? raw.featuredNewsIds
        : legacyAny.featuredNewsId
        ? [legacyAny.featuredNewsId]
        : [...INITIAL_HOMEPAGE_CONFIG.featuredNewsIds],
    featuredResearchIds:
      Array.isArray(raw?.featuredResearchIds) && raw.featuredResearchIds.length > 0
        ? raw.featuredResearchIds
        : legacyAny.featuredResearchId
        ? [legacyAny.featuredResearchId]
        : [...INITIAL_HOMEPAGE_CONFIG.featuredResearchIds],
    featuredDrugId: raw?.featuredDrugId || INITIAL_HOMEPAGE_CONFIG.featuredDrugId || '',
    announcements,
    sections,
    updatedAt: raw?.updatedAt || new Date().toISOString(),
    updatedBy: raw?.updatedBy || INITIAL_HOMEPAGE_CONFIG.updatedBy,
  };
}

export const AdminHomepageManager: React.FC<AdminHomepageManagerProps> = ({
  notes = [],
  mcqs = [],
  drugs = [],
  news = [],
  research = [],
  onSetStatusMessage,
}) => {
  const [config, setConfig] = useState<HomepageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    DbService.getHomepageConfig()
      .then((cfg) => {
        if (!mounted) return;
        setConfig(normalizeHomepageConfig(cfg));
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setConfig(normalizeHomepageConfig(INITIAL_HOMEPAGE_CONFIG));
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;

    setSaving(true);
    setSaveError(null);
    try {
      await DbService.saveHomepageConfig(config);
      onSetStatusMessage('Homepage layout and featured content saved successfully!');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save homepage configuration');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return (
      <div className="py-16 text-center text-slate-400 text-xs">
        Loading homepage configuration...
      </div>
    );
  }

  const primaryAnnouncement: HomepageAnnouncement = config.announcements?.[0] || DEFAULT_ANNOUNCEMENT;

  const updatePrimaryAnnouncement = (patch: Partial<HomepageAnnouncement>) => {
    const rest = (config.announcements || []).slice(1);
    setConfig({
      ...config,
      announcements: [{ ...primaryAnnouncement, ...patch }, ...rest],
    });
  };

  const setPrimaryFeaturedId = (
    field: 'featuredNoteIds' | 'featuredMcqIds' | 'featuredNewsIds' | 'featuredResearchIds',
    value: string
  ) => {
    const existing = Array.isArray(config[field]) ? config[field] : [];
    const rest = existing.filter((id) => id !== value);
    setConfig({
      ...config,
      [field]: value ? [value, ...rest] : rest,
    });
  };

  const handleToggleSection = (sectionId: string) => {
    setConfig({
      ...config,
      sections: (config.sections || []).map((s) =>
        s.id === sectionId ? { ...s, enabled: !s.enabled } : s
      ),
    });
  };

  const sortedSections = [...(config.sections || [])].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-800 font-serif flex items-center gap-2">
            <Layout className="w-5 h-5 text-indigo-600" />
            <span>Homepage Layout & Featured Content Curator</span>
          </h3>
          <p className="text-xs text-slate-500">
            Control the public landing page hero announcement banner, spotlighted monographs, daily question, and section visibility.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving Changes...' : 'Save Configuration'}</span>
        </button>
      </div>

      {saveError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Homepage layout configuration updated successfully across RxScholar.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Announcement Banner Settings */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-purple-600" />
              <h4 className="text-sm font-bold text-slate-800 font-serif">
                Global Header Announcement Banner
              </h4>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(primaryAnnouncement.active)}
                onChange={(e) => updatePrimaryAnnouncement({ active: e.target.checked })}
                className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
              />
              <span>Banner Active</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Announcement Title / Badge
              </label>
              <input
                type="text"
                value={primaryAnnouncement.title || ''}
                onChange={(e) => updatePrimaryAnnouncement({ title: e.target.value })}
                placeholder="e.g. BOARD EXAM ALERT"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Alert Style
              </label>
              <select
                value={primaryAnnouncement.type || 'info'}
                onChange={(e) =>
                  updatePrimaryAnnouncement({
                    type: e.target.value as HomepageAnnouncement['type'],
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white font-medium"
              >
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="alert">Alert</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Destination Route
              </label>
              <input
                type="text"
                value={primaryAnnouncement.link || ''}
                onChange={(e) => updatePrimaryAnnouncement({ link: e.target.value })}
                placeholder="e.g. mcqs, notes, drugs"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block font-semibold text-slate-700 mb-1">
                Banner Message Text
              </label>
              <input
                type="text"
                value={primaryAnnouncement.message || ''}
                onChange={(e) => updatePrimaryAnnouncement({ message: e.target.value })}
                placeholder="e.g. GPAT 2026 High-Yield Revision Modules & Clinical Case Series Now Published"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 2. Spotlighted Featured Items */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h4 className="text-sm font-bold text-slate-800 font-serif">
              Curated Featured Items (Homepage Highlights)
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Featured Note */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                <span>Featured Study Note</span>
              </label>
              <select
                value={config.featuredNoteIds?.[0] || ''}
                onChange={(e) => setPrimaryFeaturedId('featuredNoteIds', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white font-medium"
              >
                {notes.length === 0 && <option value="">No study notes available</option>}
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    [{(n.subjectId || 'general').toUpperCase()}] {n.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Featured MCQ */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-amber-600" />
                <span>Daily Practice MCQ Question</span>
              </label>
              <select
                value={config.featuredMcqIds?.[0] || ''}
                onChange={(e) => setPrimaryFeaturedId('featuredMcqIds', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white font-medium"
              >
                {mcqs.length === 0 && <option value="">No MCQs available</option>}
                {mcqs.map((m) => (
                  <option key={m.id} value={m.id}>
                    [{(m.subjectId || 'general').toUpperCase()}] {(m.question || '').substring(0, 60)}...
                  </option>
                ))}
              </select>
            </div>

            {/* Featured Drug */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5 text-purple-600" />
                <span>Spotlight Drug Monograph</span>
              </label>
              <select
                value={config.featuredDrugId || ''}
                onChange={(e) =>
                  setConfig({ ...config, featuredDrugId: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white font-medium"
              >
                {drugs.length === 0 && <option value="">No monographs available</option>}
                {drugs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.genericName} ({d.therapeuticClass})
                  </option>
                ))}
              </select>
            </div>

            {/* Featured News */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Newspaper className="w-3.5 h-3.5 text-blue-600" />
                <span>Headline Pharma News Item</span>
              </label>
              <select
                value={config.featuredNewsIds?.[0] || ''}
                onChange={(e) => setPrimaryFeaturedId('featuredNewsIds', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white font-medium"
              >
                {news.length === 0 && <option value="">No news articles available</option>}
                {news.map((n) => (
                  <option key={n.id} value={n.id}>
                    [{n.category}] {n.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Featured Research */}
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Microscope className="w-3.5 h-3.5 text-teal-600" />
                <span>Spotlight Pharma Research Paper</span>
              </label>
              <select
                value={config.featuredResearchIds?.[0] || ''}
                onChange={(e) => setPrimaryFeaturedId('featuredResearchIds', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white font-medium"
              >
                {research.length === 0 && <option value="">No research papers available</option>}
                {research.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.category}] {r.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 3. Section Visibility & Customization */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-slate-600" />
              <h4 className="text-sm font-bold text-slate-800 font-serif">
                Homepage Module Display Controls
              </h4>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              {sortedSections.filter((s) => s.enabled).length} / {sortedSections.length} Visible
            </span>
          </div>

          <div className="space-y-2.5">
            {sortedSections.map((sec) => (
              <div
                key={sec.id}
                className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-800">{sec.name}</p>
                  {sec.description && (
                    <p className="text-[11px] text-slate-500 truncate">{sec.description}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleSection(sec.id)}
                  className={`px-3 py-1.5 rounded-full font-bold text-[10px] flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                    sec.enabled
                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                      : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                  }`}
                >
                  {sec.enabled ? (
                    <>
                      <Eye className="w-3 h-3" />
                      <span>Visible</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3" />
                      <span>Hidden</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Save button footer */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save & Publish Homepage Config'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Crown,
  FileText,
  History,
  LayoutTemplate,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AdminSession } from '../../../types';
import type {
  CitationStyleKey,
  NaturalWritingMode,
  WritingDocumentTypeDefinition,
  WritingPromptConfig,
  WritingSettingsDoc,
  WritingTemplateDefinition,
} from '../../../types/writingStudioTypes';
import {
  CITATION_STYLES_CATALOG,
  NATURAL_WRITING_MODES_META,
} from '../../../data/writingStudioCatalog';
import { WritingStudioClientService } from '../../../services/writingStudioFirestoreService';
import { StudioService } from '../../../services/studioService';
import { AdminWritingPricingManager } from '../../studio/AdminWritingPricingManager';
import { AdminAIDetectorManager } from '../../ai-detector/AdminAIDetectorManager';

type AdminWritingSubTab =
  | 'doc-types'
  | 'templates'
  | 'ai-controls'
  | 'prompts'
  | 'quotas-pricing'
  | 'analytics'
  | 'ai-detector';

interface AdminWritingStudioManagerProps {
  session: AdminSession;
  onStatusMessage?: (msg: string) => void;
}

export const AdminWritingStudioManager: React.FC<AdminWritingStudioManagerProps> = ({
  session,
  onStatusMessage,
}) => {
  const [subTab, setSubTab] = useState<AdminWritingSubTab>('doc-types');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localStatus, setLocalStatus] = useState<string | null>(null);

  const [settings, setSettings] = useState<WritingSettingsDoc | null>(null);
  const [docTypes, setDocTypes] = useState<WritingDocumentTypeDefinition[]>([]);
  const [templates, setTemplates] = useState<WritingTemplateDefinition[]>([]);
  const [prompts, setPrompts] = useState<WritingPromptConfig[]>([]);
  const [analytics, setAnalytics] = useState<Record<string, any>>({});

  // Filter / Edit states
  const [typeSearch, setTypeSearch] = useState('');
  const [typeCategoryFilter, setTypeCategoryFilter] = useState('all');
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeCategory, setNewTypeCategory] = useState<'research' | 'academic' | 'clinical' | 'pharma' | 'general'>('academic');
  const [newTypeDesc, setNewTypeDesc] = useState('');

  // Template form
  const [newTplName, setNewTplName] = useState('');
  const [newTplInst, setNewTplInst] = useState('');
  const [newTplKind, setNewTplKind] = useState<WritingTemplateDefinition['formatKind']>('university-thesis');
  const [newTplDocType, setNewTplDocType] = useState('research-paper');
  const [newTplCitation, setNewTplCitation] = useState<CitationStyleKey>('Vancouver');

  // Prompt Editor
  const [selectedPromptId, setSelectedPromptId] = useState<string>('');
  const [promptEditSys, setPromptEditSys] = useState('');
  const [promptEditUser, setPromptEditUser] = useState('');
  const [promptChangeNote, setPromptChangeNote] = useState('');
  const [promptVersions, setPromptVersions] = useState<Array<Record<string, any>>>([]);

  const notify = (msg: string) => {
    setLocalStatus(msg);
    onStatusMessage?.(msg);
    setTimeout(() => setLocalStatus(null), 3500);
  };

  const isSuper = session.role === 'SUPER_ADMIN';
  const perms = session.permissions;
  const canDo = (key: keyof NonNullable<typeof perms>) =>
    isSuper || Boolean(perms?.manageWritingStudio) || Boolean(perms?.[key]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await WritingStudioClientService.adminGetOverview();
      setSettings(data.settings);
      setDocTypes(data.documentTypes || []);
      setTemplates(data.templates || []);
      setPrompts(data.prompts || []);
      setAnalytics(data.analytics || {});
      if (data.prompts?.length && !selectedPromptId) {
        const first = data.prompts[0];
        setSelectedPromptId(first.id);
        setPromptEditSys(first.systemInstruction);
        setPromptEditUser(first.userPromptTemplate);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Writing Studio Admin controls.');
    } finally {
      setLoading(false);
    }
  }, [selectedPromptId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const p = prompts.find((item) => item.id === selectedPromptId);
    if (p) {
      setPromptEditSys(p.systemInstruction);
      setPromptEditUser(p.userPromptTemplate);
      WritingStudioClientService.adminGetPromptVersions(p.id)
        .then(setPromptVersions)
        .catch(() => setPromptVersions([]));
    }
  }, [selectedPromptId, prompts]);

  const filteredDocTypes = useMemo(() => {
    return docTypes.filter((dt) => {
      if (typeCategoryFilter !== 'all' && dt.category !== typeCategoryFilter) return false;
      if (typeSearch.trim()) {
        const q = typeSearch.toLowerCase();
        return (
          dt.label.toLowerCase().includes(q) ||
          dt.id.toLowerCase().includes(q) ||
          dt.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [docTypes, typeCategoryFilter, typeSearch]);

  const handleToggleDocType = async (dt: WritingDocumentTypeDefinition) => {
    setSaving(true);
    try {
      const updated = await WritingStudioClientService.adminSaveDocType({
        ...dt,
        isEnabled: !dt.isEnabled,
      });
      setDocTypes((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notify(`${updated.label} ${updated.isEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update document type.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomDocType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeLabel.trim()) return;
    setSaving(true);
    try {
      const id = newTypeLabel
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const created = await WritingStudioClientService.adminSaveDocType({
        id,
        label: newTypeLabel.trim(),
        category: newTypeCategory,
        legacyCategory: newTypeCategory === 'clinical' || newTypeCategory === 'pharma' ? newTypeCategory : 'academic',
        description: newTypeDesc.trim() || `Custom ${newTypeLabel.trim()} academic template`,
        isCustom: true,
        isEnabled: true,
      });
      setDocTypes((prev) => [...prev, created]);
      setNewTypeLabel('');
      setNewTypeDesc('');
      notify(`Added document type "${created.label}".`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create document type.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim()) return;
    setSaving(true);
    try {
      const created = await WritingStudioClientService.adminSaveTemplate({
        name: newTplName.trim(),
        institutionOrJournal: newTplInst.trim() || 'RxScholar Institutional Standard',
        description: `Admin-managed ${newTplKind} layout template`,
        category: newTplKind === 'clinical-case' ? 'clinical' : newTplKind === 'regulatory-sop' ? 'pharma' : 'research',
        documentType: newTplDocType,
        formatKind: newTplKind,
        citationStyle: newTplCitation,
        pageLayout: {
          fontFamily: 'Times New Roman',
          fontSize: '12pt',
          lineSpacing: '1.5',
          margins: '1 inch',
          showToc: newTplKind === 'university-thesis',
          showPageNumbers: true,
        },
        sections: [
          { key: 'title-page', title: 'Title & Metadata', starterContent: '', targetWords: 100 },
          { key: 'introduction', title: 'Introduction / Background', starterContent: '', targetWords: 500 },
          { key: 'methods', title: 'Methodology / Protocol', starterContent: '', targetWords: 700 },
          { key: 'results', title: 'Results / Clinical Findings', starterContent: '', targetWords: 700 },
          { key: 'conclusion', title: 'Conclusion & References', starterContent: '', targetWords: 300 },
        ],
        isActive: true,
      });
      setTemplates((prev) => [...prev, created]);
      setNewTplName('');
      setNewTplInst('');
      notify(`Template "${created.name}" created.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create template.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTemplate = async (tpl: WritingTemplateDefinition) => {
    setSaving(true);
    try {
      const updated = await WritingStudioClientService.adminSaveTemplate({
        ...tpl,
        isActive: !tpl.isActive,
      });
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      notify(`Template "${updated.name}" ${updated.isActive ? 'activated' : 'paused'}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to toggle template.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    setSaving(true);
    try {
      await WritingStudioClientService.adminDeleteTemplate(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      notify('Template deleted.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete template.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (patch: Partial<WritingSettingsDoc>) => {
    if (!settings) return;
    setSaving(true);
    try {
      const next = await WritingStudioClientService.adminSaveSettings(patch);
      setSettings(next);
      notify('Writing Studio settings updated.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrompt = async () => {
    const activePrompt = prompts.find((p) => p.id === selectedPromptId);
    if (!activePrompt) return;
    setSaving(true);
    try {
      const saved = await WritingStudioClientService.adminSavePrompt({
        ...activePrompt,
        systemInstruction: promptEditSys,
        userPromptTemplate: promptEditUser,
        changeNote: promptChangeNote.trim() || 'Admin prompt revision',
      });
      setPrompts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      setPromptChangeNote('');
      const versions = await WritingStudioClientService.adminGetPromptVersions(saved.id);
      setPromptVersions(versions);
      notify(`Saved prompt "${saved.name}" (v${saved.currentVersion}).`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update prompt.');
    } finally {
      setSaving(false);
    }
  };

  const handleRollbackPrompt = async (version: number) => {
    if (!selectedPromptId) return;
    setSaving(true);
    try {
      const restored = await WritingStudioClientService.adminRollbackPrompt(selectedPromptId, version);
      setPrompts((prev) => prev.map((p) => (p.id === restored.id ? restored : p)));
      setPromptEditSys(restored.systemInstruction);
      setPromptEditUser(restored.userPromptTemplate);
      notify(`Rolled back prompt to v${version}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Prompt rollback failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-sky-400 mx-auto" />
        <p className="text-xs text-slate-400 mt-2">Loading Writing Studio Admin Controls...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Navigation */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-sky-400" />
              <span>Writing Studio Management Console</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Control all 95+ document types, institutional templates, Gemini writing prompts, Natural Writing modes, tier limits, and real usage metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
          {(
            [
              { id: 'doc-types', label: `Document Types (${docTypes.length})`, icon: BookOpen, perm: 'manageDocumentTypes' },
              { id: 'templates', label: `Templates (${templates.length})`, icon: LayoutTemplate, perm: 'manageTemplates' },
              { id: 'ai-controls', label: 'AI Tools & Natural Modes', icon: Sliders, perm: 'manageAIWritingSettings' },
              { id: 'prompts', label: 'Prompts & Versioning', icon: Sparkles, perm: 'manageWritingPrompts' },
              { id: 'quotas-pricing', label: 'Tier Quotas & Pricing', icon: Crown, perm: 'manageWritingMembership' },
              { id: 'analytics', label: 'Usage & Cost Analytics', icon: Activity, perm: 'viewWritingAnalytics' },
              { id: 'ai-detector', label: 'AI Detector Management', icon: ShieldAlert, perm: 'manageAIWritingSettings' },
            ] as const
          ).map((tab) => {
            if (!canDo(tab.perm)) return null;
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-700 text-rose-200 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold px-2 cursor-pointer">×</button>
        </div>
      )}

      {localStatus && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{localStatus}</span>
        </div>
      )}

      {/* 1. Document Type Manager */}
      {subTab === 'doc-types' && canDo('manageDocumentTypes') && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <form onSubmit={handleCreateCustomDocType} className="grid grid-cols-1 md:grid-cols-12 gap-2 pb-4 border-b border-slate-800 text-xs">
            <input
              type="text"
              value={newTypeLabel}
              onChange={(e) => setNewTypeLabel(e.target.value)}
              placeholder="New document type name (e.g. Stability Protocol Summary)"
              className="md:col-span-4 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            />
            <select
              value={newTypeCategory}
              onChange={(e) => setNewTypeCategory(e.target.value as any)}
              className="md:col-span-2 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            >
              <option value="research">Research</option>
              <option value="academic">Academic</option>
              <option value="clinical">Clinical</option>
              <option value="pharma">Pharma QA</option>
              <option value="general">General</option>
            </select>
            <input
              type="text"
              value={newTypeDesc}
              onChange={(e) => setNewTypeDesc(e.target.value)}
              placeholder="Short description..."
              className="md:col-span-4 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            />
            <button
              type="submit"
              disabled={saving || !newTypeLabel.trim()}
              className="md:col-span-2 px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add Type
            </button>
          </form>

          <div className="flex flex-wrap gap-2 items-center justify-between text-xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={typeSearch}
                onChange={(e) => setTypeSearch(e.target.value)}
                placeholder="Search document types..."
                className="w-full pl-8 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
              />
            </div>
            <select
              value={typeCategoryFilter}
              onChange={(e) => setTypeCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            >
              <option value="all">All Categories ({docTypes.length})</option>
              <option value="research">Research</option>
              <option value="academic">Academic</option>
              <option value="clinical">Clinical</option>
              <option value="pharma">Pharma Industry</option>
              <option value="general">General</option>
              <option value="presentation">Presentations</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
            {filteredDocTypes.map((dt) => (
              <div
                key={dt.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{dt.label}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {dt.category} • {dt.defaultSections?.length || 0} sections • {dt.recommendedCitationStyle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleDocType(dt)}
                  className={`px-2 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                    dt.isEnabled !== false
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {dt.isEnabled !== false ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Template Manager */}
      {subTab === 'templates' && canDo('manageTemplates') && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <form onSubmit={handleCreateTemplate} className="grid grid-cols-1 md:grid-cols-12 gap-2 pb-4 border-b border-slate-800 text-xs">
            <input
              type="text"
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
              placeholder="Template name (e.g. PCI M.Pharm Thesis Format)"
              className="md:col-span-3 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            />
            <input
              type="text"
              value={newTplInst}
              onChange={(e) => setNewTplInst(e.target.value)}
              placeholder="University / Journal / Standard"
              className="md:col-span-3 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            />
            <select
              value={newTplKind}
              onChange={(e) => setNewTplKind(e.target.value as any)}
              className="md:col-span-2 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            >
              <option value="university-thesis">University Thesis</option>
              <option value="journal-manuscript">Journal Manuscript</option>
              <option value="clinical-case">Clinical Case (CARE)</option>
              <option value="regulatory-sop">Regulatory / ICH</option>
            </select>
            <select
              value={newTplCitation}
              onChange={(e) => setNewTplCitation(e.target.value as CitationStyleKey)}
              className="md:col-span-2 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
            >
              {CITATION_STYLES_CATALOG.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving || !newTplName.trim()}
              className="md:col-span-2 px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add Template
            </button>
          </form>

          <div className="space-y-2.5">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-white">{tpl.name}</div>
                  <div className="text-slate-400">
                    {tpl.institutionOrJournal} • {tpl.formatKind} • {tpl.citationStyle} • {tpl.sections.length} sections
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleTemplate(tpl)}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                      tpl.isActive
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {tpl.isActive ? 'Active' : 'Paused'}
                  </button>
                  {!tpl.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="p-1.5 rounded bg-rose-950/60 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                      title="Delete template"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. AI Writing Controls */}
      {subTab === 'ai-controls' && settings && canDo('manageAIWritingSettings') && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <div className="font-bold text-white text-sm">Global Writing Studio Availability</div>
              <div className="text-slate-400">Toggle user access to the entire Writing Studio workspace</div>
            </div>
            <button
              type="button"
              onClick={() => handleSaveSettings({ studioEnabled: !settings.studioEnabled })}
              className={`px-4 py-2 rounded-lg font-bold cursor-pointer ${
                settings.studioEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {settings.studioEnabled ? 'Studio Enabled' : 'Studio Paused'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Primary Gemini Model</label>
              <input
                type="text"
                value={settings.defaultModel}
                onChange={(e) => setSettings({ ...settings, defaultModel: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Fallback Gemini Model</label>
              <input
                type="text"
                value={settings.fallbackModel}
                onChange={(e) => setSettings({ ...settings, fallbackModel: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-200">Enabled Writing Tools</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {Object.entries(settings.enabledTools).map(([key, enabled]) => (
                <label
                  key={key}
                  className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between cursor-pointer"
                >
                  <span className="capitalize text-slate-200">{key.replace(/([A-Z])/g, ' $1')}</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        enabledTools: { ...settings.enabledTools, [key]: e.target.checked },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-200">Allowed Natural Writing Refinement Modes</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {NATURAL_WRITING_MODES_META.map((modeMeta) => {
                const modeKey = modeMeta.id;
                const active = settings.naturalWritingModesEnabled.includes(modeKey);
                return (
                  <label
                    key={modeKey}
                    className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>{modeMeta.label}</span>
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...settings.naturalWritingModesEnabled, modeKey]
                          : settings.naturalWritingModesEnabled.filter((m) => m !== modeKey);
                        setSettings({ ...settings, naturalWritingModesEnabled: next });
                      }}
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-800">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireMedicalDisclaimer}
                onChange={(e) => setSettings({ ...settings, requireMedicalDisclaimer: e.target.checked })}
              />
              Require clinical de-identification &amp; non-diagnostic banners
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireRegulatoryDraftBanner}
                onChange={(e) => setSettings({ ...settings, requireRegulatoryDraftBanner: e.target.checked })}
              />
              Require Pharma QA / regulatory draft notices
            </label>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              handleSaveSettings({
                defaultModel: settings.defaultModel,
                fallbackModel: settings.fallbackModel,
                enabledTools: settings.enabledTools,
                naturalWritingModesEnabled: settings.naturalWritingModesEnabled,
                requireMedicalDisclaimer: settings.requireMedicalDisclaimer,
                requireRegulatoryDraftBanner: settings.requireRegulatoryDraftBanner,
              })
            }
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save AI Writing Controls
          </button>
        </div>
      )}

      {/* 4. Prompt Manager & Version Rollback */}
      {subTab === 'prompts' && canDo('manageWritingPrompts') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="font-bold text-slate-200 pb-2 border-b border-slate-800">
              Registered Writing Prompts ({prompts.length})
            </div>
            {prompts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPromptId(p.id)}
                className={`w-full p-2.5 rounded-lg text-left border transition cursor-pointer ${
                  selectedPromptId === p.id
                    ? 'bg-sky-950/60 border-sky-600 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="font-semibold">{p.name}</div>
                <div className="text-[11px] text-slate-400">
                  Tool: {p.toolKey} • v{p.currentVersion}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">System Instruction</label>
              <textarea
                rows={4}
                value={promptEditSys}
                onChange={(e) => setPromptEditSys(e.target.value)}
                className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">User Prompt Template</label>
              <textarea
                rows={6}
                value={promptEditUser}
                onChange={(e) => setPromptEditUser(e.target.value)}
                className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 font-mono"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={promptChangeNote}
                onChange={(e) => setPromptChangeNote(e.target.value)}
                placeholder="Revision note (e.g. tightened citation grounding rule)"
                className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePrompt}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save New Version
              </button>
            </div>

            {promptVersions.length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="font-bold text-slate-300 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Version History &amp; Rollback
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {promptVersions.map((ver) => (
                    <div
                      key={ver.id}
                      className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-sky-400">v{ver.version}</span>{' '}
                        <span className="text-slate-300">{ver.changeNote}</span>
                        <div className="text-[11px] text-slate-500">
                          {ver.changedBy} • {new Date(ver.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRollbackPrompt(ver.version)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Rollback
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Membership Tier Limits & Pricing */}
      {subTab === 'quotas-pricing' && settings && canDo('manageWritingMembership') && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
            <div className="font-bold text-white text-sm">
              Server-Enforced Membership Tier Quotas
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['free', 'premium', 'professional'] as const).map((tier) => {
                const cfg = settings.tierLimits[tier];
                return (
                  <div key={tier} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="font-bold text-sky-400 uppercase">{tier} Plan</div>
                    <div>
                      <label className="block text-slate-400 mb-1">Daily AI Requests</label>
                      <input
                        type="number"
                        value={cfg.dailyAiRequests}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            tierLimits: {
                              ...settings.tierLimits,
                              [tier]: { ...cfg, dailyAiRequests: Number(e.target.value) || 0 },
                            },
                          })
                        }
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Max Stored Documents</label>
                      <input
                        type="number"
                        value={cfg.maxDocuments}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            tierLimits: {
                              ...settings.tierLimits,
                              [tier]: { ...cfg, maxDocuments: Number(e.target.value) || 0 },
                            },
                          })
                        }
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-slate-100"
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.allowDocxExport}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            tierLimits: {
                              ...settings.tierLimits,
                              [tier]: { ...cfg, allowDocxExport: e.target.checked },
                            },
                          })
                        }
                      />
                      Allow Real Word (.docx) Export
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.allowPdfExport}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            tierLimits: {
                              ...settings.tierLimits,
                              [tier]: { ...cfg, allowPdfExport: e.target.checked },
                            },
                          })
                        }
                      />
                      Allow Print / PDF Export
                    </label>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveSettings({ tierLimits: settings.tierLimits })}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Tier Quotas
            </button>
          </div>

          <AdminWritingPricingManager
            pricingConfig={StudioService.getPricingConfig()}
            membershipPlans={StudioService.getMembershipPlans()}
            transactions={StudioService.getTransactions()}
            onSavePricingConfig={() => notify('Studio pricing configuration updated.')}
            onSaveMembershipPlans={() => notify('Membership plans updated.')}
          />
        </div>
      )}

      {/* 6. Real Measured Usage & Cost Analytics */}
      {subTab === 'analytics' && canDo('viewWritingAnalytics') && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <div className="font-bold text-white text-sm">
            Measured Writing Studio Usage &amp; Cost Telemetry
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-slate-400">Active Documents</div>
              <div className="text-xl font-bold text-white font-mono mt-1">{analytics.activeDocuments ?? 0}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-slate-400">Saved References</div>
              <div className="text-xl font-bold text-emerald-400 font-mono mt-1">{analytics.totalReferences ?? 0}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-slate-400">AI Actions Logged</div>
              <div className="text-xl font-bold text-sky-400 font-mono mt-1">{analytics.totalAiRequests ?? 0}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-slate-400">Measured Token Cost</div>
              <div className="text-xl font-bold text-amber-400 font-mono mt-1">
                ${Number(analytics.totalEstimatedCostUsd || 0).toFixed(4)}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="font-semibold text-slate-200">Breakdown by AI Action</div>
            {Object.keys(analytics.byAction || {}).length === 0 ? (
              <p className="text-slate-400">
                No Gemini Writing Studio calls recorded yet. Usage counts and token costs appear automatically when users invoke AI writing tools.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(analytics.byAction).map(([action, count]) => (
                  <div key={action} className="p-2.5 rounded bg-slate-900 border border-slate-800 flex justify-between">
                    <span className="text-slate-300">{action}</span>
                    <span className="font-bold text-white font-mono">{String(count)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* 7. AI Writing Detector Management */}
      {subTab === 'ai-detector' && canDo('manageAIWritingSettings') && (
        <AdminAIDetectorManager
          embeddedInAdminPanel={true}
          session={session}
          onStatusMessage={notify}
        />
      )}
    </div>
  );
};

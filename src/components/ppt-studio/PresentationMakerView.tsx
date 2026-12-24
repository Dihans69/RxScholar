import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  Box,
  Copy,
  FileText,
  FlaskConical,
  FolderOpen,
  LayoutTemplate,
  Loader2,
  Play,
  Plus,
  Presentation,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  CURATED_3D_MODELS_CATALOG,
  PRESENTATION_PURPOSES,
} from '../../data/presentationPresets';
import { importPptxFromArrayBuffer } from '../../services/pptxExportImportService';
import {
  PresentationClientService,
  type PresentationBootstrapPayload,
} from '../../services/presentationService';
import type {
  Presentation3DModelItem,
  PresentationDocument,
  PresentationInputMode,
  PresentationTemplateConfig,
} from '../../types/presentationTypes';
import { PresentationCreationWizard } from './PresentationCreationWizard';
import { SlideEditorWorkspace } from './SlideEditorWorkspace';

interface PresentationMakerViewProps {
  initialPresentationId?: string;
}

export const PresentationMakerView: React.FC<PresentationMakerViewProps> = ({
  initialPresentationId,
}) => {
  const [bootstrap, setBootstrap] = useState<PresentationBootstrapPayload | null>(null);
  const [presentations, setPresentations] = useState<PresentationDocument[]>([]);
  const [models3D, setModels3D] = useState<Presentation3DModelItem[]>(CURATED_3D_MODELS_CATALOG);
  const [templates, setTemplates] = useState<PresentationTemplateConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Views
  const [activeDeck, setActiveDeck] = useState<PresentationDocument | null>(null);
  const [wizardMode, setWizardMode] = useState<PresentationInputMode | null>(null);
  const [wizardTemplate, setWizardTemplate] = useState<PresentationTemplateConfig | null>(null);
  const [activeSection, setActiveSection] = useState<'library' | 'templates' | '3d-gallery' | 'trash'>('library');

  // Filter / Search / Sort
  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'title' | 'createdAt'>('updatedAt');
  const [importingPptx, setImportingPptx] = useState(false);
  const pptxInputRef = useRef<HTMLInputElement | null>(null);

  const loadBootstrap = async (includeTrash = false) => {
    setLoading(true);
    try {
      const data = await PresentationClientService.bootstrap(includeTrash);
      setBootstrap(data);
      setPresentations(data.presentations || []);
      setTemplates(data.templates || []);
      if (data.models3D?.length) setModels3D(data.models3D);
      if (initialPresentationId) {
        const match = (data.presentations || []).find((p) => p.id === initialPresentationId);
        if (match) setActiveDeck(match);
      }
    } catch (err: any) {
      setNotice(err?.message || 'Unable to connect to Presentation Studio backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap(true);
  }, []);

  const filteredDecks = useMemo(() => {
    const showDeleted = activeSection === 'trash';
    let list = presentations.filter((p) => Boolean(p.isDeleted) === showDeleted);
    if (purposeFilter !== 'all') {
      list = list.filter((p) => p.purpose === purposeFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q) ||
          p.purpose.toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'createdAt') return (b.createdAt || '').localeCompare(a.createdAt || '');
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }, [presentations, activeSection, purposeFilter, search, sortBy]);

  const handleImportPptx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingPptx(true);
    setNotice(null);
    try {
      const buf = await file.arrayBuffer();
      const { presentation, importWarnings } = await importPptxFromArrayBuffer(
        buf,
        file.name,
        bootstrap?.actor?.uid || 'local_user'
      );
      const saved = await PresentationClientService.savePresentation(
        { ...presentation, id: undefined },
        `Imported from ${file.name}`
      );
      setPresentations((prev) => [saved, ...prev]);
      setActiveDeck(saved);
      if (importWarnings.length > 0) {
        setNotice(`Imported "${file.name}" (${importWarnings.length} compatibility notes).`);
      }
    } catch (err: any) {
      setNotice(err?.message || 'PPTX import failed.');
    } finally {
      setImportingPptx(false);
      if (pptxInputRef.current) pptxInputRef.current.value = '';
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const copy = await PresentationClientService.duplicatePresentation(id);
      setPresentations((prev) => [copy, ...prev]);
    } catch (err: any) {
      setNotice(err?.message || 'Failed to duplicate deck.');
    }
  };

  const handleDelete = async (id: string, permanent = false) => {
    try {
      await PresentationClientService.deletePresentation(id, permanent);
      if (permanent) {
        setPresentations((prev) => prev.filter((p) => p.id !== id));
      } else {
        setPresentations((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isDeleted: true, deletedAt: new Date().toISOString() } : p))
        );
      }
    } catch (err: any) {
      setNotice(err?.message || 'Delete failed.');
    }
  };

  const handleRestore = async (id: string) => {
    try {
      const restored = await PresentationClientService.restorePresentation(id);
      setPresentations((prev) => prev.map((p) => (p.id === id ? restored : p)));
    } catch (err: any) {
      setNotice(err?.message || 'Restore failed.');
    }
  };

  // Active Full Slide Editor View
  if (activeDeck) {
    return (
      <SlideEditorWorkspace
        initialDeck={activeDeck}
        modelsCatalog={models3D}
        allowCustom3DUpload={bootstrap?.settings?.allowCustom3DUploads !== false}
        allowVideoRecording={bootstrap?.settings?.allowVideoRecording !== false}
        onModelUploaded={(m) => setModels3D((prev) => [m, ...prev])}
        onDeckSaved={(updated) => {
          setPresentations((prev) => {
            const exists = prev.some((p) => p.id === updated.id);
            return exists
              ? prev.map((p) => (p.id === updated.id ? updated : p))
              : [updated, ...prev];
          });
        }}
        onExitEditor={() => {
          setActiveDeck(null);
          loadBootstrap(true);
        }}
      />
    );
  }

  // AI Creation Wizard View
  if (wizardMode !== null) {
    return (
      <div className="max-w-5xl mx-auto">
        <PresentationCreationWizard
          bootstrap={bootstrap}
          initialMode={wizardMode}
          initialTemplate={wizardTemplate}
          onCancel={() => {
            setWizardMode(null);
            setWizardTemplate(null);
          }}
          onCreated={(created) => {
            setWizardMode(null);
            setWizardTemplate(null);
            setPresentations((prev) => [created, ...prev]);
            setActiveDeck(created);
          }}
        />
      </div>
    );
  }

  if (bootstrap?.settings?.featureEnabled === false) {
    return (
      <div className="max-w-2xl mx-auto mt-10 p-6 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-center space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          PPT &amp; Slide Maker Paused by Administrator
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          This studio module is temporarily disabled in Admin Panel settings.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Studio Header */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-7 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-teal-400">
            <Presentation className="w-4 h-4" />
            <span>RXSCHOLAR · AI PPT, ANIMATION &amp; 3D PRESENTATION STUDIO</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Academic &amp; Scientific Slide Maker
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Generate research defenses, pharmacy seminars, clinical cases, animated scientific figures, and interactive 3D formulation presentations — with genuine OOXML PPTX export &amp; import.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={pptxInputRef}
            type="file"
            accept=".pptx"
            onChange={handleImportPptx}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => pptxInputRef.current?.click()}
            disabled={importingPptx}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {importingPptx ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Import .PPTX
          </button>
          <button
            type="button"
            onClick={() => {
              setWizardTemplate(null);
              setWizardMode('topic');
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Create Presentation
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Quick Converter Workflows (Topic, Paper, PDF, Thesis/Writing Studio, Notes, 3D, Charts) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Topic to PPT', sub: 'Instant AI deck', mode: 'topic' as PresentationInputMode, icon: Wand2 },
          { label: 'PDF / DOCX / CSV', sub: 'File to slides + charts', mode: 'pdf' as PresentationInputMode, icon: FileText },
          { label: 'Research Paper to PPT', sub: 'Defense & journal club', mode: 'research-paper' as PresentationInputMode, icon: FlaskConical },
          { label: 'Writing Studio to PPT', sub: 'Thesis & manuscripts', mode: 'writing-studio' as PresentationInputMode, icon: Sparkles },
          { label: 'Notes to PPT', sub: 'Study notes revision', mode: 'notes' as PresentationInputMode, icon: BookOpen },
          { label: 'Web URL to PPT', sub: 'Article synthesis', mode: 'url' as PresentationInputMode, icon: BarChart2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setWizardMode(item.mode)}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500 text-left space-y-1 transition cursor-pointer"
            >
              <Icon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{item.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          {[
            { id: 'library', label: `My Presentations (${presentations.filter((p) => !p.isDeleted).length})`, icon: FolderOpen },
            { id: 'templates', label: `Templates (${templates.length})`, icon: LayoutTemplate },
            { id: '3d-gallery', label: `3D Model Library (${models3D.length})`, icon: Box },
            { id: 'trash', label: `Recycle Bin (${presentations.filter((p) => p.isDeleted).length})`, icon: Trash2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>

        {(activeSection === 'library' || activeSection === 'trash') && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or topic..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-48"
              />
            </div>
            <select
              value={purposeFilter}
              onChange={(e) => setPurposeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="all">All Purposes</option>
              {PRESENTATION_PURPOSES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="updatedAt">Recently Modified</option>
              <option value="createdAt">Newest Created</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
        )}
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" /> Loading Presentation Studio...
        </div>
      ) : activeSection === 'templates' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-teal-600 dark:text-teal-400">
                    {tpl.visualMode} · {tpl.recommendedSlideCount} slides
                  </span>
                  <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: tpl.accentColor }} />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">{tpl.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{tpl.description}</p>
                <div className="text-[11px] text-slate-500 pt-1">
                  Flow: {tpl.sectionFlow.slice(0, 4).join(' → ')}...
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWizardTemplate(tpl);
                  setWizardMode('topic');
                }}
                className="w-full py-2 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Use Template
              </button>
            </div>
          ))}
        </div>
      ) : activeSection === '3d-gallery' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {models3D.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-teal-600 dark:text-teal-400">
                <span>{m.category}</span>
                <span>{m.format.toUpperCase()}</span>
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">{m.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{m.description}</p>
              <div className="text-[11px] text-slate-500 pt-1">
                {m.components.length} interactive component(s) · {m.authenticityLabel}
              </div>
            </div>
          ))}
        </div>
      ) : filteredDecks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center space-y-3">
          <Presentation className="w-8 h-8 mx-auto text-slate-400" />
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {activeSection === 'trash'
              ? 'Recycle bin is empty'
              : 'No presentations match your filter yet'}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create an AI-powered deck from a topic, PDF, Writing Studio manuscript, or import an existing PowerPoint (.pptx) file.
          </p>
          {activeSection === 'library' && (
            <button
              type="button"
              onClick={() => setWizardMode('topic')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Your First Presentation
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDecks.map((deck) => (
            <div
              key={deck.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-4 hover:border-teal-500/60 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="font-mono">
                    {deck.slides?.length || 0} slides · {deck.visualMode}
                  </span>
                  <span className="font-mono">v{deck.versionNumber || 1}</span>
                </div>
                <h3
                  onClick={() => !deck.isDeleted && setActiveDeck(deck)}
                  className="font-bold text-slate-900 dark:text-slate-100 line-clamp-2 cursor-pointer hover:text-teal-600"
                >
                  {deck.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{deck.topic}</p>
                <div className="text-[11px] text-slate-400">
                  Modified {new Date(deck.updatedAt).toLocaleDateString()} · {deck.visibility}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {deck.isDeleted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRestore(deck.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(deck.id, true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Forever
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveDeck(deck)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Open Editor
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDuplicate(deck.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(deck.id, false)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        title="Move to Recycle Bin"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

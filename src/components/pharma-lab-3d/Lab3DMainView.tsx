import React, { useState, useMemo, useEffect } from 'react';
import {
  ALL_3D_EQUIPMENT,
  EQUIPMENT_CATEGORIES_META,
  VIRTUAL_PRACTICAL_EXPERIMENTS,
} from '../../data/equipment3dData';
import { equipment3DService } from '../../services/equipment3dService';
import { lab3DBackendService } from '../../services/lab3dBackendService';
import {
  EquipmentItem3D,
  VisualizationMode,
  EquipmentComponent3D,
  Lab3DNavSection,
  LearningMode,
  Lab3DProgressRecord,
  Lab3DSettings,
} from '../../types/equipment3d';
import { Equipment3DViewer, resolveMaterialCategory } from '../lab-3d/Equipment3DViewer';
import { ComponentInspectionCard } from '../lab-3d/ComponentInspectionCard';
import { VirtualPracticalLab } from '../lab-3d/VirtualPracticalLab';
import { EquipmentQuizModal } from '../lab-3d/EquipmentQuizModal';
import { EquipmentComparisonModal } from '../lab-3d/EquipmentComparisonModal';
import { MaterialExplorerModal } from '../lab-3d/MaterialExplorerModal';
import { AdminContentCompletenessModal } from '../lab-3d/AdminContentCompletenessModal';
import { LabAssistantPanel } from '../lab-3d/LabAssistantPanel';
import { LearningModesWorkspace } from '../lab-3d/LearningModesWorkspace';
import {
  Search,
  Box,
  Layers,
  Award,
  Scale,
  Sparkles,
  BookOpen,
  FlaskConical,
  ShieldCheck,
  AlertTriangle,
  Info,
  BarChart3,
  ChevronRight,
  Bookmark,
  Clock,
  TrendingUp,
  Sun,
  Moon,
  Play,
  Crosshair,
  Eye,
  Wrench,
  CheckCircle2,
  Bot,
} from 'lucide-react';

const NAV_ITEMS: { id: Lab3DNavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'library', label: 'Equipment Library', icon: Layers },
  { id: 'viewer', label: '3D Interactive Viewer', icon: Box },
  { id: 'exploded', label: 'Exploded View', icon: Layers },
  { id: 'internal', label: 'Internal Structure', icon: Crosshair },
  { id: 'principle', label: 'Working Principle', icon: Play },
  { id: 'inspector', label: 'Smart Inspector', icon: Eye },
  { id: 'materials', label: 'Material & MOC DB', icon: Sparkles },
  { id: 'practical', label: 'Virtual Practical Lab', icon: FlaskConical },
  { id: 'comparison', label: 'Equipment Comparison', icon: Scale },
  { id: 'quizzes', label: 'Quizzes & Assessments', icon: Award },
  { id: 'progress', label: 'My Learning Progress', icon: TrendingUp },
  { id: 'recent', label: 'Recently Viewed', icon: Clock },
];

export const Lab3DMainView: React.FC = () => {
  const [equipmentCatalog, setEquipmentCatalog] = useState<EquipmentItem3D[]>(() =>
    equipment3DService.getAll().filter((e) => e.isEnabled !== false)
  );
  const [activeNav, setActiveNav] = useState<Lab3DNavSection>('viewer');
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');

  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>('rotary-tablet-press');
  const activeEquipment = useMemo(() => {
    return (
      equipmentCatalog.find((e) => e.id === selectedEquipmentId) ||
      equipmentCatalog[0] ||
      ALL_3D_EQUIPMENT[0]
    );
  }, [equipmentCatalog, selectedEquipmentId]);

  const [visualizationMode, setVisualizationMode] = useState<VisualizationMode>('normal');
  const [learningMode, setLearningMode] = useState<LearningMode>('learn');
  const [selectedComponent, setSelectedComponent] = useState<EquipmentComponent3D | null>(null);
  const [hiddenComponentIds, setHiddenComponentIds] = useState<string[]>([]);
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [showAssistantDock, setShowAssistantDock] = useState<boolean>(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedMaterialFilter, setSelectedMaterialFilter] = useState<string>('all');
  const [favoritesOnly, setFavoritesOnly] = useState<boolean>(false);

  // Progress & Favorites synced from backend
  const [progress, setProgress] = useState<Lab3DProgressRecord>({
    viewedEquipmentIds: ['rotary-tablet-press'],
    recentlyViewed: [],
    completedEquipmentIds: [],
    inspectedComponentKeys: [],
    assemblyPassedEquipmentIds: [],
    practicalRunsCount: 0,
    completedPracticalIds: [],
    quizScores: {},
    bookmarkedEquipmentIds: [],
  });
  const [labSettings, setLabSettings] = useState<Lab3DSettings | null>(null);

  // Modals
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [showSourcesModal, setShowSourcesModal] = useState(false);
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);
  const [selectedMaterialModalId, setSelectedMaterialModalId] = useState<string | undefined>(undefined);
  const [isAdminCompletenessOpen, setIsAdminCompletenessOpen] = useState(false);

  // Subscribe to live local/CMS service updates + hydrate from backend on mount
  useEffect(() => {
    const unsub = equipment3DService.subscribe((items) => {
      setEquipmentCatalog(items.filter((e) => e.isEnabled !== false));
    });

    (async () => {
      const boot = await lab3DBackendService.fetchBootstrap();
      if (boot) {
        if (boot.equipment?.length) {
          equipment3DService.hydrateFromServer(boot.equipment);
        }
        if (boot.progress) setProgress(boot.progress);
        if (boot.settings) setLabSettings(boot.settings);
      }
    })();

    return unsub;
  }, []);

  // Track equipment view
  useEffect(() => {
    if (!activeEquipment?.id) return;
    setHiddenComponentIds([]);
    setMultiSelectedIds([]);
    lab3DBackendService.recordView(activeEquipment.id).then((updated) => {
      if (updated) setProgress(updated);
    });
  }, [activeEquipment?.id]);

  const handleSelectComponent = (comp: EquipmentComponent3D | null) => {
    setSelectedComponent(comp);
    if (comp && activeEquipment) {
      lab3DBackendService.recordInspect(activeEquipment.id, comp.id).then((updated) => {
        if (updated) setProgress(updated);
      });
    }
  };

  const handleToggleBookmark = async (eqId: string) => {
    const res = await lab3DBackendService.toggleFavorite(eqId);
    if (res) {
      setProgress((prev) => ({ ...prev, bookmarkedEquipmentIds: res.bookmarkedEquipmentIds }));
    } else {
      setProgress((prev) => {
        const exists = prev.bookmarkedEquipmentIds.includes(eqId);
        return {
          ...prev,
          bookmarkedEquipmentIds: exists
            ? prev.bookmarkedEquipmentIds.filter((x) => x !== eqId)
            : [...prev.bookmarkedEquipmentIds, eqId],
        };
      });
    }
  };

  const handleNavSwitch = (section: Lab3DNavSection) => {
    setActiveNav(section);
    if (section === 'exploded') setVisualizationMode('exploded');
    else if (section === 'internal') setVisualizationMode('cutaway');
    else if (section === 'principle') {
      setVisualizationMode('working_principle');
      setLearningMode('principle');
    } else if (section === 'viewer') setVisualizationMode('normal');
    else if (section === 'materials') {
      setSelectedMaterialModalId(undefined);
      setIsMaterialModalOpen(true);
    } else if (section === 'comparison') {
      setIsComparisonOpen(true);
    }
  };

  const liveCategories = useMemo(() => {
    return EQUIPMENT_CATEGORIES_META.map((cat) => ({
      ...cat,
      count: equipmentCatalog.filter((e) => e.category === cat.id).length,
    }));
  }, [equipmentCatalog]);

  const filteredCatalog = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return equipmentCatalog.filter((item) => {
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.shortDescription.toLowerCase().includes(query) ||
        (item.regulatoryStandard || '').toLowerCase().includes(query) ||
        item.keyApplications.some((app) => app.toLowerCase().includes(query)) ||
        item.components.some(
          (comp) =>
            comp.name.toLowerCase().includes(query) ||
            comp.material.toLowerCase().includes(query) ||
            comp.function.toLowerCase().includes(query)
        );
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesLevel = selectedLevel === 'all' || item.level === selectedLevel;
      const matchesMaterial =
        selectedMaterialFilter === 'all' ||
        item.components.some((c) => resolveMaterialCategory(c) === selectedMaterialFilter);
      const matchesFav = !favoritesOnly || progress.bookmarkedEquipmentIds.includes(item.id);
      return matchesSearch && matchesCat && matchesLevel && matchesMaterial && matchesFav;
    });
  }, [
    equipmentCatalog,
    searchQuery,
    selectedCategory,
    selectedLevel,
    selectedMaterialFilter,
    favoritesOnly,
    progress.bookmarkedEquipmentIds,
  ]);

  const isLight = themeMode === 'light';
  const isViewerLayout =
    activeNav === 'viewer' ||
    activeNav === 'exploded' ||
    activeNav === 'internal' ||
    activeNav === 'principle' ||
    activeNav === 'inspector' ||
    activeNav === 'materials' ||
    activeNav === 'comparison';

  const shellBg = isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100';
  const headerBg = isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800';
  const panelBg = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-slate-100';
  const subPanelBg = isLight ? 'bg-slate-100/80 border-slate-200' : 'bg-slate-950/60 border-slate-800';

  if (labSettings && labSettings.labEnabled === false) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-base font-bold">3D Pharmaceutical Equipment Lab Paused</h2>
          <p className="text-xs text-slate-400">
            This laboratory module is temporarily disabled by an administrator. Please check back shortly.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col ${shellBg}`}>
      {/* HEADER */}
      <header className={`border-b px-4 sm:px-6 py-3 sticky top-0 z-30 shadow-sm ${headerBg}`}>
        <div className="max-w-7xl mx-auto space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-cyan-500 flex items-center justify-center shadow-lg text-white">
                <Box className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                    3D LAB
                  </span>
                  <h1 className="text-base font-extrabold tracking-tight">
                    Pharmaceutical Equipment Lab
                  </h1>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    {equipmentCatalog.length} Machines
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Interactive Three.js equipment anatomy, internal cutaways, virtual practicals &amp; Gemini tutor
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setThemeMode((t) => (t === 'dark' ? 'light' : 'dark'))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-slate-100 border-slate-300 text-slate-800' : 'bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                {isLight ? <Moon className="w-3.5 h-3.5 text-sky-600" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
                <span>{isLight ? 'Dark Navy' : 'Clean Light'}</span>
              </button>

              <button
                onClick={() => setIsAdminCompletenessOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-400 text-xs font-semibold"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Audit</span>
              </button>

              <button
                onClick={() => setShowSourcesModal(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-400 text-xs font-semibold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Standards</span>
              </button>
            </div>
          </div>

          {/* 12-SECTION NAVIGATION STRIP */}
          <nav aria-label="3D Pharmaceutical Equipment Lab Sections" className="flex items-center gap-1 overflow-x-auto pb-1">
            {NAV_ITEMS.map((nav) => {
              const Icon = nav.icon;
              const active = activeNav === nav.id;
              return (
                <button
                  key={nav.id}
                  id={`nav-lab3d-${nav.id}`}
                  onClick={() => handleNavSwitch(nav.id)}
                  className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                    active
                      ? 'bg-sky-600 border-sky-400 text-white shadow'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* SCIENTIFIC INTEGRITY NOTICE BAR */}
      <div className={`border-b px-4 sm:px-6 py-1.5 ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/50 border-slate-800/80'}`}>
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              <strong>Verified Compendial Context:</strong> Material classes &amp; test criteria distinguish USP-NF / ASME BPE records from illustrative 3D simulations.
            </span>
          </div>
          <span className="text-amber-400 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            Educational simulation — not CFD/FEA or site GMP SOP replacement.
          </span>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* VIEWER & INSPECTOR WORKBENCH */}
        {isViewerLayout && (
          <div className="space-y-5">
            {/* Active Apparatus Selector Bar */}
            <div className={`p-4 rounded-2xl border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${panelBg}`}>
              <div className="flex items-center gap-2.5 flex-wrap">
                <select
                  id="workbench-apparatus-selector"
                  value={activeEquipment.id}
                  onChange={(e) => {
                    setSelectedEquipmentId(e.target.value);
                    setSelectedComponent(null);
                  }}
                  className={`border text-sm rounded-xl px-3.5 py-2 font-bold focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {equipmentCatalog.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => handleToggleBookmark(activeEquipment.id)}
                  title="Bookmark Equipment"
                  className={`p-2 rounded-xl border transition-colors ${
                    progress.bookmarkedEquipmentIds.includes(activeEquipment.id)
                      ? 'bg-amber-500/20 border-amber-400 text-amber-400'
                      : 'border-slate-700/60 text-slate-400 hover:text-amber-400'
                  }`}
                >
                  <Bookmark className="w-4 h-4" />
                </button>

                {activeEquipment.regulatoryStandard && (
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30">
                    {activeEquipment.regulatoryStandard}
                  </span>
                )}
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                  {activeEquipment.level}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setIsQuizOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 text-xs font-bold"
                >
                  <Award className="w-4 h-4" />
                  <span>Exam &amp; Viva</span>
                </button>
                <button
                  onClick={() => setIsComparisonOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 text-sky-400 border border-sky-500/30 text-xs font-bold"
                >
                  <Scale className="w-4 h-4" />
                  <span>Compare 3D</span>
                </button>
                <button
                  onClick={() => setShowAssistantDock((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                    showAssistantDock
                      ? 'bg-cyan-600 border-cyan-400 text-white'
                      : 'border-slate-700 text-slate-300'
                  }`}
                >
                  <Bot className="w-4 h-4" />
                  <span>AI Lab Tutor</span>
                </button>
              </div>
            </div>

            {/* 7 LEARNING MODES WORKSPACE */}
            <LearningModesWorkspace
              equipment={activeEquipment}
              learningMode={learningMode}
              onChangeLearningMode={setLearningMode}
              onChangeViewerMode={setVisualizationMode}
              lastClickedComponent={selectedComponent}
              onOpenQuizModal={() => setIsQuizOpen(true)}
              onOpenPracticalLab={() => setActiveNav('practical')}
              themeMode={themeMode}
            />

            {/* 3D VIEWPORT + SMART INSPECTOR SIDEBAR */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                <Equipment3DViewer
                  equipment={activeEquipment}
                  activeMode={visualizationMode}
                  onModeChange={setVisualizationMode}
                  selectedComponentId={selectedComponent?.id || null}
                  onSelectComponent={handleSelectComponent}
                  onOpenMaterialDatabase={(matId) => {
                    setSelectedMaterialModalId(matId);
                    setIsMaterialModalOpen(true);
                  }}
                  themeMode={themeMode}
                  hiddenComponentIds={hiddenComponentIds}
                  onToggleHideComponent={(cid) =>
                    setHiddenComponentIds((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : [...p, cid]))
                  }
                  onRestoreHiddenComponents={() => setHiddenComponentIds([])}
                  multiSelectedIds={multiSelectedIds}
                  onMultiSelectToggle={(cid) =>
                    setMultiSelectedIds((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : [...p, cid]))
                  }
                  hideLabelsForIdentification={learningMode === 'identification'}
                  onAssemblyComplete={(eqId) => {
                    lab3DBackendService.recordAssembly(eqId).then((updated) => {
                      if (updated) setProgress(updated);
                    });
                  }}
                  onModelLoadError={(detail) => lab3DBackendService.logModelError(activeEquipment.id, detail)}
                />

                {/* Quick Selectable Component Pills (Helpful on Touch Devices / Smart Inspector Tab) */}
                <div className={`p-3.5 rounded-2xl border space-y-2 ${panelBg}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-sky-400">
                      Components Index ({activeEquipment.components.length}) — Click to Inspect in 3D
                    </span>
                    {multiSelectedIds.length > 0 && (
                      <span className="text-[11px] font-mono text-violet-400">
                        {multiSelectedIds.length} multi-selected
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeEquipment.components.map((comp) => (
                      <button
                        key={comp.id}
                        onClick={() => handleSelectComponent(comp)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                          selectedComponent?.id === comp.id
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : multiSelectedIds.includes(comp.id)
                            ? 'bg-violet-600/30 border-violet-400 text-violet-200'
                            : isLight
                            ? 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-sky-50'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-sky-500/40'
                        }`}
                      >
                        {learningMode === 'identification' ? 'Part Slot' : comp.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: 16-POINT INSPECTOR OR APPARATUS BRIEF */}
              <div className="space-y-4">
                {selectedComponent && learningMode !== 'identification' ? (
                  <ComponentInspectionCard
                    component={selectedComponent}
                    equipment={activeEquipment}
                    allEquipment={equipmentCatalog}
                    onClose={() => setSelectedComponent(null)}
                    onSelectRelated={(cid) => {
                      const target = activeEquipment.components.find((c) => c.id === cid);
                      if (target) handleSelectComponent(target);
                    }}
                    onToggleHideComponent={(cid) =>
                      setHiddenComponentIds((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : [...p, cid]))
                    }
                    onJumpToProcessStep={() => setVisualizationMode('follow-process')}
                    onResetView={() => setSelectedComponent(null)}
                    onOpenMaterialDatabase={(matId) => {
                      setSelectedMaterialModalId(matId);
                      setIsMaterialModalOpen(true);
                    }}
                    onSelectEquipment={(eqId) => {
                      setSelectedEquipmentId(eqId);
                      setSelectedComponent(null);
                    }}
                  />
                ) : (
                  <div className={`rounded-2xl border p-5 shadow-lg space-y-4 ${panelBg}`}>
                    <div className="border-b border-slate-800/40 pb-3">
                      <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                        {activeEquipment.subCategory}
                      </span>
                      <h3 className="text-base font-bold mt-0.5">{activeEquipment.name}</h3>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{activeEquipment.shortDescription}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className={`p-2.5 rounded-xl border ${subPanelBg}`}>
                        <span className="text-[10px] text-slate-400 block">Dimensions</span>
                        <strong className="font-mono text-[11px]">{activeEquipment.dimensions}</strong>
                      </div>
                      <div className={`p-2.5 rounded-xl border ${subPanelBg}`}>
                        <span className="text-[10px] text-slate-400 block">Capacity</span>
                        <strong className="font-mono text-[11px] truncate block">{activeEquipment.capacity || 'Lab/Pilot Scale'}</strong>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-sky-400" />
                        <span>Working Mechanism</span>
                      </span>
                      <p className={`text-xs leading-relaxed p-3 rounded-xl border ${subPanelBg}`}>
                        {activeEquipment.workingPrincipleSummary}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Core Applications</span>
                      </span>
                      <ul className="space-y-1 text-xs">
                        {activeEquipment.keyApplications.map((app, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-sky-400 font-bold">•</span>
                            <span>{app}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* GEMINI 3D LAB ASSISTANT */}
            {showAssistantDock && (
              <LabAssistantPanel
                equipment={activeEquipment}
                selectedComponent={learningMode === 'identification' ? null : selectedComponent}
                learningMode={learningMode}
                defaultAcademicLevel={labSettings?.defaultAcademicLevel || 'B.Pharm'}
                themeMode={themeMode}
              />
            )}
          </div>
        )}

        {/* VIEW 1: EQUIPMENT LIBRARY */}
        {activeNav === 'library' && (
          <div className="space-y-5">
            <div className={`rounded-2xl border p-5 space-y-4 ${panelBg}`}>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="relative md:col-span-2">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="input-search-equipment"
                    type="text"
                    placeholder="Search machines, USP chapters, parts, or materials (e.g. 316L, RMG, HPLC)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full border rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                      isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-800 text-slate-100'
                    }`}
                  />
                </div>

                <select
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(e.target.value)}
                  className={`border text-xs rounded-xl px-3 py-2 font-medium ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-800 text-slate-200'
                  }`}
                >
                  <option value="all">All Difficulty Levels</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Industrial">Industrial</option>
                </select>

                <select
                  value={selectedMaterialFilter}
                  onChange={(e) => setSelectedMaterialFilter(e.target.value)}
                  className={`border text-xs rounded-xl px-3 py-2 font-medium ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-800 text-slate-200'
                  }`}
                >
                  <option value="all">All Material Classes</option>
                  <option value="metal">Stainless Steel / Metals</option>
                  <option value="glass">Borosilicate Glass</option>
                  <option value="polymer">PTFE / Pharma Polymers</option>
                  <option value="elastomer">Silicone / EPDM Elastomers</option>
                  <option value="electronic">Sensors / Optics</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/40">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    selectedCategory === 'all' ? 'bg-sky-600 text-white' : 'bg-slate-800/50 text-slate-400 hover:text-white'
                  }`}
                >
                  All Categories ({equipmentCatalog.length})
                </button>
                {liveCategories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      selectedCategory === cat.id
                        ? 'bg-sky-600 text-white'
                        : isLight
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                    <span className="text-[10px] opacity-75">({cat.count})</span>
                  </button>
                ))}
                <button
                  onClick={() => setFavoritesOnly((v) => !v)}
                  className={`ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    favoritesOnly ? 'bg-amber-500/20 border-amber-400 text-amber-400' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Saved Only ({progress.bookmarkedEquipmentIds.length})</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCatalog.map((item) => {
                const isFav = progress.bookmarkedEquipmentIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    id={`catalog-card-${item.id}`}
                    className={`rounded-2xl border p-5 flex flex-col justify-between transition-all hover:border-sky-500/60 ${panelBg}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-400">
                          {item.category}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {item.tier}
                          </span>
                          <button
                            onClick={() => handleToggleBookmark(item.id)}
                            className={`p-1 rounded-md ${isFav ? 'text-amber-400' : 'text-slate-500 hover:text-amber-400'}`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-base font-bold">{item.name}</h3>
                      <p className="text-xs text-slate-400 line-clamp-2">{item.shortDescription}</p>
                      <div className="flex flex-wrap gap-1">
                        {item.components.slice(0, 3).map((c) => (
                          <span key={c.id} className={`text-[10px] px-2 py-0.5 rounded-md border ${subPanelBg}`}>
                            {c.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-800/40 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-400">{item.level}</span>
                      <button
                        onClick={() => {
                          setSelectedEquipmentId(item.id);
                          setSelectedComponent(null);
                          setActiveNav('viewer');
                          setVisualizationMode('normal');
                        }}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                      >
                        <span>Explore 3D</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 8: VIRTUAL PRACTICAL LAB (10 MODULES) */}
        {activeNav === 'practical' && (
          <VirtualPracticalLab
            experiments={VIRTUAL_PRACTICAL_EXPERIMENTS}
            onPracticalCompleted={(practicalId, apparatusId) => {
              lab3DBackendService.recordPractical(practicalId, apparatusId).then((updated) => {
                if (updated) setProgress(updated);
              });
            }}
          />
        )}

        {/* VIEW 10: QUIZZES & ASSESSMENTS DIRECTORY */}
        {activeNav === 'quizzes' && (
          <div className={`rounded-2xl border p-6 space-y-4 ${panelBg}`}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-bold">Equipment Competency Assessments, Short Answers &amp; Viva</h2>
                <p className="text-xs text-slate-400">
                  Launch targeted MCQ, structural identification, short-answer, or Viva exams for any pharmaceutical machine.
                </p>
              </div>
              <button
                onClick={() => setIsQuizOpen(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Launch Active ({activeEquipment.name}) Exam
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {equipmentCatalog.map((eq) => {
                const prev = progress.quizScores[eq.id];
                return (
                  <div key={eq.id} className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${subPanelBg}`}>
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{eq.category}</span>
                        {prev && (
                          <span className="text-emerald-400 font-mono font-bold">
                            Last: {prev.score}/{prev.total}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm mt-1">{eq.name}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {eq.quiz?.length || 0} MCQs • Viva Voce • Short Answer
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedEquipmentId(eq.id);
                        setIsQuizOpen(true);
                      }}
                      className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                    >
                      Take Assessment
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 11: MY LEARNING PROGRESS */}
        {activeNav === 'progress' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {[
                { label: 'Equipment Viewed', value: progress.viewedEquipmentIds.length, icon: Eye },
                { label: 'Parts Inspected', value: progress.inspectedComponentKeys.length, icon: Layers },
                { label: 'Assemblies Passed', value: progress.assemblyPassedEquipmentIds.length, icon: Wrench },
                { label: 'Virtual Practicals', value: progress.practicalRunsCount, icon: FlaskConical },
                { label: 'Quizzes Completed', value: Object.keys(progress.quizScores).length, icon: Award },
              ].map((st) => {
                const Icon = st.icon;
                return (
                  <div key={st.label} className={`p-4 rounded-2xl border space-y-1 ${panelBg}`}>
                    <Icon className="w-4 h-4 text-sky-400" />
                    <div className="text-2xl font-extrabold">{st.value}</div>
                    <div className="text-[11px] text-slate-400">{st.label}</div>
                  </div>
                );
              })}
            </div>

            <div className={`p-5 rounded-2xl border space-y-3 ${panelBg}`}>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Recorded Quiz &amp; Competency Scores</span>
              </h3>
              {Object.keys(progress.quizScores).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Complete any equipment quiz to track your mastery progression here.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {Object.entries(progress.quizScores).map(([eqId, rec]) => {
                    const eq = equipmentCatalog.find((e) => e.id === eqId);
                    return (
                      <div key={eqId} className={`p-3 rounded-xl border flex items-center justify-between ${subPanelBg}`}>
                        <div>
                          <div className="text-xs font-bold">{eq?.name || eqId}</div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(rec.timestamp).toLocaleDateString()}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-emerald-400">
                          {rec.score}/{rec.total} ({Math.round((rec.score / Math.max(1, rec.total)) * 100)}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 12: RECENTLY VIEWED EQUIPMENT */}
        {activeNav === 'recent' && (
          <div className={`p-6 rounded-2xl border space-y-4 ${panelBg}`}>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-400" />
              <span>Recently Viewed Equipment</span>
            </h2>
            {(progress.recentlyViewed && progress.recentlyViewed.length > 0
              ? progress.recentlyViewed
              : progress.viewedEquipmentIds.map((id) => {
                  const found = equipmentCatalog.find((e) => e.id === id);
                  return {
                    equipmentId: id,
                    name: found?.name || id,
                    category: found?.category || 'pharmaceutics',
                    viewedAt: new Date().toISOString(),
                  };
                })
            ).length === 0 ? (
              <p className="text-xs text-slate-400">No equipment viewed yet in this session.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(progress.recentlyViewed && progress.recentlyViewed.length > 0
                  ? progress.recentlyViewed
                  : progress.viewedEquipmentIds.map((id) => {
                      const found = equipmentCatalog.find((e) => e.id === id);
                      return {
                        equipmentId: id,
                        name: found?.name || id,
                        category: found?.category || 'pharmaceutics',
                        viewedAt: new Date().toISOString(),
                      };
                    })
                ).map((rec) => (
                  <div key={rec.equipmentId} className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${subPanelBg}`}>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-sky-400">{rec.category}</span>
                      <h3 className="text-sm font-bold mt-0.5">{rec.name}</h3>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Viewed {new Date(rec.viewedAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedEquipmentId(rec.equipmentId);
                        setActiveNav('viewer');
                      }}
                      className="w-full py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                    >
                      Resume in 3D
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODALS */}
      <EquipmentQuizModal
        equipment={activeEquipment}
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        onQuizCompleted={(eqId, sc, tot) => {
          lab3DBackendService.recordQuiz(eqId, sc, tot).then((updated) => {
            if (updated) setProgress(updated);
          });
        }}
      />

      <EquipmentComparisonModal
        allEquipment={equipmentCatalog}
        initialEquipmentId={activeEquipment.id}
        isOpen={isComparisonOpen}
        onClose={() => {
          setIsComparisonOpen(false);
          if (activeNav === 'comparison') setActiveNav('viewer');
        }}
      />

      <MaterialExplorerModal
        isOpen={isMaterialModalOpen}
        onClose={() => {
          setIsMaterialModalOpen(false);
          if (activeNav === 'materials') setActiveNav('viewer');
        }}
        initialMaterialId={selectedMaterialModalId}
        allEquipment={equipmentCatalog}
        onSelectEquipment={(equipId) => {
          setSelectedEquipmentId(equipId);
          setSelectedComponent(null);
          setActiveNav('viewer');
          setIsMaterialModalOpen(false);
        }}
      />

      <AdminContentCompletenessModal
        isOpen={isAdminCompletenessOpen}
        onClose={() => setIsAdminCompletenessOpen(false)}
        allEquipment={equipmentCatalog}
        onSelectEquipment={(equipId) => {
          setSelectedEquipmentId(equipId);
          setSelectedComponent(null);
          setActiveNav('viewer');
          setIsAdminCompletenessOpen(false);
        }}
      />

      {showSourcesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-xl rounded-2xl shadow-2xl p-6 space-y-4 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sky-400" />
                <span>Compendial Standards &amp; Scientific Integrity</span>
              </h3>
              <button onClick={() => setShowSourcesModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-300">
              <p>
                RxScholar 3D Pharmaceutical Equipment Lab clearly separates verified regulatory references from illustrative 3D simulations and AI synthesis:
              </p>
              <div className="space-y-2 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                <div>
                  <strong className="text-sky-300">USP-NF General Chapters:</strong>
                  <p className="text-slate-400 text-[11px]">&lt;621&gt; Chromatography, &lt;701&gt; Disintegration, &lt;711&gt; Dissolution, &lt;1216&gt; Friability, &lt;1229&gt; Sterilization.</p>
                </div>
                <div>
                  <strong className="text-emerald-300">FDA &amp; ASME BPE:</strong>
                  <p className="text-slate-400 text-[11px]">21 CFR §211.65 sanitary equipment construction, ASME BPE Part MM / SG materials and double-tube-sheet design.</p>
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setShowSourcesModal(false)}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

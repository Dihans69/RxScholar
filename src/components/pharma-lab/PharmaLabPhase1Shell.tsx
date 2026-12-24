import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookMarked,
  BookOpen,
  Bot,
  Calculator,
  ChevronLeft,
  ClipboardList,
  Clock,
  FlaskConical,
  Layers,
  Microscope,
  NotebookPen,
  Search,
  Sparkles,
  Beaker,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_PHARMA_LAB_SETTINGS,
  PHARMA_LAB_CATEGORIES,
  PHARMA_LAB_INSTRUMENTS,
  PHARMA_LAB_TOPICS,
} from '../../data/pharmaLabPhase1Data';
import { PHARMA_CALC_DEFINITIONS } from '../../lib/pharmaCalcEngine';
import { PharmaLabService } from '../../services/pharmaLabService';
import type {
  PharmaCalcHistoryEntry,
  PharmaLabBootstrapPayload,
  PharmaLabSectionId,
  PharmaNotebookEntry,
  PharmaUserProgress,
} from '../../types/pharmaLab';
import { PharmaAnalysisLibrary } from './PharmaAnalysisLibrary';
import { PharmaInstrumentLibrary } from './PharmaInstrumentLibrary';
import { PharmaCalcWorkspace } from './PharmaCalcWorkspace';
import { PharmaLabNotebook } from './PharmaLabNotebook';
import {
  ChromatographyLabSection,
  DrugCharacterizationSection,
  FormulationDevSection,
  PharmaLabAIAssistantSection,
  PracticalExperimentsSection,
  ResearchDataAnalysisSection,
} from './PharmaLabExtras';

const SECTION_ICONS: Record<PharmaLabSectionId, React.ReactNode> = {
  dashboard: <Layers className="w-4 h-4" />,
  analysis: <BookOpen className="w-5 h-5" />,
  instruments: <Microscope className="w-5 h-5" />,
  calculators: <Calculator className="w-5 h-5" />,
  chromatography: <Activity className="w-5 h-5" />,
  characterization: <Sparkles className="w-5 h-5" />,
  formulation: <Beaker className="w-5 h-5" />,
  experiments: <ClipboardList className="w-5 h-5" />,
  notebook: <NotebookPen className="w-5 h-5" />,
  'data-analysis': <BarChart3 className="w-5 h-5" />,
  'ai-assistant': <Bot className="w-5 h-5" />,
  'hplc-sst': <Activity className="w-5 h-5" />,
  'chromatogram-analyzer': <Activity className="w-5 h-5" />,
  'gc-hptlc-center': <Layers className="w-5 h-5" />,
  'dissolution-center': <Beaker className="w-5 h-5" />,
  'pharma-suite': <FlaskConical className="w-5 h-5" />,
};

const LazyHplcSstWorkspace = React.lazy(() =>
  import('./sst/HplcSstWorkspace').then((m) => ({ default: m.HplcSstWorkspace }))
);

const LazyChromatogramAnalyzerWorkspace = React.lazy(() =>
  import('./chromatogram/ChromatogramAnalyzerWorkspace').then((m) => ({
    default: m.ChromatogramAnalyzerWorkspace,
  }))
);

const LazyGcHptlcCenterWorkspace = React.lazy(() =>
  import('./gc-hptlc/GcHptlcCenterWorkspace').then((m) => ({
    default: m.GcHptlcCenterWorkspace,
  }))
);

const LazyDissolutionCenterWorkspace = React.lazy(() =>
  import('./dissolution/DissolutionCenterWorkspace').then((m) => ({
    default: m.DissolutionCenterWorkspace,
  }))
);

const LazyPharmaSuiteHubWorkspace = React.lazy(() =>
  import('./suite/PharmaSuiteHubWorkspace').then((m) => ({
    default: m.PharmaSuiteHubWorkspace,
  }))
);

export const PharmaLabPhase1Shell: React.FC = () => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user?.uid);

  const [activeSection, setActiveSection] = useState<PharmaLabSectionId>('dashboard');
  const [data, setData] = useState<PharmaLabBootstrapPayload>({
    categories: PHARMA_LAB_CATEGORIES,
    topics: PHARMA_LAB_TOPICS,
    instruments: PHARMA_LAB_INSTRUMENTS,
    calculators: PHARMA_CALC_DEFINITIONS,
    settings: DEFAULT_PHARMA_LAB_SETTINGS,
    history: [],
    notebook: [],
    progress: {
      userId: user?.uid || 'guest',
      completedTopicIds: [],
      bookmarkedTopicIds: [],
      bookmarkedInstrumentIds: [],
      recentlyAccessedTools: [],
      updatedAt: new Date().toISOString(),
    },
  });
  const [globalQuery, setGlobalQuery] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedInstrumentId, setSelectedInstrumentId] = useState<string | null>(null);
  const [selectedCalcId, setSelectedCalcId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    PharmaLabService.bootstrap(false)
      .then((res) => {
        if (!active) return;
        setData({
          categories: res.categories,
          topics: res.topics,
          instruments: res.instruments,
          calculators: res.calculators,
          settings: res.settings,
          history: res.history || [],
          notebook: res.notebook || [],
          progress: res.progress || data.progress,
        });
      })
      .catch(() => {
        // Resilient fallback: static verified Phase 1 seed stays usable immediately
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const navigateSection = (section: PharmaLabSectionId, label?: string) => {
    setActiveSection(section);
    const cat = data.categories.find((c) => c.sectionId === section);
    const recent = {
      id: section,
      title: label || cat?.title || section,
      section,
    };
    setData((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        recentlyAccessedTools: [
          { ...recent, accessedAt: new Date().toISOString() },
          ...prev.progress.recentlyAccessedTools.filter((r) => r.id !== recent.id),
        ].slice(0, 8),
      },
    }));
    if (isAuthenticated) {
      PharmaLabService.updateProgress({ recentTool: recent }).catch(() => {});
    }
  };

  const openTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    navigateSection('analysis', 'Pharmaceutical Analysis');
  };

  const openInstrument = (instId: string) => {
    setSelectedInstrumentId(instId);
    navigateSection('instruments', 'Instrumentation Laboratory');
  };

  const openCalculator = (calcId: string) => {
    setSelectedCalcId(calcId);
    navigateSection('calculators', 'Pharmaceutical Calculations');
  };

  const toggleProgress = async (action: {
    toggleCompleteTopicId?: string;
    toggleBookmarkTopicId?: string;
    toggleBookmarkInstrumentId?: string;
  }) => {
    setData((prev) => {
      const p: PharmaUserProgress = { ...prev.progress };
      if (action.toggleCompleteTopicId) {
        const id = action.toggleCompleteTopicId;
        p.completedTopicIds = p.completedTopicIds.includes(id)
          ? p.completedTopicIds.filter((x) => x !== id)
          : [...p.completedTopicIds, id];
      }
      if (action.toggleBookmarkTopicId) {
        const id = action.toggleBookmarkTopicId;
        p.bookmarkedTopicIds = p.bookmarkedTopicIds.includes(id)
          ? p.bookmarkedTopicIds.filter((x) => x !== id)
          : [...p.bookmarkedTopicIds, id];
      }
      if (action.toggleBookmarkInstrumentId) {
        const id = action.toggleBookmarkInstrumentId;
        p.bookmarkedInstrumentIds = p.bookmarkedInstrumentIds.includes(id)
          ? p.bookmarkedInstrumentIds.filter((x) => x !== id)
          : [...p.bookmarkedInstrumentIds, id];
      }
      return { ...prev, progress: p };
    });
    if (isAuthenticated) {
      PharmaLabService.updateProgress(action).catch(() => {});
    }
  };

  const searchMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return null;
    return {
      topics: data.topics.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.group.toLowerCase().includes(q) ||
          t.tags.some((tg) => tg.toLowerCase().includes(q))
      ).slice(0, 6),
      instruments: data.instruments.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.abbreviation.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      ).slice(0, 6),
      calculators: data.calculators.filter(
        (c) =>
          c.enabled !== false &&
          (c.title.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q) ||
            c.formulaDisplay.toLowerCase().includes(q))
      ).slice(0, 6),
    };
  }, [globalQuery, data.topics, data.instruments, data.calculators]);

  const progressPct = data.topics.length
    ? Math.round((data.progress.completedTopicIds.length / data.topics.length) * 100)
    : 0;

  const recommendedTopics = useMemo(
    () =>
      data.topics
        .filter((t) => !data.progress.completedTopicIds.includes(t.id))
        .slice(0, 4),
    [data.topics, data.progress.completedTopicIds]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400 text-xs font-semibold uppercase tracking-wider">
            <FlaskConical className="w-4 h-4" />
            Pharma Lab Foundation
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            Pharma Lab
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Pharmaceutical analysis library (24 techniques), 14 instruments linked to 3D models, verified calculation engine, and immutable-record Digital Laboratory Notebook.
          </p>
        </div>

        <div className="w-full sm:w-80 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Global search: topics, instruments, calcs..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
          />
          {searchMatches && (
            <div className="absolute right-0 left-0 mt-1.5 z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-2 space-y-2 max-h-80 overflow-y-auto text-xs">
              {searchMatches.topics.length === 0 &&
              searchMatches.instruments.length === 0 &&
              searchMatches.calculators.length === 0 ? (
                <div className="p-3 text-center text-slate-500">No matches for "{globalQuery}".</div>
              ) : (
                <>
                  {searchMatches.topics.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setGlobalQuery('');
                        openTopic(t.id);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex justify-between"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">{t.title}</span>
                      <span className="text-slate-400">Analysis</span>
                    </button>
                  ))}
                  {searchMatches.instruments.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => {
                        setGlobalQuery('');
                        openInstrument(i.id);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex justify-between"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">{i.name}</span>
                      <span className="text-slate-400">Instrument</span>
                    </button>
                  ))}
                  {searchMatches.calculators.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setGlobalQuery('');
                        openCalculator(c.id);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex justify-between"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">{c.title}</span>
                      <span className="text-slate-400">Calculator</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Breadcrumb Back Navigation when inside a sub-section */}
      {activeSection !== 'dashboard' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Pharma Lab Dashboard
          </button>
          <div className="flex flex-wrap gap-1.5">
            {data.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigateSection(cat.sectionId, cat.title)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  activeSection === cat.sectionId
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {cat.title}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateSection('hplc-sst', 'HPLC System Suitability Testing')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                activeSection === 'hplc-sst'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-800'
              }`}
            >
              HPLC System Suitability Testing
            </button>
            <button
              type="button"
              onClick={() => navigateSection('chromatogram-analyzer', 'Chromatogram Analyzer')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                activeSection === 'chromatogram-analyzer'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-800'
              }`}
            >
              Chromatogram Analyzer
            </button>
            <button
              type="button"
              onClick={() => navigateSection('gc-hptlc-center', 'Advanced GC & HPTLC Center')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                activeSection === 'gc-hptlc-center'
                  ? 'bg-cyan-600 text-white border-cyan-600'
                  : 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border-cyan-300 dark:border-cyan-800'
              }`}
            >
              GC & HPTLC Center
            </button>
            <button
              type="button"
              onClick={() => navigateSection('dissolution-center', 'Dissolution Testing & Drug Release Analyzer')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                activeSection === 'dissolution-center'
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-800'
              }`}
            >
              Dissolution Analyzer
            </button>
            <button
              type="button"
              onClick={() => navigateSection('pharma-suite', 'Advanced Pharma Lab Suite (Phases 6–15)')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                activeSection === 'pharma-suite'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800'
              }`}
            >
              Phases 6–15 Suite
            </button>
          </div>
        </div>
      )}

      {/* ==================== DASHBOARD (10 Functional Cards) ==================== */}
      {activeSection === 'dashboard' && (
        <div className="space-y-6">
          {/* Progress KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Learning Progress</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {progressPct}%
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-teal-600 transition-all" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {data.progress.completedTopicIds.length} / {data.topics.length} topics completed
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Bookmarks</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {data.progress.bookmarkedTopicIds.length + data.progress.bookmarkedInstrumentIds.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Topics & instruments saved</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Saved Experiments</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {data.notebook.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">ELN notebook records</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Recent Calculations</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {data.history.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Verified runs saved</div>
            </div>
          </div>

          {/* Phase 2 Featured Module Banner: Pharma Lab -> HPLC System Suitability Testing */}
          <div className="bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-semibold uppercase text-teal-700 dark:text-teal-400">
                Phase 2 Analytical QC Engine
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                HPLC System Suitability Testing (SST)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                4-step analysis wizard, CSV/XLSX/JSON injection builder with SHA-256 provenance, deterministic USP &lt;621&gt; calculations, method-specific criteria approval workflow, PDF/XLSX reports, 16-problem troubleshooting library, and AI SST assistant.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateSection('hplc-sst', 'HPLC System Suitability Testing')}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
            >
              Open HPLC SST Engine →
            </button>
          </div>

          {/* Phase 3 Featured Module Banner: Pharma Lab -> Chromatography -> Chromatogram Analyzer */}
          <div className="bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-800 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-semibold uppercase text-sky-700 dark:text-sky-400">
                Phase 3 Signal Processing & Integration Engine
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Chromatogram Analyzer & Peak Integration
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                Upload CSV/XLSX/TXT/JSON chromatograms with raw-signal preservation, 6 baseline correction methods (incl. AsLS), automated & manual peak integration, separate-convention parameter calculations, overlays, PDF/XLSX reports, and direct SST transfer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateSection('chromatogram-analyzer', 'Chromatogram Analyzer')}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shrink-0"
            >
              Open Chromatogram Analyzer →
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-semibold uppercase text-cyan-700 dark:text-cyan-400">
                Phase 4 Gas Chromatography & Planar Densitometry
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Advanced GC & HPTLC Center
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                Separate GC & HPTLC workspaces with oven programs, injection sequences, weighted calibration, interactive HPTLC plate viewer with exact Rf calculation, densitometry, 4-category suitability, and PDF/XLSX reporting.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateSection('gc-hptlc-center', 'Advanced GC & HPTLC Center')}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold shrink-0"
            >
              Open GC & HPTLC Center →
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-semibold uppercase text-teal-700 dark:text-teal-400">
                Phase 5 Dissolution &amp; Biopharmaceutics
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Dissolution Testing &amp; Drug Release Profile Analyzer
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                USP Apparatus 1–7 interactive schematics, verified sampling volume correction, sink condition checks, D3 profile analytics, strict f₂ similarity, staged S1/S2/S3 evaluation, 5-model kinetics, and IVRT/IVPT diffusion workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateSection('dissolution-center', 'Dissolution Testing & Drug Release Analyzer')}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
            >
              Open Dissolution Analyzer →
            </button>
          </div>

          {/* Phases 6–15 Unified Advanced Pharma Lab Banner */}
          <div className="bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-semibold uppercase text-indigo-700 dark:text-indigo-400">
                Phases 6–15 Unified Advanced Pharma Lab Suite
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Formulation &amp; QbD, Preformulation, Stability, ICH Q2(R2), QC/OOS, QA/GMP, Manufacturing, Nanotech, PK &amp; Research Studio
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                Ten integrated workspaces covering the complete pharmaceutical lifecycle: batch formulas &amp; DoE, powder flow &amp; Henderson–Hasselbalch, ICH stability kinetics, validation statistics, immutable OOS/OOT QC records, GMP SOP/CAPA workflows, scale-up simulations, nanocarrier metrics, NCA/BE/IVIVC, and an 18-step research studio with a unified AI assistant.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateSection('pharma-suite', 'Advanced Pharma Lab Suite (Phases 6–15)')}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
            >
              Open Phases 6–15 Suite →
            </button>
          </div>

          {/* 10 Main Section Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {data.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigateSection(cat.sectionId, cat.title)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 dark:hover:border-teal-500 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3 group"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-colors">
                    {SECTION_ICONS[cat.sectionId]}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {cat.title}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                    {cat.description}
                  </p>
                </div>
                <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {cat.sectionId === 'notebook'
                    ? `${data.notebook.length} saved`
                    : `${cat.itemCount} items →`}
                </div>
              </button>
            ))}
          </div>

          {/* Secondary Utility Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Recently Accessed */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-teal-600" /> Recently Accessed
              </div>
              {data.progress.recentlyAccessedTools.length === 0 ? (
                <p className="text-[11px] text-slate-500">Tools you open will appear here.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.progress.recentlyAccessedTools.slice(0, 4).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => navigateSection(r.section, r.title)}
                      className="w-full text-left text-xs text-slate-700 dark:text-slate-300 hover:text-teal-600 truncate block"
                    >
                      → {r.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bookmarks */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <BookMarked className="w-3.5 h-3.5 text-amber-500" /> Bookmarks
              </div>
              {data.progress.bookmarkedTopicIds.length === 0 &&
              data.progress.bookmarkedInstrumentIds.length === 0 ? (
                <p className="text-[11px] text-slate-500">Bookmark analysis topics or instruments for quick recall.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.progress.bookmarkedTopicIds.slice(0, 3).map((id) => {
                    const t = data.topics.find((x) => x.id === id);
                    return t ? (
                      <button key={id} type="button" onClick={() => openTopic(id)} className="w-full text-left text-xs text-slate-700 dark:text-slate-300 hover:text-teal-600 truncate block">
                        ★ {t.title}
                      </button>
                    ) : null;
                  })}
                  {data.progress.bookmarkedInstrumentIds.slice(0, 2).map((id) => {
                    const inst = data.instruments.find((x) => x.id === id);
                    return inst ? (
                      <button key={id} type="button" onClick={() => openInstrument(id)} className="w-full text-left text-xs text-slate-700 dark:text-slate-300 hover:text-teal-600 truncate block">
                        ★ {inst.abbreviation}
                      </button>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            {/* Recent Calculations */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-teal-600" /> Recent Calculations
              </div>
              {data.history.length === 0 ? (
                <p className="text-[11px] text-slate-500">Save calculations from the Engine to track runs.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.history.slice(0, 3).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => openCalculator(h.calculatorId)}
                      className="w-full text-left text-xs text-slate-700 dark:text-slate-300 hover:text-teal-600 flex justify-between gap-2"
                    >
                      <span className="truncate">{h.label}</span>
                      <span className="font-mono text-teal-700 dark:text-teal-400 shrink-0">{h.primaryFormatted}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recommended Topics */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Recommended Next
              </div>
              <div className="space-y-1.5">
                {recommendedTopics.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openTopic(t.id)}
                    className="w-full text-left text-xs text-slate-700 dark:text-slate-300 hover:text-teal-600 truncate block"
                  >
                    • {t.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ACTIVE SUB-SECTION ==================== */}
      {activeSection === 'analysis' && (
        <PharmaAnalysisLibrary
          topics={data.topics}
          completedIds={data.progress.completedTopicIds}
          bookmarkedIds={data.progress.bookmarkedTopicIds}
          defaultLevel={data.settings.defaultLearningLevel}
          initialTopicId={selectedTopicId}
          onToggleComplete={(id) => toggleProgress({ toggleCompleteTopicId: id })}
          onToggleBookmark={(id) => toggleProgress({ toggleBookmarkTopicId: id })}
          onOpenCalculator={openCalculator}
          onOpenInstrument={openInstrument}
        />
      )}

      {activeSection === 'instruments' && (
        <PharmaInstrumentLibrary
          instruments={data.instruments}
          bookmarkedIds={data.progress.bookmarkedInstrumentIds}
          initialInstrumentId={selectedInstrumentId}
          onToggleBookmark={(id) => toggleProgress({ toggleBookmarkInstrumentId: id })}
        />
      )}

      {activeSection === 'calculators' && (
        <PharmaCalcWorkspace
          disabledCalculatorIds={data.settings.disabledCalculatorIds || []}
          history={data.history}
          isAuthenticated={isAuthenticated}
          initialCalculatorId={selectedCalcId}
          onHistoryChanged={(items: PharmaCalcHistoryEntry[]) =>
            setData((prev) => ({ ...prev, history: items }))
          }
        />
      )}

      {activeSection === 'chromatography' && (
        <ChromatographyLabSection
          topics={data.topics}
          onOpenTopic={openTopic}
          onOpenCalculator={openCalculator}
          onOpenHplcSst={() => navigateSection('hplc-sst', 'HPLC System Suitability Testing')}
          onOpenChromatogramAnalyzer={() => navigateSection('chromatogram-analyzer', 'Chromatogram Analyzer')}
          onOpenGcHptlcCenter={() => navigateSection('gc-hptlc-center', 'Advanced GC & HPTLC Center')}
        />
      )}

      {activeSection === 'hplc-sst' && (
        <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading HPLC System Suitability Testing Engine…</div>}>
          <LazyHplcSstWorkspace />
        </React.Suspense>
      )}

      {activeSection === 'chromatogram-analyzer' && (
        <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Chromatogram Analyzer Engine…</div>}>
          <LazyChromatogramAnalyzerWorkspace
            onBack={() => navigateSection('chromatography', 'Chromatography Laboratory')}
            onOpenHplcSst={() => navigateSection('hplc-sst', 'HPLC System Suitability Testing')}
          />
        </React.Suspense>
      )}

      {activeSection === 'gc-hptlc-center' && (
        <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Advanced GC & HPTLC Center…</div>}>
          <LazyGcHptlcCenterWorkspace
            onBack={() => navigateSection('chromatography', 'Chromatography Laboratory')}
          />
        </React.Suspense>
      )}

      {activeSection === 'dissolution-center' && (
        <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Dissolution Testing &amp; Drug Release Analyzer…</div>}>
          <LazyDissolutionCenterWorkspace
            onBack={() => navigateSection('dashboard', 'Pharma Lab Dashboard')}
          />
        </React.Suspense>
      )}

      {activeSection === 'pharma-suite' && (
        <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Advanced Pharma Lab Suite (Phases 6–15)…</div>}>
          <LazyPharmaSuiteHubWorkspace
            onBack={() => navigateSection('dashboard', 'Pharma Lab Dashboard')}
          />
        </React.Suspense>
      )}

      {activeSection === 'characterization' && (
        <DrugCharacterizationSection onOpenInstrument={openInstrument} />
      )}

      {activeSection === 'formulation' && (
        <FormulationDevSection onOpenCalculator={openCalculator} />
      )}

      {activeSection === 'experiments' && (
        <PracticalExperimentsSection
          onOpenCalculator={openCalculator}
          onOpenTopic={openTopic}
        />
      )}

      {activeSection === 'notebook' && (
        <PharmaLabNotebook
          entries={data.notebook}
          isAuthenticated={isAuthenticated}
          onEntriesChanged={(entries: PharmaNotebookEntry[]) =>
            setData((prev) => ({ ...prev, notebook: entries }))
          }
        />
      )}

      {activeSection === 'data-analysis' && <ResearchDataAnalysisSection />}

      {activeSection === 'ai-assistant' && (
        <PharmaLabAIAssistantSection
          isAuthenticated={isAuthenticated}
          aiEnabled={data.settings.aiEnabled}
        />
      )}
    </div>
  );
};

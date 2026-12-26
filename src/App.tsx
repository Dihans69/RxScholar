import React, { useState, useEffect, useRef, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';
import { Sidebar } from './components/common/Sidebar';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { NotificationDrawer } from './components/common/NotificationDrawer';
import { SubmitContentModal } from './components/common/SubmitContentModal';
import { StudyAlertBanner } from './components/common/StudyAlertBanner';
import { OfflineStatusNotification } from './components/common/OfflineStatusNotification';
import { AdSlotRenderer, StickyBottomAdBar } from './components/ads/AdSlotRenderer';
import { HomeView } from './components/home/HomeView';
import { CommandPalette, CommandPaletteNavigationParams } from './components/common/CommandPalette';
import type { ResearchLabSubTab } from './components/research-lab/ResearchLabDashboard';
import { systemControlService, SystemSettings } from './services/systemControlService';
import { useMasterConfig } from './context/MasterConfigContext';

// Code-split heavy views for fast initial load
const lazyNamed = <T extends Record<string, any>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K
) =>
  React.lazy(() =>
    loader().then((mod) => ({ default: mod[exportName] as React.ComponentType<any> }))
  );

const ExploreView = lazyNamed(() => import('./components/explore/ExploreView'), 'ExploreView');
const NotesView = lazyNamed(() => import('./components/notes/NotesView'), 'NotesView');
const MCQView = lazyNamed(() => import('./components/mcq/MCQView'), 'MCQView');
const QAView = lazyNamed(() => import('./components/qa/QAView'), 'QAView');
const FlashcardView = lazyNamed(() => import('./components/flashcards/FlashcardView'), 'FlashcardView');
const DrugInfoView = lazyNamed(() => import('./components/drugs/DrugInfoView'), 'DrugInfoView');
const PharmaNewsView = lazyNamed(() => import('./components/news/PharmaNewsView'), 'PharmaNewsView');
const ResearchView = lazyNamed(() => import('./components/research/ResearchView'), 'ResearchView');
const GlobalSearchView = lazyNamed(() => import('./components/search/GlobalSearchView'), 'GlobalSearchView');
const BookmarksView = lazyNamed(() => import('./components/saved/BookmarksView'), 'BookmarksView');
const ProfileView = lazyNamed(() => import('./components/profile/ProfileView'), 'ProfileView');
const AdminDashboard = lazyNamed(() => import('./components/admin/AdminDashboard'), 'AdminDashboard');
const LegalPages = lazyNamed(() => import('./components/legal/LegalPages'), 'LegalPages');
const CompoundDatabaseView = lazyNamed(() => import('./components/compounds/CompoundDatabaseView'), 'CompoundDatabaseView');
const MedicineDatabaseView = lazyNamed(() => import('./components/medicines/MedicineDatabaseView'), 'MedicineDatabaseView');
const DDIAnalysisView = lazyNamed(() => import('./components/ddi/DDIAnalysisView'), 'DDIAnalysisView');
const DrugInteractionDatabaseView = lazyNamed(() => import('./components/ddi/DrugInteractionDatabaseView'), 'DrugInteractionDatabaseView');
const PharmacovigilanceCenterShell = lazyNamed(() => import('./components/pv-center/PharmacovigilanceCenterShell'), 'PharmacovigilanceCenterShell');
const IndustrialPharmacyHubView = lazyNamed(() => import('./components/industrial-pharmacy/IndustrialPharmacyHubView'), 'IndustrialPharmacyHubView');
const PharmaLabKnowledgeBaseView = lazyNamed(() => import('./components/pharma-lab/PharmaLabKnowledgeBaseView'), 'PharmaLabKnowledgeBaseView');
const PharmaLabPhase1Shell = lazyNamed(() => import('./components/pharma-lab/PharmaLabPhase1Shell'), 'PharmaLabPhase1Shell');
const Lab3DMainView = lazyNamed(() => import('./components/pharma-lab-3d/Lab3DMainView'), 'Lab3DMainView');
const AICompoundIntelligenceView = lazyNamed(() => import('./components/ai/AICompoundIntelligenceView'), 'AICompoundIntelligenceView');
const ResearchDrugLabShell = lazyNamed(() => import('./components/research-drug-lab/ResearchDrugLabShell'), 'ResearchDrugLabShell');
const DiscoveryAIShell = lazyNamed(() => import('./components/discovery-ai/DiscoveryAIShell'), 'DiscoveryAIShell');
const ResearchAcademyDashboard = lazyNamed(() => import('./components/research-academy/ResearchAcademyDashboard'), 'ResearchAcademyDashboard');
const ExamPrepCenterView = lazyNamed(() => import('./components/exam/ExamPrepCenterView'), 'ExamPrepCenterView');
const MyRxScholarDashboardView = lazyNamed(() => import('./components/profile/MyRxScholarDashboardView'), 'MyRxScholarDashboardView');
const PharmaCareerCenterView = lazyNamed(() => import('./components/career/PharmaCareerCenterView'), 'PharmaCareerCenterView');
const PharmaCompanyDatabaseView = lazyNamed(() => import('./components/companies/PharmaCompanyDatabaseView'), 'PharmaCompanyDatabaseView');
const PharmaEventsView = lazyNamed(() => import('./components/events/PharmaEventsView'), 'PharmaEventsView');
const DrugStructureLearningView = lazyNamed(() => import('./components/drug-structure/DrugStructureLearningView'), 'DrugStructureLearningView');
const PharmaGlossaryView = lazyNamed(() => import('./components/glossary/PharmaGlossaryView'), 'PharmaGlossaryView');
const PharmaFeedView = lazyNamed(() => import('./components/feed/PharmaFeedView'), 'PharmaFeedView');
const WritingStudioDashboard = lazyNamed(() => import('./components/studio/WritingStudioDashboard'), 'WritingStudioDashboard');
const PresentationMakerView = lazyNamed(() => import('./components/ppt-studio/PresentationMakerView'), 'PresentationMakerView');
const PharmacyNotesGeneratorDashboard = lazyNamed(() => import('./components/pharmacy-notes/PharmacyNotesGeneratorDashboard'), 'PharmacyNotesGeneratorDashboard');
const AIDetectorDashboard = lazyNamed(() => import('./components/ai-detector/AIDetectorDashboard'), 'AIDetectorDashboard');
const ClinicalCasesView = lazyNamed(() => import('./components/clinical-cases/ClinicalCasesView'), 'ClinicalCasesView');

const ViewLoadingFallback: React.FC = () => (
  <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
    <div className="w-7 h-7 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
    <span className="text-xs font-medium tracking-wide">Loading module...</span>
  </div>
);

// Data & Services
import { DbService } from './services/dbService';
import { SUBJECT_CATEGORIES } from './data/initialData';
import {
  NoteItem,
  MCQItem,
  QuestionItem,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
  ContentSubmission,
  ChemicalCompound,
  MedicineProduct,
} from './types';

// Mobile Bottom Navigation Icons
import {
  Home,
  BookOpen,
  CheckSquare,
  Pill,
  Bookmark,
  Layers,
} from 'lucide-react';

function RxScholarMain() {
  const { user, bookmarks, toggleBookmark } = useAuth();
  const { config: masterConfig, isTabAccessible } = useMasterConfig();
  const mainContentRef = useRef<HTMLDivElement>(null);

  // Navigation State
  const [activeTab, setActiveTab] = useState<string>('home');
  const [customPageSlug, setCustomPageSlug] = useState<string | null>(null);
  const [masterBannerDismissed, setMasterBannerDismissed] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [activeNote, setActiveNote] = useState<NoteItem | null>(null);
  const [activeDrug, setActiveDrug] = useState<DrugMonograph | null>(null);
  const [studioShareToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('shareToken');
  });

  // Modals & Drawers
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Research Lab Sub-Navigation States for direct jumping
  const [researchLabSubTab, setResearchLabSubTab] = useState<ResearchLabSubTab>('projects');
  const [researchLabProjectId, setResearchLabProjectId] = useState<string | undefined>(undefined);
  const [researchLabPaperId, setResearchLabPaperId] = useState<string | undefined>(undefined);
  const [researchLabTargetId, setResearchLabTargetId] = useState<string | undefined>(undefined);
  const [researchLabFormulationId, setResearchLabFormulationId] = useState<string | undefined>(undefined);
  const [researchLabNotebookId, setResearchLabNotebookId] = useState<string | undefined>(undefined);
  const [researchLabDatasetId, setResearchLabDatasetId] = useState<string | undefined>(undefined);

  // App Data State
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [mcqs, setMCQs] = useState<MCQItem[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [drugs, setDrugs] = useState<DrugMonograph[]>([]);
  const [news, setNews] = useState<PharmaNewsItem[]>([]);
  const [research, setResearch] = useState<ResearchItem[]>([]);
  const [submissions, setSubmissions] = useState<ContentSubmission[]>([]);
  const [compounds, setCompounds] = useState<ChemicalCompound[]>([]);
  const [medicines, setMedicines] = useState<MedicineProduct[]>([]);
  const [activeCompoundId, setActiveCompoundId] = useState<string | null>(null);
  const [activeMedicineId, setActiveMedicineId] = useState<string | null>(null);
  const [activeDdiMedicineId, setActiveDdiMedicineId] = useState<string | undefined>(undefined);
  const [aiCompoundQuery, setAiCompoundQuery] = useState<string>('Atorvastatin');
  const [loading, setLoading] = useState(true);
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(systemControlService.getSettings());

  useEffect(() => {
    const unsub = systemControlService.subscribe((settings) => {
      setSystemSettings(settings);
    });
    return unsub;
  }, []);

  // Initial Data Fetch
  const loadAllData = async () => {
    try {
      setLoading(true);
      await DbService.seedDatabaseIfEmpty();

      const [notesData, mcqData, qData, drugData, newsData, resData, subData, compData, medData] =
        await Promise.all([
          DbService.getNotes(),
          DbService.getMCQs(),
          DbService.getQuestions(),
          DbService.getDrugs(),
          DbService.getNews(),
          DbService.getResearch(),
          DbService.getSubmissions(),
          DbService.getCompounds(),
          DbService.getMedicines(),
        ]);

      setNotes(notesData || []);
      setMCQs(mcqData || []);
      setQuestions(qData || []);
      setDrugs(drugData || []);
      setNews(newsData || []);
      setResearch(resData || []);
      setSubmissions(subData || []);
      setCompounds(compData || []);
      setMedicines(medData || []);
    } catch (err) {
      console.warn('Error loading RxScholar data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // Global Command Palette Trigger Event Listener
  useEffect(() => {
    const handleOpenPalette = () => {
      setCommandPaletteOpen(true);
    };
    window.addEventListener('open-command-palette', handleOpenPalette);
    return () => window.removeEventListener('open-command-palette', handleOpenPalette);
  }, []);

  // Dedicated Protected Admin Route Detection (#/admin, #admin, /admin)
  useEffect(() => {
    const checkAdminRoute = () => {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (
        hash === '#/admin' ||
        hash === '#admin' ||
        hash === '#/admin/login' ||
        path === '/admin' ||
        path === '/admin/login'
      ) {
        setActiveTab('admin');
      } else if (studioShareToken) {
        setActiveTab('writing-studio');
      }
    };

    checkAdminRoute();
    window.addEventListener('hashchange', checkAdminRoute);
    window.addEventListener('popstate', checkAdminRoute);
    return () => {
      window.removeEventListener('hashchange', checkAdminRoute);
      window.removeEventListener('popstate', checkAdminRoute);
    };
  }, []);

  // Universal Command Palette Navigation Handler
  const handleCommandPaletteNavigate = (params: CommandPaletteNavigationParams) => {
    if (params.tab === 'research-lab') {
      if (params.subTab) {
        setResearchLabSubTab(params.subTab);
      }
      if (params.projectId) {
        setResearchLabProjectId(params.projectId);
      }
      if (params.paperId) {
        setResearchLabPaperId(params.paperId);
      }
      if (params.targetId) {
        setResearchLabTargetId(params.targetId);
      }
      if (params.formulationId) {
        setResearchLabFormulationId(params.formulationId);
      }
      if (params.notebookId) {
        setResearchLabNotebookId(params.notebookId);
      }
      if (params.datasetId) {
        setResearchLabDatasetId(params.datasetId);
      }
      setActiveTab('research-lab');
    } else {
      setActiveTab(params.tab);
    }

    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Navigation Handlers
  const handleNavigateTab = (tabId: string) => {
    if (tabId.startsWith('custom-page:')) {
      const slug = tabId.slice('custom-page:'.length).trim();
      setCustomPageSlug(slug || null);
      setActiveTab('custom-page');
      setMobileSidebarOpen(false);
      if (mainContentRef.current) {
        mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (tabId === 'admin') {
      window.location.hash = '#/admin';
    } else if (activeTab === 'admin') {
      if (window.location.hash) {
        history.pushState(null, '', window.location.pathname);
      }
    }
    setActiveTab(tabId);
    setMobileSidebarOpen(false);
    // Reset specific active drilldowns when changing top tabs
    if (tabId !== 'custom-page') setCustomPageSlug(null);
    if (tabId !== 'notes') setActiveNote(null);
    if (tabId !== 'drugs') setActiveDrug(null);
    if (tabId !== 'compounds') setActiveCompoundId(null);
    if (tabId !== 'medicines') setActiveMedicineId(null);
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectCategory = (catId: string) => {
    setSelectedSubjectId(catId);
  };

  const handleOpenNote = (note: NoteItem) => {
    setActiveNote(note);
    setActiveTab('notes');
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenDrug = (drug: DrugMonograph) => {
    setActiveDrug(drug);
    setActiveTab('drugs');
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenCompound = (compoundOrId: ChemicalCompound | string) => {
    const id = typeof compoundOrId === 'string' ? compoundOrId : compoundOrId.id;
    setActiveCompoundId(id);
    setActiveTab('compounds');
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenMedicine = (medicineOrId: MedicineProduct | string) => {
    const id = typeof medicineOrId === 'string' ? medicineOrId : medicineOrId.id;
    setActiveMedicineId(id);
    setActiveTab('medicines');
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenDDI = (medicineId?: string) => {
    setActiveDdiMedicineId(medicineId);
    setActiveTab('ddi');
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenAILab = (query?: string) => {
    if (query && query.trim()) {
      setAiCompoundQuery(query.trim());
    }
    setActiveTab('ai-compound');
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const bookmarkItemIds = bookmarks.map((b) => b.itemId);

  const handleToggleCompoundBookmark = (comp: ChemicalCompound) => {
    toggleBookmark({
      itemType: 'compound',
      itemId: comp.id,
      itemTitle: comp.preferredName,
      itemSubject: comp.chemicalClass,
    });
  };

  const handleToggleMedicineBookmark = (med: MedicineProduct) => {
    toggleBookmark({
      itemType: 'medicine',
      itemId: med.id,
      itemTitle: med.genericName,
      itemSubject: med.therapeuticClass,
    });
  };

  // Dedicated Separate Administrator Console View (Hidden from normal navigation)
  if (activeTab === 'admin') {
    return (
      <div id="rxscholar-admin-portal" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col p-4 sm:p-6 lg:p-8 overflow-y-auto selection:bg-rose-500 selection:text-white">
        <div className="max-w-7xl mx-auto w-full">
          <Suspense fallback={<ViewLoadingFallback />}>
            <AdminDashboard
              notes={notes}
              mcqs={mcqs}
              questions={questions}
              drugs={drugs}
              news={news}
              research={research}
              submissions={submissions}
              onRefreshData={loadAllData}
              onExit={() => {
                if (window.location.hash) {
                  history.pushState(null, '', window.location.pathname);
                }
                setActiveTab('home');
              }}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  // Global Maintenance Gate (never locks out Admin Portal)
  if (masterConfig.maintenance.enabled && activeTab !== 'admin') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center mx-auto text-2xl">
            🛠️
          </div>
          <h1 className="text-xl font-bold text-white">
            {masterConfig.appIdentity.appDisplayName} — Scheduled Maintenance
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {masterConfig.maintenance.message || 'We are performing scheduled platform upgrades. Please check back shortly.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
            >
              Check Again
            </button>
            {masterConfig.maintenance.allowAdminAccess && (
              <button
                onClick={() => handleNavigateTab('admin')}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                Admin Console
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeTabAccess = isTabAccessible(activeTab);
  const activeCustomPage = customPageSlug
    ? masterConfig.pages.find((p) => p.slug === customPageSlug && p.status === 'published')
    : undefined;

  return (
    <div className="flex h-screen w-full bg-[#F8FAFC] dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-100 overflow-hidden transition-colors duration-200">
      {/* 1. Desktop High Density Navy Sidebar */}
      <div className="hidden lg:flex shrink-0">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={handleNavigateTab}
          openAuthModal={() => setAuthModalOpen(true)}
        />
      </div>

      {/* 2. Mobile Responsive Slide-over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-[#0F172A] z-10 animate-fade-in shadow-2xl">
            <Sidebar
              activeTab={activeTab}
              setActiveTab={handleNavigateTab}
              openAuthModal={() => setAuthModalOpen(true)}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* 3. Main Viewport (Header + Scrollable Body) */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        {/* Universal Top Header */}
        <Header
          currentTab={activeTab}
          setCurrentTab={handleNavigateTab}
          openSearch={() => handleNavigateTab('search')}
          openCommandPalette={() => setCommandPaletteOpen(true)}
          openSubmitModal={() => setSubmitModalOpen(true)}
          openNotifications={() => setNotificationDrawerOpen(true)}
          openAuthModal={() => setAuthModalOpen(true)}
          onToggleSidebar={() => setMobileSidebarOpen(true)}
        />

        {/* Scrollable Main Content Canvas */}
        <main
          ref={mainContentRef}
          className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 lg:p-8 space-y-6 pb-24 md:pb-12"
        >
          {loading ? (
            <div className="py-24 text-center space-y-4">
              <div className="w-10 h-10 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-serif">
                Loading RxScholar Academic Repository...
              </p>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Offline & Cache Status Banner */}
              <OfflineStatusNotification
                notes={notes}
                mcqs={mcqs}
                drugs={drugs}
                compounds={compounds}
                news={news}
              />

              {/* Admin Live Broadcast Announcement Banner */}
              {systemSettings.broadcast.active && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 shadow-md animate-fade-in ${
                    systemSettings.broadcast.level === 'critical'
                      ? 'bg-rose-950/80 border-rose-500/80 text-rose-200'
                      : systemSettings.broadcast.level === 'warning'
                      ? 'bg-amber-950/80 border-amber-500/80 text-amber-200'
                      : systemSettings.broadcast.level === 'success'
                      ? 'bg-emerald-950/80 border-emerald-500/80 text-emerald-200'
                      : 'bg-sky-950/80 border-sky-500/80 text-sky-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base shrink-0">📢</span>
                    <div>
                      <span className="font-bold uppercase tracking-wider text-[10px] block opacity-80">
                        Global Administrator Announcement:
                      </span>
                      <span className="font-medium text-xs leading-relaxed">
                        {systemSettings.broadcast.message}
                      </span>
                    </div>
                  </div>
                  {systemSettings.broadcast.dismissible && (
                    <button
                      onClick={() => systemControlService.dismissBroadcast()}
                      className="text-slate-400 hover:text-white px-2 py-1 rounded cursor-pointer text-xs font-semibold"
                      title="Dismiss announcement"
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}

              {/* Master Admin Published Broadcast Banner */}
              {masterConfig.maintenance.bannerActive &&
                masterConfig.maintenance.bannerMessage &&
                !masterBannerDismissed && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 shadow-md animate-fade-in ${
                      masterConfig.maintenance.bannerLevel === 'critical'
                        ? 'bg-rose-950/80 border-rose-500/80 text-rose-200'
                        : masterConfig.maintenance.bannerLevel === 'warning'
                        ? 'bg-amber-950/80 border-amber-500/80 text-amber-200'
                        : masterConfig.maintenance.bannerLevel === 'success'
                        ? 'bg-emerald-950/80 border-emerald-500/80 text-emerald-200'
                        : 'bg-sky-950/80 border-sky-500/80 text-sky-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base shrink-0">📢</span>
                      <div>
                        <span className="font-bold uppercase tracking-wider text-[10px] block opacity-80">
                          {masterConfig.appIdentity.appDisplayName} Notice:
                        </span>
                        <span className="font-medium text-xs leading-relaxed">
                          {masterConfig.maintenance.bannerMessage}
                        </span>
                      </div>
                    </div>
                    {masterConfig.maintenance.bannerDismissible && (
                      <button
                        onClick={() => setMasterBannerDismissed(true)}
                        className="text-slate-400 hover:text-white px-2 py-1 rounded cursor-pointer text-xs font-semibold"
                        title="Dismiss notice"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                )}

              {/* Global Top Advertisement Slot */}
              <AdSlotRenderer
                placement="global-top-banner"
                currentTab={activeTab}
                onNavigateTab={handleNavigateTab}
              />

              {!activeTabAccess.allowed ? (
                <div className="py-16 px-6 max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center space-y-4 shadow-sm">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto text-2xl">
                    🔒
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Module Currently Unavailable
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {activeTabAccess.reason || 'This module is temporarily unavailable.'}
                  </p>
                  <button
                    onClick={() => handleNavigateTab('home')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    Return to Home
                  </button>
                </div>
              ) : (
              <Suspense fallback={<ViewLoadingFallback />}>
              {activeTab === 'custom-page' && (
                activeCustomPage ? (
                  <div className="space-y-6">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-2">
                      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                        {activeCustomPage.title}
                      </h1>
                      {activeCustomPage.description && (
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {activeCustomPage.description}
                        </p>
                      )}
                    </div>
                    {[...activeCustomPage.sections]
                      .filter((s) => s.visible)
                      .sort((a, b) => a.order - b.order)
                      .map((section) => {
                        const toneMap: Record<string, string> = {
                          emerald: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60',
                          blue: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60',
                          amber: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
                          rose: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60',
                          slate: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800',
                        };
                        const boxClass = toneMap[section.tone || 'slate'] || toneMap.slate;
                        if (section.type === 'divider') {
                          return <hr key={section.id} className="border-slate-200 dark:border-slate-800" />;
                        }
                        if (section.type === 'heading') {
                          return (
                            <div key={section.id} className="pt-2">
                              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{section.title}</h2>
                              {section.subtitle && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{section.subtitle}</p>
                              )}
                            </div>
                          );
                        }
                        if (section.type === 'card_grid' || section.type === 'stats') {
                          return (
                            <section key={section.id} className="space-y-3">
                              {section.title && (
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">{section.title}</h3>
                              )}
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {(section.items || []).map((item, idx) => (
                                  <div key={idx} className={`p-4 rounded-xl border ${boxClass} space-y-1.5`}>
                                    {item.value && (
                                      <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                                        {item.value}
                                      </div>
                                    )}
                                    <div className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                      {item.description}
                                    </p>
                                    {item.targetTab && (
                                      <button
                                        onClick={() => handleNavigateTab(item.targetTab!)}
                                        className="pt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                      >
                                        Open module →
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </section>
                          );
                        }
                        if (section.type === 'accordion') {
                          return (
                            <section key={section.id} className="space-y-2">
                              {section.title && (
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">{section.title}</h3>
                              )}
                              {(section.items || []).map((item, idx) => (
                                <details key={idx} className={`p-4 rounded-xl border ${boxClass}`}>
                                  <summary className="text-sm font-semibold text-slate-900 dark:text-white cursor-pointer">
                                    {item.title}
                                  </summary>
                                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                                    {item.description}
                                  </p>
                                </details>
                              ))}
                            </section>
                          );
                        }
                        return (
                          <section key={section.id} className={`p-6 rounded-2xl border ${boxClass} space-y-2`}>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">{section.title}</h3>
                            {section.subtitle && (
                              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{section.subtitle}</p>
                            )}
                            {section.body && (
                              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                                {section.body}
                              </p>
                            )}
                            {section.ctaLabel && section.ctaTargetTab && (
                              <div className="pt-2">
                                <button
                                  onClick={() => handleNavigateTab(section.ctaTargetTab!)}
                                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
                                >
                                  {section.ctaLabel}
                                </button>
                              </div>
                            )}
                          </section>
                        );
                      })}
                  </div>
                ) : (
                  <div className="py-16 text-center space-y-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Page Not Found</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      This custom page is either unpublished or does not exist.
                    </p>
                    <button
                      onClick={() => handleNavigateTab('home')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Go Home
                    </button>
                  </div>
                )
              )}
              {activeTab === 'home' && (
                <HomeView
                  categories={SUBJECT_CATEGORIES}
                  notes={notes}
                  mcqs={mcqs}
                  drugs={drugs}
                  news={news}
                  research={research}
                  questions={questions}
                  onSelectCategory={handleSelectCategory}
                  onNavigateTab={handleNavigateTab}
                  onOpenNote={handleOpenNote}
                  onOpenDrug={handleOpenDrug}
                  onOpenSearch={() => handleNavigateTab('search')}
                  onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />
              )}

              {activeTab === 'explore' && (
                <ExploreView
                  categories={SUBJECT_CATEGORIES}
                  onSelectCategory={handleSelectCategory}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === 'feed' && (
                <PharmaFeedView
                  currentUser={user}
                  onNavigateToTab={(tab, targetId) => {
                    handleNavigateTab(tab);
                    if (tab === 'medicines' && targetId) handleOpenMedicine(targetId);
                    if (tab === 'compounds' && targetId) handleOpenCompound(targetId);
                  }}
                />
              )}

              {activeTab === 'my-rxscholar' && (
                <MyRxScholarDashboardView
                  currentUser={user}
                  onNavigateToTab={(tab, targetId) => {
                    handleNavigateTab(tab);
                    if (tab === 'medicines' && targetId) handleOpenMedicine(targetId);
                    if (tab === 'compounds' && targetId) handleOpenCompound(targetId);
                  }}
                />
              )}

              {activeTab === 'exam-prep' && (
                <ExamPrepCenterView
                  currentUser={user}
                  onNavigateToTab={(tab) => handleNavigateTab(tab)}
                />
              )}

              {activeTab === 'structures' && (
                <DrugStructureLearningView
                  currentUser={user}
                  onSelectCompound={(compId) => handleOpenCompound(compId)}
                  onSelectMedicine={(medId) => handleOpenMedicine(medId)}
                />
              )}

              {activeTab === 'glossary' && (
                <PharmaGlossaryView
                  currentUser={user}
                  onNavigateToTab={(tab, targetId) => handleNavigateTab(tab)}
                />
              )}

              {activeTab === 'career-center' && (
                <PharmaCareerCenterView
                  currentUser={user}
                />
              )}

              {activeTab === 'companies' && (
                <PharmaCompanyDatabaseView
                  currentUser={user}
                />
              )}

              {activeTab === 'events' && (
                <PharmaEventsView
                  currentUser={user}
                />
              )}

              {activeTab === 'notes' && (
                <NotesView
                  notes={notes}
                  selectedSubjectId={selectedSubjectId}
                  onSelectSubject={setSelectedSubjectId}
                  activeNote={activeNote}
                  setActiveNote={setActiveNote}
                  onOpenResearchAcademy={(topic) => {
                    setActiveTab('research-academy');
                  }}
                  onOpenCompoundDb={(name) => {
                    setActiveTab('compounds');
                  }}
                />
              )}

              {activeTab === 'pharmacy-notes' && (
                <PharmacyNotesGeneratorDashboard
                  onOpenResearchAcademy={(topic) => {
                    setActiveTab('research-academy');
                  }}
                  onOpenCompoundDb={(name) => {
                    setActiveTab('compounds');
                  }}
                />
              )}

              {(activeTab === 'ai-detector' || activeTab === 'detector') && (
                <AIDetectorDashboard />
              )}

              {(activeTab === 'writing-studio' || activeTab === 'studio') && (
                <WritingStudioDashboard initialShareToken={studioShareToken} />
              )}

              {activeTab === 'ppt-maker' && <PresentationMakerView />}

              {activeTab === 'flashcards' && (
                <FlashcardView
                  notes={notes}
                  onOpenNote={handleOpenNote}
                />
              )}

              {activeTab === 'mcqs' && (
                <MCQView
                  mcqs={mcqs}
                  selectedSubjectId={selectedSubjectId}
                  onSelectSubject={setSelectedSubjectId}
                />
              )}

              {activeTab === 'qa' && (
                <QAView
                  questions={questions}
                  selectedSubjectId={selectedSubjectId}
                  onSelectSubject={setSelectedSubjectId}
                />
              )}

              {activeTab === 'ai-compound' && (
                <AICompoundIntelligenceView
                  initialQuery={aiCompoundQuery}
                  onNavigateToCompound={(name) => {
                    const matched = compounds.find(
                      (c) => c.preferredName.toLowerCase() === name.toLowerCase()
                    );
                    if (matched) handleOpenCompound(matched.id);
                  }}
                  onNavigateToMedicine={(name) => {
                    const matched = medicines.find(
                      (m) =>
                        m.genericName.toLowerCase().includes(name.toLowerCase()) ||
                        m.brandNames?.some((b) => b.toLowerCase().includes(name.toLowerCase()))
                    );
                    if (matched) handleOpenMedicine(matched.id);
                  }}
                />
              )}

              {activeTab === 'compounds' && (
                <CompoundDatabaseView
                  initialCompoundId={activeCompoundId}
                  onSelectMedicine={(medId) => handleOpenMedicine(medId)}
                  onLaunchAILab={handleOpenAILab}
                  bookmarks={bookmarkItemIds}
                  onToggleBookmark={handleToggleCompoundBookmark}
                />
              )}

              {activeTab === 'medicines' && (
                <MedicineDatabaseView
                  initialMedicineId={activeMedicineId}
                  onSelectCompound={(compId) => handleOpenCompound(compId)}
                  onAnalyzeDDI={(medId) => handleOpenDDI(medId)}
                  onLaunchAILab={handleOpenAILab}
                  bookmarks={bookmarkItemIds}
                  onToggleBookmark={handleToggleMedicineBookmark}
                />
              )}

              {activeTab === 'drug-interactions' && (
                <DrugInteractionDatabaseView
                  onNavigateToMedicine={(medId) => handleOpenMedicine(medId)}
                />
              )}

              {activeTab === 'pharmacovigilance' && (
                <PharmacovigilanceCenterShell
                  onNavigateTab={handleNavigateTab}
                  initialDrug={
                    typeof window !== 'undefined'
                      ? new URLSearchParams(window.location.search).get('pvDrug') || ''
                      : ''
                  }
                />
              )}

              {activeTab === 'industrial-pharmacy' && <IndustrialPharmacyHubView />}

              {activeTab === 'pharma-lab' && <PharmaLabPhase1Shell />}

              {activeTab === 'clinical-cases' && (
                <ClinicalCasesView onNavigateTab={handleNavigateTab} />
              )}

              {(activeTab === '3d-equipment-lab' || activeTab === 'pharma-lab-3d') && (
                <Lab3DMainView />
              )}

              {activeTab === 'ddi' && (
                <DDIAnalysisView
                  medicinesCatalog={medicines}
                  initialSelectedMedicineId={activeDdiMedicineId}
                  onNavigateToMedicine={handleOpenMedicine}
                />
              )}

              {activeTab === 'drugs' && (
                <DrugInfoView
                  drugs={drugs}
                  activeDrug={activeDrug}
                  setActiveDrug={setActiveDrug}
                />
              )}

              {activeTab === 'news' && <PharmaNewsView news={news} />}

              {activeTab === 'research-academy' && (
                <ResearchAcademyDashboard onNavigateToRxScholarTool={handleNavigateTab} />
              )}
              {activeTab === 'research-roadmap' && (
                <ResearchAcademyDashboard onNavigateToRxScholarTool={handleNavigateTab} />
              )}
              {activeTab === 'methodology-builder' && (
                <ResearchAcademyDashboard onNavigateToRxScholarTool={handleNavigateTab} />
              )}
              {activeTab === 'gap-finder' && (
                <ResearchAcademyDashboard onNavigateToRxScholarTool={handleNavigateTab} />
              )}
              {activeTab === 'paper-deconstruction' && (
                <ResearchAcademyDashboard onNavigateToRxScholarTool={handleNavigateTab} />
              )}
              {activeTab === 'research-ethics' && (
                <ResearchAcademyDashboard onNavigateToRxScholarTool={handleNavigateTab} />
              )}

              {activeTab === 'research' && <ResearchView research={research} />}

              {activeTab === 'research-lab' && (
                <ResearchDrugLabShell
                  initialLab="research"
                  initialResearchSubTab={
                    researchLabSubTab === 'literature'
                      ? 'literature'
                      : researchLabSubTab === 'formulation'
                      ? 'formulation'
                      : researchLabSubTab === 'targets'
                      ? 'bioinformatics'
                      : researchLabSubTab === 'data-analysis'
                      ? 'data-analysis'
                      : researchLabSubTab === 'eln'
                      ? 'notebook'
                      : researchLabSubTab === 'reports'
                      ? 'export'
                      : 'projects'
                  }
                  onNavigateTab={handleNavigateTab}
                />
              )}
              {activeTab === 'discovery-ai' && (
                <DiscoveryAIShell onNavigateTab={handleNavigateTab} />
              )}
              {activeTab === 'drug-lab' && (
                <ResearchDrugLabShell
                  initialLab="drug"
                  initialDrugSubTab="explorer"
                  onNavigateTab={handleNavigateTab}
                />
              )}
              {activeTab === 'literature-lab' && (
                <ResearchDrugLabShell initialLab="research" initialResearchSubTab="literature" onNavigateTab={handleNavigateTab} />
              )}
              {activeTab === 'paper-manager' && (
                <ResearchDrugLabShell initialLab="research" initialResearchSubTab="literature" onNavigateTab={handleNavigateTab} />
              )}
              {activeTab === 'formulation-lab' && (
                <ResearchDrugLabShell initialLab="research" initialResearchSubTab="formulation" onNavigateTab={handleNavigateTab} />
              )}
              {activeTab === 'bioinformatics-lab' && (
                <ResearchDrugLabShell initialLab="research" initialResearchSubTab="bioinformatics" onNavigateTab={handleNavigateTab} />
              )}
              {activeTab === 'data-analysis-lab' && (
                <ResearchDrugLabShell initialLab="research" initialResearchSubTab="data-analysis" onNavigateTab={handleNavigateTab} />
              )}

              {activeTab === 'search' && (
                <GlobalSearchView
                  notes={notes}
                  mcqs={mcqs}
                  questions={questions}
                  drugs={drugs}
                  news={news}
                  research={research}
                  compounds={compounds}
                  medicines={medicines}
                  onOpenNote={handleOpenNote}
                  onOpenDrug={handleOpenDrug}
                  onOpenCompound={handleOpenCompound}
                  onOpenMedicine={handleOpenMedicine}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === 'saved' && (
                <BookmarksView
                  notes={notes}
                  drugs={drugs}
                  onOpenNote={handleOpenNote}
                  onOpenDrug={handleOpenDrug}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === 'profile' && (
                <ProfileView
                  onOpenAuthModal={() => setAuthModalOpen(true)}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === 'about' && <LegalPages initialTab="about" />}
              {activeTab === 'disclaimer' && <LegalPages initialTab="disclaimer" />}
              {activeTab === 'privacy' && <LegalPages initialTab="privacy" />}
              {activeTab === 'terms' && <LegalPages initialTab="terms" />}
              </Suspense>
              )}

              {/* Pre-Footer Advertisement Banner */}
              <AdSlotRenderer
                placement="footer-banner"
                currentTab={activeTab}
                onNavigateTab={handleNavigateTab}
              />

              {/* Global Compact Footer */}
              <Footer
                setCurrentTab={handleNavigateTab}
                onNavigate={handleNavigateTab}
                onSelectSubject={handleSelectCategory}
              />
            </div>
          )}
        </main>
      </div>

      {/* Local Study Interval Alert Notification Toast */}
      <StudyAlertBanner onNavigateTab={handleNavigateTab} />

      {/* Global Modals & Drawers */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAdminLoginSuccess={() => handleNavigateTab('admin')}
      />

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={handleCommandPaletteNavigate}
      />

      <SubmitContentModal
        isOpen={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onSubmitted={loadAllData}
      />

      <NotificationDrawer
        isOpen={notificationDrawerOpen}
        onClose={() => setNotificationDrawerOpen(false)}
        onNavigate={handleNavigateTab}
      />

      {/* Sticky Bottom Promo Bar (when enabled, skips admin tab inside AdService/slot logic or via placement config) */}
      {activeTab !== 'admin' && (
        <StickyBottomAdBar
          currentTab={activeTab}
          onNavigateTab={handleNavigateTab}
        />
      )}

      {/* Mobile Bottom Navigation Bar (for small screens) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-around shadow-lg">
        <button
          onClick={() => handleNavigateTab('home')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
            activeTab === 'home' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => handleNavigateTab('notes')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
            activeTab === 'notes' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Notes</span>
        </button>

        <button
          onClick={() => handleNavigateTab('flashcards')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
            activeTab === 'flashcards' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span>Cards</span>
        </button>

        <button
          onClick={() => handleNavigateTab('mcqs')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
            activeTab === 'mcqs' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <CheckSquare className="w-5 h-5" />
          <span>MCQs</span>
        </button>

        <button
          onClick={() => handleNavigateTab('drugs')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
            activeTab === 'drugs' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Pill className="w-5 h-5" />
          <span>Drugs</span>
        </button>

        <button
          onClick={() => handleNavigateTab('saved')}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
            activeTab === 'saved' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Bookmark className="w-5 h-5" />
          <span>Saved</span>
        </button>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <RxScholarMain />
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}


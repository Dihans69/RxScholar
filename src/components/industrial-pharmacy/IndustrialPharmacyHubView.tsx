import React, { useEffect, useMemo, useState } from 'react';
import industrialPharmaHeroImg from '../../assets/images/industrial_pharma_hero_1797616956013.jpg';
import {
  ArrowRight,
  Award,
  BookOpen,
  Box,
  Calculator,
  ClipboardCheck,
  Clock,
  Compass,
  Factory,
  FlaskConical,
  Globe2,
  Home,
  Loader2,
  Microscope,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { auth } from '../../firebase/config';
import { IndustrialPharmacyService } from '../../services/industrialPharmacyService';
import type { CalculatorDefinitionMeta } from '../../server/industrialPharmacyCalcEngine';
import { Lab3DMainView } from '../pharma-lab-3d/Lab3DMainView';
import {
  IndustrialAcademySection,
  IndustrialManufacturingSection,
} from './IndustrialAcademyAndMfg';
import {
  IndustrialCalculatorsSection,
  IndustrialFormulationSection,
} from './IndustrialFormulationAndCalcs';
import {
  IndustrialGmpSection,
  IndustrialPackagingSection,
  IndustrialQaWorkspaceSection,
  IndustrialQcLabSection,
  IndustrialValidationSection,
} from './IndustrialGmpQaQc';
import {
  IndustrialAssessmentsSection,
  IndustrialCaseStudiesSection,
  IndustrialPlantSimulatorSection,
} from './IndustrialPlantAndCases';
import {
  IndustrialAIAssistantDrawer,
  IndustrialResearchLibrarySection,
} from './IndustrialResearchAndAI';
import type {
  IndustrialAITaskType,
  IndustrialBootstrapPayload,
  IndustrialHubSectionId,
  IndustrialUserProgress,
} from '../../types/industrialPharmacyHub';

const NAV_ITEMS: Array<{
  id: IndustrialHubSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Overview', icon: Home },
  { id: 'academy', label: 'Academy', icon: BookOpen },
  { id: 'manufacturing', label: 'Manufacturing', icon: Factory },
  { id: 'equipment-lab', label: 'Equipment Lab', icon: Box },
  { id: 'formulation-scaleup', label: 'Formulation', icon: FlaskConical },
  { id: 'gmp-regulatory', label: 'GMP & Regulatory', icon: ShieldCheck },
  { id: 'qa-workspace', label: 'QA Workspace', icon: ClipboardCheck },
  { id: 'qc-lab', label: 'QC Lab', icon: Microscope },
  { id: 'validation', label: 'Validation', icon: Wrench },
  { id: 'packaging', label: 'Packaging', icon: Package },
  { id: 'calculators', label: 'Calculators', icon: Calculator },
  { id: 'plant-simulator', label: 'Plant Simulator', icon: Compass },
  { id: 'case-studies', label: 'Case Studies', icon: ClipboardCheck },
  { id: 'research-library', label: 'Research', icon: Globe2 },
  { id: 'assessments', label: 'Assessments', icon: Award },
];

export const IndustrialPharmacyHubView: React.FC = () => {
  const [activeSection, setActiveSection] = useState<IndustrialHubSectionId>('dashboard');
  const [data, setData] = useState<(IndustrialBootstrapPayload & { calculators: CalculatorDefinitionMeta[] }) | null>(null);
  const [progress, setProgress] = useState<IndustrialUserProgress | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(auth.currentUser));

  // Global search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; title: string; subtitle: string; section: IndustrialHubSectionId; type: string }>
  >([]);
  const [searching, setSearching] = useState(false);

  // Calculator deep-link
  const [linkedCalcId, setLinkedCalcId] = useState<string | undefined>();

  // AI Drawer
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTask, setAiTask] = useState<IndustrialAITaskType>('concept_explanation');

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      setIsAuthenticated(Boolean(user));
    });
    return () => unsub();
  }, []);

  const loadBootstrap = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await IndustrialPharmacyService.getBootstrap();
      setData(payload);
      setProgress(payload.userProgress);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Industrial Pharmacy Hub.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBootstrap();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await IndustrialPharmacyService.searchAll(searchQuery.trim());
        setSearchResults(res.results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const openAI = (prompt = '', taskType: IndustrialAITaskType = 'concept_explanation') => {
    setAiPrompt(prompt);
    setAiTask(taskType);
    setAiOpen(true);
  };

  const handleProgressAction = async (
    action: Parameters<typeof IndustrialPharmacyService.updateProgress>[0]
  ) => {
    if (!isAuthenticated) return;
    try {
      const res = await IndustrialPharmacyService.updateProgress(action);
      setProgress(res.progress);
    } catch {
      // keep UI responsive
    }
  };

  const openCalculator = (calcId: string) => {
    setLinkedCalcId(calcId);
    setActiveSection('calculators');
  };

  const enabledNav = useMemo(() => {
    if (!data?.settings?.enabledSections) return NAV_ITEMS;
    return NAV_ITEMS.filter((item) => data.settings.enabledSections[item.id] !== false);
  }, [data]);

  const recommendedPaths = [
    { title: 'B.Pharm / GPAT Core', desc: 'Tablet compaction, GMP basics, dissolution f₂, and mock quiz.', target: 'academy' as IndustrialHubSectionId },
    { title: 'OSD Manufacturing Line', desc: 'Direct compression, RMG wet granulation, roller compaction & coating.', target: 'manufacturing' as IndustrialHubSectionId },
    { title: 'QA / GMP Readiness', desc: '18 regulatory domains, ALCOA+, deviation/CAPA drafts, and audits.', target: 'gmp-regulatory' as IndustrialHubSectionId },
    { title: 'QC Analytical Bench', desc: 'HPLC/UV/FTIR/Dissolution guides paired with live calculators.', target: 'qc-lab' as IndustrialHubSectionId },
  ];

  if (loading && !data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        <span className="text-sm">Loading Industrial Pharmacy Hub...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl mx-auto my-16 p-6 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-lg text-center space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Unable to load Industrial Pharmacy Hub</h2>
        <p className="text-sm text-rose-700 dark:text-rose-400">{error || 'No data returned.'}</p>
        <button
          type="button"
          onClick={() => void loadBootstrap()}
          className="px-4 py-2 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const avgQuiz =
    progress && progress.quizAttempts.length > 0
      ? Math.round(progress.quizAttempts.reduce((a, q) => a + q.scorePercent, 0) / progress.quizAttempts.length)
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
      {/* Persistent Top Workspace Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-md bg-teal-700 text-white flex items-center justify-center shrink-0">
                <Factory className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  Industrial Pharmacy Hub
                </h1>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Manufacturing · GMP · QA/QC · Validation · Scale-Up · 3D Lab
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-1 max-w-md justify-end">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search topics, GMP, QC, defects..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-600"
                />
                {searchQuery.trim() && (
                  <div className="absolute right-0 left-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl max-h-72 overflow-y-auto z-40">
                    {searching ? (
                      <div className="p-3 text-xs text-slate-500">Searching...</div>
                    ) : searchResults.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500">No matches found for &ldquo;{searchQuery}&rdquo;.</div>
                    ) : (
                      searchResults.map((hit) => (
                        <button
                          key={`${hit.section}-${hit.id}`}
                          type="button"
                          onClick={() => {
                            setActiveSection(hit.section);
                            setSearchQuery('');
                            setSearchResults([]);
                            void handleProgressAction({ type: 'recordRecent', itemId: hit.id, title: hit.title, section: hit.section });
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
                        >
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100">{hit.title}</div>
                          <div className="text-[11px] text-slate-500">{hit.type} · {hit.subtitle}</div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openAI('', 'concept_explanation')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Assistant
              </button>
            </div>
          </div>

          {/* Primary Single-Line Module Navigation */}
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar text-xs">
            {enabledNav.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`inline-flex items-center gap-1.5 py-2.5 border-b-2 font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Educational Disclaimer Line */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
        <div className="px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-400">
          {data.settings.disclaimerBannerText}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {activeSection === 'dashboard' && (
          <div className="space-y-8">
            {/* Hero Banner */}
            <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="lg:col-span-6 p-7 sm:p-9 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    WHO GMP · Revised Schedule M · US FDA cGMP · EU GMP · ICH Q1–Q13
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                    Modern Pharmaceutical Manufacturing & Quality Engineering
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Master dosage form workflows, scale-up math, GMP compliance, QA/QC lab testing, validation templates, and interactive 3D equipment inside one academic workspace.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSection('academy')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    Start Academy
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('calculators')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Open Calculators
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('equipment-lab')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    3D Equipment Lab
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 min-h-[240px] lg:min-h-[300px] bg-slate-900">
                <img
                  src={industrialPharmaHeroImg}
                  alt="Cleanroom rotary tablet press and fluid bed granulator in a modern pharmaceutical manufacturing suite"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Clean KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Academy Topics', value: `${progress?.completedTopicIds.length || 0} / ${data.counts.topics}`, sub: 'Completed / Published' },
                { label: 'Manufacturing Routes', value: `${data.counts.workflows}`, sub: 'OSD, Liquid, Semisolid, Sterile' },
                { label: 'GMP Domains', value: `${data.counts.gmpDomains}`, sub: 'Global regulatory frameworks' },
                { label: 'Avg Quiz Score', value: isAuthenticated ? `${avgQuiz}%` : '—', sub: isAuthenticated ? `${progress?.quizAttempts.length || 0} attempts logged` : 'Sign in to track' },
              ].map((kpi) => (
                <div key={kpi.label} className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">{kpi.value}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* Recommended Learning Paths */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recommended Learning Paths</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {recommendedPaths.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => setActiveSection(p.target)}
                    className="text-left p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 transition-colors space-y-1.5"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{p.title}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{p.desc}</p>
                    <div className="text-xs font-medium text-teal-700 dark:text-teal-400 pt-1 inline-flex items-center gap-1">
                      Open path <ArrowRight className="w-3 h-3" />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Recently Viewed & Saved Topics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Clock className="w-4 h-4 text-teal-600" />
                  Continue Learning / Recently Viewed
                </div>
                {progress?.recentlyViewed && progress.recentlyViewed.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {progress.recentlyViewed.slice(0, 5).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setActiveSection(r.section)}
                        className="w-full py-2.5 flex items-center justify-between text-left text-xs hover:text-teal-700"
                      >
                        <span className="font-medium truncate pr-3">{r.title}</span>
                        <span className="text-slate-400 font-mono shrink-0">{r.section}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Open any Academy topic or search module to track your study history.</p>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <BookOpen className="w-4 h-4 text-teal-600" />
                  Saved Academy Topics
                </div>
                {progress?.bookmarkedIds && progress.bookmarkedIds.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {progress.bookmarkedIds.slice(0, 5).map((id) => {
                      const topic = data.topics.find((t) => t.id === id);
                      if (!topic) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveSection('academy')}
                          className="w-full py-2.5 flex items-center justify-between text-left text-xs hover:text-teal-700"
                        >
                          <span className="font-medium truncate pr-3">{topic.title}</span>
                          <span className="text-slate-400 shrink-0">{topic.category}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Bookmark Academy topics to pin them here for quick exam revision.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSection === 'academy' && (
          <IndustrialAcademySection
            topics={data.topics}
            progress={progress}
            isAuthenticated={isAuthenticated}
            onToggleComplete={(id) => void handleProgressAction({ type: 'toggleTopicComplete', itemId: id })}
            onToggleBookmark={(id) => void handleProgressAction({ type: 'toggleBookmark', itemId: id })}
            onRecordRecent={(id, title, section) => void handleProgressAction({ type: 'recordRecent', itemId: id, title, section })}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
            onNavigateEquipmentLab={() => setActiveSection('equipment-lab')}
          />
        )}

        {activeSection === 'manufacturing' && (
          <IndustrialManufacturingSection
            workflows={data.workflows}
            progress={progress}
            isAuthenticated={isAuthenticated}
            onToggleWorkflowComplete={(id) => void handleProgressAction({ type: 'toggleWorkflowComplete', itemId: id })}
            onNavigateEquipmentLab={() => setActiveSection('equipment-lab')}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'equipment-lab' && (
          <div className="space-y-4">
            <div className="px-4 py-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              Integrated directly with the existing <strong className="text-slate-900 dark:text-slate-100">RxScholar 3D Pharmaceutical Equipment Lab</strong> (shared database, models, and quizzes — no duplicated catalog). For machines without a dedicated 3D mesh (e.g., DSC/TGA, XRD), consult the 2D reference notes inside Academy &amp; QC Lab.
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <Lab3DMainView />
            </div>
          </div>
        )}

        {activeSection === 'formulation-scaleup' && (
          <IndustrialFormulationSection
            excipients={data.excipients}
            troubleshooting={data.troubleshooting}
            isAuthenticated={isAuthenticated}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'gmp-regulatory' && (
          <IndustrialGmpSection
            resources={data.gmpResources}
            progress={progress}
            isAuthenticated={isAuthenticated}
            onToggleChecklist={(key) => void handleProgressAction({ type: 'toggleGmpCheck', itemId: key })}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'qa-workspace' && (
          <IndustrialQaWorkspaceSection
            sops={data.sops}
            isAuthenticated={isAuthenticated}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'qc-lab' && (
          <IndustrialQcLabSection
            techniques={data.qcTechniques}
            onOpenCalculator={openCalculator}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'validation' && (
          <IndustrialValidationSection
            templates={data.validationTemplates}
            isAuthenticated={isAuthenticated}
          />
        )}

        {activeSection === 'packaging' && (
          <IndustrialPackagingSection
            resources={data.packagingResources}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'calculators' && (
          <IndustrialCalculatorsSection
            calculators={data.calculators}
            initialCalcId={linkedCalcId}
            isAuthenticated={isAuthenticated}
          />
        )}

        {activeSection === 'plant-simulator' && (
          <IndustrialPlantSimulatorSection zones={data.plantZones} />
        )}

        {activeSection === 'case-studies' && (
          <IndustrialCaseStudiesSection
            cases={data.caseStudies}
            progress={progress}
            isAuthenticated={isAuthenticated}
            onReveal={(id) => void handleProgressAction({ type: 'revealCaseStudy', itemId: id })}
            onAskAI={(prompt, taskType) => openAI(prompt, taskType)}
          />
        )}

        {activeSection === 'research-library' && <IndustrialResearchLibrarySection />}

        {activeSection === 'assessments' && (
          <IndustrialAssessmentsSection
            questions={data.assessments}
            progress={progress}
            isAuthenticated={isAuthenticated}
            certificateMinTopics={data.settings.certificateMinTopics}
            certificateMinScorePercent={data.settings.certificateMinScorePercent}
            onProgressUpdated={setProgress}
          />
        )}
      </div>

      <IndustrialAIAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        initialPrompt={aiPrompt}
        initialTask={aiTask}
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
};

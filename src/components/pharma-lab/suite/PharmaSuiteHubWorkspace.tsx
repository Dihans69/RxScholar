import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Beaker,
  BookOpen,
  Bot,
  ChevronLeft,
  ClipboardCheck,
  Factory,
  FlaskConical,
  Layers,
  Microscope,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  DEFAULT_PHARMA_SUITE_SETTINGS,
  PHARMA_SUITE_PHASE_META,
} from '../../../data/pharmaSuiteSeedData';
import {
  PharmaSuitePermissions,
  PharmaSuiteService,
} from '../../../services/pharmaSuiteService';
import type {
  PharmaSuiteAIResponse,
  PharmaSuiteBootstrapPayload,
  PharmaSuitePhaseId,
} from '../../../types/pharmaSuite';
import {
  FormulationQbdWorkspace,
  PreformulationLabWorkspace,
  StabilityCenterWorkspace,
} from './Phases6To8Panels';
import {
  AnalyticalValidationWorkspace,
  QaGmpCenterWorkspace,
  QualityControlLabWorkspace,
} from './Phases9To11Panels';
import {
  BiopharmaceuticsPkWorkspace,
  IntegratedResearchStudioWorkspace,
  ManufacturingScaleUpWorkspace,
  NanotechLabWorkspace,
} from './Phases12To15Panels';

const PHASE_ICONS: Record<string, React.ReactNode> = {
  'phase6-formulation': <Beaker className="w-4 h-4" />,
  'phase7-preformulation': <Microscope className="w-4 h-4" />,
  'phase8-stability': <Thermometer className="w-4 h-4" />,
  'phase9-validation': <Activity className="w-4 h-4" />,
  'phase10-qc': <ClipboardCheck className="w-4 h-4" />,
  'phase11-qa-gmp': <ShieldCheck className="w-4 h-4" />,
  'phase12-manufacturing': <Factory className="w-4 h-4" />,
  'phase13-nanotech': <Sparkles className="w-4 h-4" />,
  'phase14-pk': <BarChart3 className="w-4 h-4" />,
  'phase15-research': <BookOpen className="w-4 h-4" />,
};

const COUNT_KEYS: Record<string, string> = {
  'phase6-formulation': 'formulationProjects',
  'phase7-preformulation': 'preformulationStudies',
  'phase8-stability': 'stabilityStudies',
  'phase9-validation': 'validationStudies',
  'phase10-qc': 'qcTests',
  'phase11-qa-gmp': 'qaRecords',
  'phase12-manufacturing': 'manufacturingStudies',
  'phase13-nanotech': 'nanoFormulations',
  'phase14-pk': 'pkStudies',
  'phase15-research': 'researchProjects',
};

const DEFAULT_PERMS: PharmaSuitePermissions = {
  managePharmaSuiteContent: false,
  reviewPharmaSuiteRecords: false,
  approvePharmaSuiteRecords: false,
  managePharmaSuiteSettings: false,
  viewAuditLogs: false,
};

const EMPTY_BOOTSTRAP: PharmaSuiteBootstrapPayload = {
  formulationProjects: [],
  preformulationStudies: [],
  stabilityStudies: [],
  validationStudies: [],
  qcTests: [],
  qaRecords: [],
  manufacturingStudies: [],
  nanoFormulations: [],
  pkStudies: [],
  researchProjects: [],
  auditLogs: [],
  settings: DEFAULT_PHARMA_SUITE_SETTINGS,
  counts: {},
};

export const PharmaSuiteHubWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user?.uid);

  const [activePhase, setActivePhase] = useState<PharmaSuitePhaseId>('overview');
  const [data, setData] = useState<PharmaSuiteBootstrapPayload>(EMPTY_BOOTSTRAP);
  const [permissions, setPermissions] = useState<PharmaSuitePermissions>(DEFAULT_PERMS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  // Unified AI Assistant state
  const [aiModuleId, setAiModuleId] = useState<string>('phase6-formulation');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiContext, setAiContext] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResponse, setAiResponse] = useState<PharmaSuiteAIResponse | null>(null);
  const [aiQuota, setAiQuota] = useState<{ used: number; limit: number } | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const res = await PharmaSuiteService.bootstrap();
      setData({
        formulationProjects: res.formulationProjects || [],
        preformulationStudies: res.preformulationStudies || [],
        stabilityStudies: res.stabilityStudies || [],
        validationStudies: res.validationStudies || [],
        qcTests: res.qcTests || [],
        qaRecords: res.qaRecords || [],
        manufacturingStudies: res.manufacturingStudies || [],
        nanoFormulations: res.nanoFormulations || [],
        pkStudies: res.pkStudies || [],
        researchProjects: res.researchProjects || [],
        auditLogs: res.auditLogs || [],
        settings: res.settings || DEFAULT_PHARMA_SUITE_SETTINGS,
        counts: res.counts || {},
      });
      setPermissions(res.permissions || DEFAULT_PERMS);
    } catch (e: any) {
      setError(e?.message || 'Unable to load Advanced Pharma Lab data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, user?.uid]);

  const isPhaseEnabled = useCallback(
    (id: string) => data.settings.enabledPhases?.[id] !== false,
    [data.settings.enabledPhases]
  );

  const visiblePhases = useMemo(
    () => PHARMA_SUITE_PHASE_META.filter((p) => isPhaseEnabled(p.id)),
    [isPhaseEnabled]
  );

  const totalSavedRecords = useMemo(() => {
    return Object.values(COUNT_KEYS).reduce(
      (sum, key) => sum + Number(data.counts?.[key] ?? 0),
      0
    );
  }, [data.counts]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;

    const hits: Array<{
      id: string;
      phaseId: PharmaSuitePhaseId;
      phaseLabel: string;
      title: string;
      subtitle: string;
    }> = [];

    for (const p of visiblePhases) {
      if (
        p.title.toLowerCase().includes(q) ||
        p.short.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        `phase ${p.num}`.includes(q)
      ) {
        hits.push({
          id: `meta-${p.id}`,
          phaseId: p.id as PharmaSuitePhaseId,
          phaseLabel: `Phase ${p.num}`,
          title: p.title,
          subtitle: p.desc,
        });
      }
    }

    const pushRec = (
      id: string,
      phaseId: PharmaSuitePhaseId,
      phaseLabel: string,
      title: string,
      subtitle: string
    ) => {
      if (
        title.toLowerCase().includes(q) ||
        subtitle.toLowerCase().includes(q)
      ) {
        hits.push({ id, phaseId, phaseLabel, title, subtitle });
      }
    };

    data.formulationProjects.forEach((r) =>
      pushRec(r.id, 'phase6-formulation', 'Phase 6', r.title, `${r.apiName} · ${r.dosageForm}`)
    );
    data.preformulationStudies.forEach((r) =>
      pushRec(r.id, 'phase7-preformulation', 'Phase 7', r.drugName, `${r.code} · ${r.solubilityMedium || 'Preformulation'}`)
    );
    data.stabilityStudies.forEach((r) =>
      pushRec(r.id, 'phase8-stability', 'Phase 8', r.productName, `${r.batchNumber} · ${r.studyType}`)
    );
    data.validationStudies.forEach((r) =>
      pushRec(r.id, 'phase9-validation', 'Phase 9', r.methodTitle, `${r.technique} · ${r.methodCode}`)
    );
    data.qcTests.forEach((r) =>
      pushRec(r.id, 'phase10-qc', 'Phase 10', `${r.productName} – ${r.testParameter}`, `${r.batchNumber} · ${r.status}`)
    );
    data.qaRecords.forEach((r) =>
      pushRec(r.id, 'phase11-qa-gmp', 'Phase 11', r.title, `${r.recordType} · ${r.jurisdiction}`)
    );
    data.manufacturingStudies.forEach((r) =>
      pushRec(r.id, 'phase12-manufacturing', 'Phase 12', r.title, `${r.dosageForm} · ${r.code}`)
    );
    data.nanoFormulations.forEach((r) =>
      pushRec(r.id, 'phase13-nanotech', 'Phase 13', r.title, `${r.systemType} · ${r.drugName}`)
    );
    data.pkStudies.forEach((r) =>
      pushRec(r.id, 'phase14-pk', 'Phase 14', r.title, `${r.studyKind} · ${r.drugName}`)
    );
    data.researchProjects.forEach((r) =>
      pushRec(r.id, 'phase15-research', 'Phase 15', r.title, `${r.manuscriptType} · ${r.researchArea}`)
    );

    return hits.slice(0, 24);
  }, [query, data, visiblePhases]);

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) {
      setAiError('Enter a scientific or workflow question first.');
      return;
    }
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await PharmaSuiteService.aiAssist({
        moduleId: aiModuleId,
        prompt: aiPrompt.trim(),
        context: aiContext.trim() || undefined,
      });
      setAiResponse(res.response);
      setAiQuota(res.quota);
    } catch (err: any) {
      setAiError(err?.message || 'AI Assistant request failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const activeMeta = PHARMA_SUITE_PHASE_META.find((p) => p.id === activePhase);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline mb-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back to Pharma Lab Dashboard
              </button>
            )}
            <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase text-indigo-700 dark:text-indigo-400">
              <FlaskConical className="w-4 h-4" />
              Advanced Pharma Lab Suite · Phases 6–15
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {activeMeta ? `Phase ${activeMeta.num}: ${activeMeta.title}` : 'Unified Pharmaceutical R&D, QC, QA & PK Suite'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl">
              {activeMeta
                ? activeMeta.desc
                : 'Integrated workspace spanning Formulation & QbD, Preformulation, Stability, ICH Q2(R2) Validation, QC/OOS, QA/GMP, Manufacturing Scale-Up, Nanotechnology, PK/Biopharmaceutics, and Research Publication.'}
            </p>
          </div>

          <div className="w-full sm:w-80 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Phases 6–15 & saved records..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
            />
            {searchResults && (
              <div className="absolute right-0 left-0 mt-1.5 z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-2 max-h-80 overflow-y-auto space-y-1">
                {searchResults.length === 0 ? (
                  <div className="p-3 text-xs text-center text-slate-500">
                    No matching modules or records for "{query}".
                  </div>
                ) : (
                  searchResults.map((hit) => (
                    <button
                      key={`${hit.phaseId}-${hit.id}`}
                      type="button"
                      onClick={() => {
                        setActivePhase(hit.phaseId);
                        setQuery('');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {hit.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{hit.subtitle}</div>
                      </div>
                      <span className="text-[10px] font-mono text-indigo-700 dark:text-indigo-400 shrink-0">
                        {hit.phaseLabel}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Compliance & Auth Banners */}
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg px-3 py-2 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>{data.settings.complianceDisclaimer}</span>
        </div>

        {!isAuthenticated && (
          <div className="bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 rounded-lg px-3 py-2 text-[11px] text-sky-900 dark:text-sky-200">
            Read-only preview mode: calculators and simulations work locally right now. Sign in with your account to save records, run immutable QC/OOS workflows, and use the AI Assistant.
          </div>
        )}

        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-lg px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={refresh}
              className="text-xs font-semibold underline ml-3"
            >
              Retry
            </button>
          </div>
        )}

        {/* Phase Navigation Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActivePhase('overview')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
              activePhase === 'overview'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Overview
          </button>
          {visiblePhases.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePhase(p.id as PharmaSuitePhaseId)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                activePhase === p.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
              }`}
            >
              <span className="font-mono text-[10px] opacity-80">P{p.num}</span>
              <span>{p.short}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActivePhase('unified-ai')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
              activePhase === 'unified-ai'
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-800 hover:border-teal-500'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            Unified AI Assistant
          </button>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
          Loading Phases 6–15 Advanced Pharma Lab workspace…
        </div>
      )}

      {/* Overview Dashboard */}
      {!loading && activePhase === 'overview' && (
        <div className="space-y-5">
          {/* Top KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Active Modules</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {visiblePhases.length} / {PHARMA_SUITE_PHASE_META.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Admin-controlled phases</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Saved Suite Records</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {totalSavedRecords}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Across Phases 6–15</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">OOS / OOT Alerts</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {data.qcTests.filter((t) => t.status === 'OOS' || t.status === 'OOT').length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Immutable original values</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">AI Assistant</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-400 mt-1">
                {data.settings.aiEnabled ? 'Ready' : 'Off'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Anti-fabrication guardrails active
              </div>
            </div>
          </div>

          {/* 10 Phase Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {visiblePhases.map((p) => {
              const count = Number(data.counts?.[COUNT_KEYS[p.id]] ?? 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePhase(p.id as PharmaSuitePhaseId)}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3 group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        {PHASE_ICONS[p.id]}
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-slate-500">
                        PHASE {p.num}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {p.title}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                      {p.desc}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 tabular-nums">{count} saved</span>
                    <span className="text-indigo-700 dark:text-indigo-400">Open →</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Unified AI quick entry */}
          <div className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
                <Bot className="w-4 h-4" />
                Unified Pharma Lab AI Assistant (Phases 6–15)
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Ask for QbD reasoning, ICH Q1A/Q2(R2) interpretation, OOS checklists, scale-up trade-offs, nanocarrier characterization, or NCA concepts. Strictly advisory—never fabricates data or approves batch release.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePhase('unified-ai')}
              className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
            >
              Open AI Assistant →
            </button>
          </div>
        </div>
      )}

      {/* Individual Phase Workspaces */}
      {!loading && activePhase === 'phase6-formulation' && (
        <FormulationQbdWorkspace
          projects={data.formulationProjects}
          isAuthenticated={isAuthenticated}
          disclaimer={data.settings.complianceDisclaimer}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase7-preformulation' && (
        <PreformulationLabWorkspace
          studies={data.preformulationStudies}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase8-stability' && (
        <StabilityCenterWorkspace
          studies={data.stabilityStudies}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase9-validation' && (
        <AnalyticalValidationWorkspace
          studies={data.validationStudies}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase10-qc' && (
        <QualityControlLabWorkspace
          qcTests={data.qcTests}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase11-qa-gmp' && (
        <QaGmpCenterWorkspace
          qaRecords={data.qaRecords}
          permissions={permissions}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase12-manufacturing' && (
        <ManufacturingScaleUpWorkspace
          studies={data.manufacturingStudies}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase13-nanotech' && (
        <NanotechLabWorkspace
          formulations={data.nanoFormulations}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase14-pk' && (
        <BiopharmaceuticsPkWorkspace
          pkStudies={data.pkStudies}
          isAuthenticated={isAuthenticated}
          onRefresh={refresh}
        />
      )}
      {!loading && activePhase === 'phase15-research' && (
        <IntegratedResearchStudioWorkspace
          data={data}
          isAuthenticated={isAuthenticated}
          disclaimer={data.settings.complianceDisclaimer}
          onRefresh={refresh}
        />
      )}

      {/* Unified AI Assistant Tab */}
      {!loading && activePhase === 'unified-ai' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-teal-600" />
                Unified Pharma Lab AI Assistant
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Educational guidance &amp; experimental reasoning across Phases 6–15. Never generates fake lab data, DOIs, or release approvals.
              </p>
            </div>
            {aiQuota && (
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Daily quota: {aiQuota.used} / {aiQuota.limit}
              </span>
            )}
          </div>

          {!data.settings.aiEnabled && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              AI Assistant is currently disabled by an administrator.
            </div>
          )}

          <form onSubmit={handleAiSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Target Phase / Module
                </label>
                <select
                  value={aiModuleId}
                  onChange={(e) => setAiModuleId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {PHARMA_SUITE_PHASE_META.map((p) => (
                    <option key={p.id} value={p.id}>
                      Phase {p.num}: {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Optional Experimental Context (user-entered measurements, no confidential PHI)
                </label>
                <input
                  type="text"
                  value={aiContext}
                  onChange={(e) => setAiContext(e.target.value)}
                  placeholder="e.g., BCS Class II API, Carr index 24%, R² = 0.9987, accelerated 40°C/75% RH..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Question
              </label>
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Ask about QbD risk prioritization, ICH Q2(R2) linearity acceptance, OOS Phase I checklist, tip-speed scale-up assumptions, nanoparticle EE% vs DL%, or NCA terminal slope selection..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            {aiError && (
              <div className="text-xs text-rose-600 dark:text-rose-400">{aiError}</div>
            )}

            <button
              type="submit"
              disabled={aiBusy || !data.settings.aiEnabled || !isAuthenticated}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              {aiBusy ? 'Analyzing…' : isAuthenticated ? 'Ask Assistant' : 'Sign in to Use AI'}
            </button>
          </form>

          {aiResponse && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Response ({aiResponse.source === 'gemini' ? `Gemini · ${aiResponse.model || 'model'}` : 'Structured Reference Fallback'})
                </span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  AI-assisted interpretation — verify independently
                </span>
              </div>
              <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                {aiResponse.answer}
              </div>
              {aiResponse.keyPoints?.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Key Considerations
                  </div>
                  <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    {aiResponse.keyPoints.map((kp, i) => (
                      <li key={i}>{kp}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiResponse.limitations?.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    Limitations &amp; Guardrails
                  </div>
                  <ul className="list-disc pl-5 text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
                    {aiResponse.limitations.map((lm, i) => (
                      <li key={i}>{lm}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="text-[11px] text-slate-500">{aiResponse.disclaimer}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

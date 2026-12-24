import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Beaker,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Compass,
  Droplets,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GitCompare,
  History,
  Layers,
  Plus,
  RefreshCw,
  Scale,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DissolutionService, type DissolutionPermissions } from '../../../services/dissolutionService';
import type {
  DissolutionBootstrapPayload,
  DissolutionSectionId,
} from '../../../types/dissolution';
import { ApparatusLibraryPanel, MethodLibraryPanel } from './ApparatusAndLibraryPanels';
import {
  AcceptanceCriteriaPanel,
  ComparisonAndF2Panel,
  DataImportPanel,
  DrugReleaseCalculatorPanel,
  NewExperimentPanel,
  ProfileAnalyzerPanel,
  SamplingWorkspacePanel,
  SinkConditionPanel,
} from './DissolutionExperimentWorkspace';
import {
  HistoryPanel,
  IvrtIvptWorkspacePanel,
  LearningAcademyPanel,
  MethodDevelopmentPanel,
  ReleaseKineticsPanel,
  ReportsPanel,
  TroubleshootingPanel,
} from './DissolutionResearchPanels';

const NAV_ITEMS: Array<{ id: DissolutionSectionId; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'new-experiment', label: 'New Experiment', icon: <Plus className="w-3.5 h-3.5" /> },
  { id: 'apparatus-library', label: 'Apparatus Library (1–7)', icon: <Beaker className="w-3.5 h-3.5" /> },
  { id: 'methods', label: 'Method Library', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'sampling', label: 'Sampling Workspace', icon: <ClipboardList className="w-3.5 h-3.5" /> },
  { id: 'data-import', label: 'Data Import', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
  { id: 'calculator', label: 'Release Calculator', icon: <Calculator className="w-3.5 h-3.5" /> },
  { id: 'sink-condition', label: 'Sink Condition', icon: <Droplets className="w-3.5 h-3.5" /> },
  { id: 'profiles', label: 'Profile Analyzer', icon: <TrendingUp className="w-3.5 h-3.5" /> },
  { id: 'comparison', label: 'Batch Comparison', icon: <GitCompare className="w-3.5 h-3.5" /> },
  { id: 'f2-calculator', label: 'f₂ Calculator', icon: <Scale className="w-3.5 h-3.5" /> },
  { id: 'acceptance', label: 'Acceptance Criteria', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  { id: 'method-development', label: 'Method Development', icon: <Compass className="w-3.5 h-3.5" /> },
  { id: 'kinetics', label: 'Release Kinetics', icon: <TrendingUp className="w-3.5 h-3.5" /> },
  { id: 'ivrt-ivpt', label: 'IVRT / IVPT', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'troubleshooting', label: 'Troubleshooting', icon: <Wrench className="w-3.5 h-3.5" /> },
  { id: 'reports', label: 'Reports', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'academy', label: 'Learning Academy & AI', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'history', label: 'History', icon: <History className="w-3.5 h-3.5" /> },
];

const DEFAULT_PERMS: DissolutionPermissions = {
  manageDissolutionMethods: false,
  approveDissolutionCriteria: false,
  reviewDissolutionAnalyses: false,
  manageDissolutionSettings: false,
  viewAuditLogs: false,
};

export const DissolutionCenterWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user?.uid);

  const [section, setSection] = useState<DissolutionSectionId>('overview');
  const [data, setData] = useState<DissolutionBootstrapPayload | null>(null);
  const [perms, setPerms] = useState<DissolutionPermissions>(DEFAULT_PERMS);
  const [activeExpId, setActiveExpId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await DissolutionService.bootstrap();
      setData(res);
      setPerms(res.permissions);
      setActiveExpId((prev) => prev || res.experiments[0]?.id || '');
    } catch (e: any) {
      setErr(e.message || 'Failed to load Dissolution Testing Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, user?.uid]);

  const activeExp = data?.experiments.find((e) => e.id === activeExpId) || data?.experiments[0] || null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-mono font-semibold uppercase text-teal-700 dark:text-teal-400">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 hover:underline text-slate-600 dark:text-slate-400"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Pharma Lab
              </button>
            )}
            <span>/ Phase 5 · Dissolution Testing &amp; Drug Release Analyzer</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Dissolution Testing &amp; Drug Release Profile Analyzer
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl">
            USP Apparatus 1–7 library, verified sampling volume correction, sink checks, D3 profile analytics, strict f₂ similarity, staged S1/S2/S3 evaluation, 5-model release kinetics, and separate IVRT/IVPT diffusion workspace.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data && data.experiments.length > 0 && (
            <select
              value={activeExp?.id || ''}
              onChange={(e) => setActiveExpId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
            >
              {data.experiments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.code} · {e.experimentName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={load}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          Viewing in public read mode. Calculators, Apparatus 1–7 library, sink check, and Academy work immediately. Sign in to save experiments, import raw files, run evaluations, or use the AI assistant.
        </div>
      )}

      {err && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
          {err}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 transition-colors ${
              section === item.id
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-500'
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      {section === 'overview' && data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              ['Experiments', data.stats.experimentsCount],
              ['Methods', data.stats.methodsCount],
              ['Criteria', data.stats.criteriaCount],
              ['Evaluations', data.stats.evaluationsCount],
              ['Kinetics', data.stats.kineticAnalysesCount],
              ['IVRT', data.stats.ivrtStudiesCount],
              ['IVPT', data.stats.ivptStudiesCount],
              ['Simulations', data.stats.simulationCount],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5"
              >
                <div className="text-[10px] font-mono uppercase text-slate-500">{label}</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <button
              type="button"
              onClick={() => setSection('new-experiment')}
              className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 space-y-1.5"
            >
              <div className="font-bold text-sm text-teal-700 dark:text-teal-400">Start New Dissolution Run →</div>
              <p className="text-slate-600 dark:text-slate-400">Configure dosage form, USP Apparatus 1–7, media, sampling schedule, and correction protocol.</p>
            </button>
            <button
              type="button"
              onClick={() => setSection('apparatus-library')}
              className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 space-y-1.5"
            >
              <div className="font-bold text-sm text-cyan-700 dark:text-cyan-400">USP Apparatus 1–7 Schematics →</div>
              <p className="text-slate-600 dark:text-slate-400">Inspect interactive SVG schematics, principles, common errors, safety notes, and 3D Lab reference.</p>
            </button>
            <button
              type="button"
              onClick={() => setSection('calculator')}
              className="text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 space-y-1.5"
            >
              <div className="font-bold text-sm text-indigo-700 dark:text-indigo-400">Verified Release &amp; Sink Calculators →</div>
              <p className="text-slate-600 dark:text-slate-400">Deterministic single-point, cumulative volume correction, absorbance calibration, and sink ratio checks.</p>
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            {data.settings.reportDisclaimer}
          </div>
        </div>
      )}

      {section === 'new-experiment' && (
        <NewExperimentPanel
          methods={data?.methods || []}
          isAuthenticated={isAuthenticated}
          onCreated={async (exp) => {
            await load();
            setActiveExpId(exp.id);
            setSection('sampling');
          }}
        />
      )}

      {section === 'apparatus-library' && <ApparatusLibraryPanel />}

      {section === 'methods' && (
        <MethodLibraryPanel
          methods={data?.methods || []}
          permissions={perms}
          isAuthenticated={isAuthenticated}
          onRefresh={load}
        />
      )}

      {section === 'sampling' && (
        <SamplingWorkspacePanel
          experiment={activeExp}
          onUpdated={async () => {
            await load();
          }}
        />
      )}

      {section === 'data-import' && (
        <DataImportPanel
          experiment={activeExp}
          onUpdated={async () => {
            await load();
            setSection('profiles');
          }}
        />
      )}

      {section === 'calculator' && <DrugReleaseCalculatorPanel />}

      {section === 'sink-condition' && <SinkConditionPanel />}

      {section === 'profiles' && <ProfileAnalyzerPanel experiment={activeExp} />}

      {(section === 'comparison' || section === 'f2-calculator') && (
        <ComparisonAndF2Panel experiments={data?.experiments || []} />
      )}

      {section === 'acceptance' && (
        <AcceptanceCriteriaPanel
          experiment={activeExp}
          methods={data?.methods || []}
          criteria={data?.criteria || []}
          evaluations={data?.evaluations || []}
          permissions={perms}
          isAuthenticated={isAuthenticated}
          onRefresh={load}
        />
      )}

      {section === 'method-development' && <MethodDevelopmentPanel />}

      {section === 'kinetics' && (
        <ReleaseKineticsPanel
          experiment={activeExp}
          isAuthenticated={isAuthenticated}
          onSaved={load}
        />
      )}

      {section === 'ivrt-ivpt' && (
        <IvrtIvptWorkspacePanel
          ivrtStudies={data?.ivrtStudies || []}
          ivptStudies={data?.ivptStudies || []}
          isAuthenticated={isAuthenticated}
          onSaved={load}
        />
      )}

      {section === 'troubleshooting' && <TroubleshootingPanel />}

      {section === 'reports' && (
        <ReportsPanel
          experiment={activeExp}
          evaluations={data?.evaluations || []}
          kinetics={data?.kinetics || []}
          disclaimer={data?.settings.reportDisclaimer || ''}
        />
      )}

      {section === 'academy' && (
        <LearningAcademyPanel
          isAuthenticated={isAuthenticated}
          aiEnabled={data?.settings.aiEnabled ?? true}
        />
      )}

      {section === 'history' && (
        <HistoryPanel
          experiments={data?.experiments || []}
          onSelect={(id) => {
            setActiveExpId(id);
            setSection('profiles');
          }}
          onRefresh={load}
        />
      )}
    </div>
  );
};

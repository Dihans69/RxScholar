import React, { useCallback, useEffect, useState } from 'react';
import {
  Atom,
  Cpu,
  ExternalLink,
  FlaskConical,
  Pill,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { researchDrugLabService, type WorkspaceBootstrapResponse } from '../../services/researchDrugLabService';
import type { SharedLabAIMode } from '../../types/researchDrugLab';
import { ResearchLabWorkspace, type ResearchLabTabKey } from './ResearchLabWorkspace';
import { DrugLabWorkspace, type DrugLabTabKey } from './DrugLabWorkspace';
import { JobsQueueTray, SharedAIAssistantDrawer } from './SharedAssistantAndJobsPanel';

interface ResearchDrugLabShellProps {
  initialLab?: 'research' | 'drug';
  initialResearchSubTab?: ResearchLabTabKey;
  initialDrugSubTab?: DrugLabTabKey;
  onNavigateTab?: (tab: string) => void;
}

export const ResearchDrugLabShell: React.FC<ResearchDrugLabShellProps> = ({
  initialLab = 'research',
  initialResearchSubTab = 'projects',
  initialDrugSubTab = 'explorer',
  onNavigateTab,
}) => {
  const [activeLab, setActiveLab] = useState<'research' | 'drug'>(initialLab);
  const [researchSubTab, setResearchSubTab] = useState<ResearchLabTabKey>(initialResearchSubTab);
  const [drugSubTab, setDrugSubTab] = useState<DrugLabTabKey>(initialDrugSubTab);

  const [workspaceData, setWorkspaceData] = useState<WorkspaceBootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Shared AI Assistant Drawer State
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState<SharedLabAIMode>('Research Planner');
  const [aiContext, setAiContext] = useState<Record<string, unknown>>({});

  // Jobs Tray State
  const [jobsOpen, setJobsOpen] = useState(false);

  // Cross-Lab Seed State (Drug Lab -> Formulation Lab)
  const [formulationSeed, setFormulationSeed] = useState<{
    name: string;
    pubchemCid?: number;
    logP?: string;
  } | null>(null);

  // Unified Cross-Lab Search State
  const [searchOpen, setSearchOpen] = useState(false);
  const [unifiedQuery, setUnifiedQuery] = useState('');
  const [unifiedLoading, setUnifiedLoading] = useState(false);
  const [unifiedResult, setUnifiedResult] = useState<{
    localProjects: any[];
    literature: any[];
    compound: any | null;
    protein: any | null;
  } | null>(null);

  useEffect(() => {
    setActiveLab(initialLab);
  }, [initialLab]);

  useEffect(() => {
    setResearchSubTab(initialResearchSubTab);
  }, [initialResearchSubTab]);

  useEffect(() => {
    setDrugSubTab(initialDrugSubTab);
  }, [initialDrugSubTab]);

  const loadWorkspace = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await researchDrugLabService.fetchWorkspace();
      setWorkspaceData(data);
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load Research & Drug Lab backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleOpenAI = (mode: SharedLabAIMode, context: Record<string, unknown>) => {
    setAiMode(mode);
    setAiContext(context);
    setAiOpen(true);
  };

  const handleUnifiedSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unifiedQuery.trim()) return;
    setUnifiedLoading(true);
    try {
      const res = await researchDrugLabService.unifiedSearch(unifiedQuery.trim());
      setUnifiedResult(res);
    } catch {
      // ignore error in overlay
    } finally {
      setUnifiedLoading(false);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    await researchDrugLabService.cancelJob(jobId);
    await loadWorkspace();
  };

  if (loading) {
    return (
      <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
        Loading RxScholar Advanced Research Lab & Drug Lab...
      </div>
    );
  }

  if (loadError || !workspaceData) {
    return (
      <div className="p-8 bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-800 space-y-3 text-xs">
        <div className="font-bold text-rose-600">Could not initialize Research & Drug Lab</div>
        <p className="text-slate-600 dark:text-slate-300">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadWorkspace()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  const jobsCount = workspaceData.workspace.jobs.length;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-12">
      {/* Top Unified Platform Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
              <Atom className="w-3.5 h-3.5" />
              <span>RxScholar Translational Platform</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {activeLab === 'research'
                ? 'Research Lab — Experimentation, Formulation, Bioinformatics & Statistics'
                : 'Drug Lab — Drug Information, Molecular Structure, 17-Stage Discovery & PK/PD'}
            </h1>
            <p className="text-xs text-slate-300 max-w-3xl">
              Live scientific records from PubMed, Europe PMC, Crossref, OpenAlex, ClinicalTrials.gov, PubChem, ChEMBL, UniProt, RCSB PDB, AlphaFold DB, OpenFDA & DailyMed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Switch between Research Lab & Drug Lab */}
            <div className="inline-flex rounded-xl bg-slate-800 p-1 border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setActiveLab('research')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  activeLab === 'research' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                Research Lab
              </button>
              <button
                type="button"
                onClick={() => setActiveLab('drug')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  activeLab === 'drug' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Pill className="w-3.5 h-3.5" />
                Drug Lab
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-sky-400" />
              Unified Search
            </button>

            <button
              type="button"
              onClick={() => setJobsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold cursor-pointer tabular-nums"
            >
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              Jobs ({jobsCount})
            </button>

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              7-Mode AI Assistant
            </button>
          </div>
        </div>

        {/* Live Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-4 border-t border-slate-800 text-xs tabular-nums">
          <div>
            <span className="text-slate-400 block text-[11px]">Projects</span>
            <strong className="text-base font-mono">{workspaceData.workspace.projects.length}</strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">DoE Matrices</span>
            <strong className="text-base font-mono">{workspaceData.workspace.experimentalDesigns.length}</strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Formulations</span>
            <strong className="text-base font-mono">{workspaceData.workspace.formulations.length}</strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">ELN Entries</span>
            <strong className="text-base font-mono">{workspaceData.workspace.notebookEntries.length}</strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Datasets</span>
            <strong className="text-base font-mono">{workspaceData.workspace.datasets.length}</strong>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Discovery Pipelines</span>
            <strong className="text-base font-mono">{workspaceData.workspace.discoveryProjects.length}</strong>
          </div>
        </div>
      </div>

      {/* Unified Cross-Lab Search Bar Panel */}
      {searchOpen && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 dark:text-white">
              Unified Cross-Lab Search (Projects · Literature · PubChem · UniProt/PDB)
            </span>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleUnifiedSearch} className="flex gap-2">
            <input
              value={unifiedQuery}
              onChange={(e) => setUnifiedQuery(e.target.value)}
              placeholder="Search across all databases simultaneously (e.g. Empagliflozin, EGFR, SGLT2)..."
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={unifiedLoading}
              className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg cursor-pointer"
            >
              {unifiedLoading ? 'Searching...' : 'Search All'}
            </button>
          </form>

          {unifiedResult && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold">Compound Match</div>
                {unifiedResult.compound ? (
                  <>
                    <div className="font-semibold text-blue-600">{unifiedResult.compound.name}</div>
                    <div className="font-mono text-[11px]">{unifiedResult.compound.molecularFormula}</div>
                  </>
                ) : (
                  <div className="text-slate-400">No compound match</div>
                )}
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold">Protein Target Match</div>
                {unifiedResult.protein ? (
                  <>
                    <div className="font-semibold text-indigo-600">{unifiedResult.protein.proteinName}</div>
                    <div className="font-mono text-[11px]">
                      {unifiedResult.protein.uniprotAccession} · {unifiedResult.protein.pdbIds[0] || 'AlphaFold'}
                    </div>
                  </>
                ) : (
                  <div className="text-slate-400">No protein match</div>
                )}
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold">Live Literature ({unifiedResult.literature.length})</div>
                {unifiedResult.literature.slice(0, 2).map((lit: any) => (
                  <a
                    key={lit.id}
                    href={lit.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-blue-600 hover:underline truncate flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{lit.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Workspace */}
      {activeLab === 'research' ? (
        <ResearchLabWorkspace
          activeSubTab={researchSubTab}
          onChangeSubTab={setResearchSubTab}
          data={workspaceData}
          onRefreshWorkspace={loadWorkspace}
          incomingCompoundSeed={formulationSeed}
          onOpenAI={handleOpenAI}
          onNavigateTab={onNavigateTab}
        />
      ) : (
        <DrugLabWorkspace
          activeSubTab={drugSubTab}
          onChangeSubTab={setDrugSubTab}
          data={workspaceData}
          onRefreshWorkspace={loadWorkspace}
          onSendToFormulation={(seed) => {
            setFormulationSeed(seed);
            setActiveLab('research');
            setResearchSubTab('formulation');
          }}
          onOpenAI={handleOpenAI}
          onOpenJobs={() => setJobsOpen(true)}
        />
      )}

      {/* Shared Drawers */}
      <SharedAIAssistantDrawer
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        activeMode={aiMode}
        onChangeMode={setAiMode}
        contextLabel={activeLab === 'research' ? `Research Lab (${researchSubTab})` : `Drug Lab (${drugSubTab})`}
        contextPayload={aiContext}
      />

      <JobsQueueTray
        isOpen={jobsOpen}
        onClose={() => setJobsOpen(false)}
        jobs={workspaceData.workspace.jobs}
        onCancelJob={handleCancelJob}
      />
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Atom,
  BookOpen,
  Bot,
  Box,
  Crosshair,
  Dna,
  FileText,
  Filter,
  FolderKanban,
  GitBranch,
  Leaf,
  Loader2,
  Network,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryAgentSession,
  DiscoveryCompoundRecord,
  DiscoveryJobRecord,
  DiscoveryProject,
  DiscoveryProteinRecord,
  DiscoveryReport,
  DiscoverySectionId,
  DiscoveryToolStatus,
  DiscoveryWorkflow,
  DiscoveryWorkflowRun,
  LeadOptimizationRecord,
} from '../../types/discoveryAi';
import { DiscoveryAgentView } from './DiscoveryAgentView';
import { ProteinAndPocketView } from './ProteinAndPocketView';
import { DockingAndScreeningView } from './DockingAndScreeningView';
import { AdmetAndMdView } from './AdmetAndMdView';
import { CompoundAndDtiView } from './CompoundAndDtiView';
import { NaturalProductsAndLeadOptView } from './NaturalProductsAndLeadOptView';
import { WorkflowBuilderView } from './WorkflowBuilderView';
import { Molecular3DLabView } from './Molecular3DLabView';
import { ProjectsReportsKbView } from './ProjectsReportsKbView';

interface DiscoveryAIShellProps {
  onNavigateTab?: (tab: string) => void;
}

const NAV_ITEMS: Array<{ id: DiscoverySectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'agent', label: 'Discovery Agent', icon: Bot },
  { id: 'protein', label: 'Protein Intelligence', icon: Dna },
  { id: 'pockets', label: 'Binding Pockets', icon: Target },
  { id: 'docking', label: 'Molecular Docking', icon: Crosshair },
  { id: 'screening', label: 'Virtual Screening', icon: Filter },
  { id: 'admet', label: 'ADMET & Toxicity', icon: ShieldAlert },
  { id: 'md', label: 'Molecular Dynamics', icon: Activity },
  { id: 'dti', label: 'Drug–Target (DTI)', icon: Network },
  { id: 'compounds', label: 'Compound Intel', icon: Atom },
  { id: 'natural-products', label: 'Natural Products', icon: Leaf },
  { id: 'lead-opt', label: 'Lead Optimization', icon: Sparkles },
  { id: 'workflows', label: 'Workflow Builder', icon: GitBranch },
  { id: '3d-lab', label: 'Molecular 3D Lab', icon: Box },
  { id: 'projects', label: 'Research Projects', icon: FolderKanban },
  { id: 'reports', label: 'Discovery Reports', icon: FileText },
  { id: 'knowledge-base', label: 'Knowledge Base', icon: BookOpen },
];

const CROSS_MODULE_LINKS = [
  { tab: 'research', label: 'Literature Center' },
  { tab: 'drug-lab', label: 'Drug Lab' },
  { tab: 'pharma-lab', label: 'Pharma Lab' },
  { tab: 'industrial-pharmacy', label: 'Formulation' },
  { tab: 'writing-studio', label: 'Writing Studio' },
];

export const DiscoveryAIShell: React.FC<DiscoveryAIShellProps> = ({ onNavigateTab }) => {
  const [section, setSection] = useState<DiscoverySectionId>('agent');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [toolsStatus, setToolsStatus] = useState<DiscoveryToolStatus[]>([]);
  const [projects, setProjects] = useState<DiscoveryProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [proteins, setProteins] = useState<DiscoveryProteinRecord[]>([]);
  const [compounds, setCompounds] = useState<DiscoveryCompoundRecord[]>([]);
  const [jobs, setJobs] = useState<DiscoveryJobRecord[]>([]);
  const [workflows, setWorkflows] = useState<DiscoveryWorkflow[]>([]);
  const [workflowRuns, setWorkflowRuns] = useState<DiscoveryWorkflowRun[]>([]);
  const [agentSessions, setAgentSessions] = useState<DiscoveryAgentSession[]>([]);
  const [leadOpts, setLeadOpts] = useState<LeadOptimizationRecord[]>([]);
  const [reports, setReports] = useState<DiscoveryReport[]>([]);

  // Cross-section shared research context
  const [selectedProtein, setSelectedProtein] = useState<DiscoveryProteinRecord | null>(null);
  const [selectedCompound, setSelectedCompound] = useState<DiscoveryCompoundRecord | null>(null);
  const [admetSeed, setAdmetSeed] = useState<{ smiles: string; name: string }>({ smiles: '', name: '' });
  const [lab3dSeed, setLab3dSeed] = useState<{ pdbId?: string; alphaFoldId?: string }>({});

  const loadWorkspace = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.bootstrap();
      setIsAuthenticated(res.isAuthenticated);
      setGeminiConfigured(res.geminiConfigured);
      setToolsStatus(res.toolsStatus || []);
      setProjects(res.workspace.projects || []);
      setActiveProjectId(res.workspace.projects?.[0]?.id || '');
      setProteins(res.workspace.proteins || []);
      setSelectedProtein(res.workspace.proteins?.[0] || null);
      setCompounds(res.workspace.compounds || []);
      setSelectedCompound(res.workspace.compounds?.[0] || null);
      setJobs(res.workspace.jobs || []);
      setWorkflows(res.workspace.workflows || []);
      setWorkflowRuns(res.workspace.workflowRuns || []);
      setAgentSessions(res.workspace.agentSessions || []);
      setLeadOpts(res.workspace.leadOptimizations || []);
      setReports(res.workspace.reports || []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load Discovery AI workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId);
  const configuredCount = toolsStatus.filter((t) => t.configured).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-[1600px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      {/* Top Header Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-slate-900 via-teal-950 to-indigo-950 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest bg-teal-500/20 text-teal-200 border border-teal-400/30">
              Discovery AI
            </span>
            <span className="text-[11px] text-slate-300">
              Computational Drug Discovery & Scientific Workflow Platform
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            RxScholar Discovery AI Laboratory
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            Live UniProt, RCSB PDB, AlphaFold DB, InterPro, PubChem, ChEMBL, OpenFDA, LOTUS, and Europe PMC pipelines.
            External GPU/compute engines: {configuredCount}/{toolsStatus.length} configured.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeProjectId}
            onChange={(e) => setActiveProjectId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white focus:outline-none"
          >
            <option value="" className="text-slate-900">All / No active project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="text-slate-900">
                Project: {p.title}
              </option>
            ))}
          </select>
          {onNavigateTab && (
            <div className="hidden xl:flex items-center gap-1.5">
              {CROSS_MODULE_LINKS.map((lnk) => (
                <button
                  key={lnk.tab}
                  onClick={() => onNavigateTab(lnk.tab)}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-slate-100 transition"
                >
                  {lnk.label}
                  <ArrowUpRight className="h-3 w-3 opacity-75" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Main Split Shell */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sub-navigation Rail */}
        <aside className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible lg:sticky lg:top-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition text-left shrink-0 ${
                  active
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Active Workspace Pane */}
        <main className="lg:col-span-10 min-w-0">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-16 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
              Loading Discovery AI workspace…
            </div>
          ) : (
            <>
              {section === 'agent' && (
                <DiscoveryAgentView
                  sessions={agentSessions}
                  activeProject={activeProject}
                  geminiConfigured={geminiConfigured}
                  isAuthenticated={isAuthenticated}
                  onSessionUpdated={(s) =>
                    setAgentSessions((prev) => [s, ...prev.filter((x) => x.id !== s.id)])
                  }
                  onSendPlanToWorkflow={(wf) => {
                    setWorkflows((prev) => [wf, ...prev.filter((x) => x.id !== wf.id)]);
                    setSection('workflows');
                  }}
                  onCreateReportFromSession={async (sess) => {
                    try {
                      const res = await DiscoveryAiClient.generateReport({
                        projectId: activeProject?.id,
                        title: `Agent Report — ${sess.title.slice(0, 40)}`,
                        objective: sess.messages[0]?.text || sess.title,
                        targetSummary: sess.targetName,
                        comparativeAnalysis: sess.messages.filter((m) => m.role === 'agent').map((m) => m.text).join('\n\n'),
                        references: sess.messages.flatMap((m) => m.citations || []),
                      });
                      setReports((prev) => [res.report, ...prev.filter((r) => r.id !== res.report.id)]);
                      setSection('reports');
                    } catch (err: any) {
                      setError(err?.message || 'Report generation failed.');
                    }
                  }}
                />
              )}

              {(section === 'protein' || section === 'pockets') && (
                <ProteinAndPocketView
                  mode={section}
                  activeProject={activeProject}
                  selectedProtein={selectedProtein}
                  savedProteins={proteins}
                  jobs={jobs}
                  toolsStatus={toolsStatus}
                  isAuthenticated={isAuthenticated}
                  onSelectProtein={setSelectedProtein}
                  onProteinSaved={(p) => setProteins((prev) => [p, ...prev.filter((x) => x.id !== p.id)])}
                  onJobCreated={(j) => setJobs((prev) => [j, ...prev.filter((x) => x.id !== j.id)])}
                  onOpen3DLab={(pdbId, alphaFoldId) => {
                    setLab3dSeed({ pdbId, alphaFoldId });
                    setSection('3d-lab');
                  }}
                  onSendToDocking={(p) => {
                    setSelectedProtein(p);
                    setSection('docking');
                  }}
                />
              )}

              {(section === 'docking' || section === 'screening') && (
                <DockingAndScreeningView
                  mode={section}
                  activeProject={activeProject}
                  selectedProtein={selectedProtein}
                  selectedCompound={selectedCompound}
                  savedCompounds={compounds}
                  jobs={jobs}
                  toolsStatus={toolsStatus}
                  isAuthenticated={isAuthenticated}
                  onJobCreated={(j) => setJobs((prev) => [j, ...prev.filter((x) => x.id !== j.id)])}
                  onCompoundFound={(c) => {
                    setSelectedCompound(c);
                    setCompounds((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
                  }}
                  onSendToAdmet={(smiles, name) => {
                    setAdmetSeed({ smiles, name });
                    setSection('admet');
                  }}
                />
              )}

              {(section === 'admet' || section === 'md') && (
                <AdmetAndMdView
                  mode={section}
                  activeProject={activeProject}
                  initialSmiles={admetSeed.smiles || selectedCompound?.smiles || ''}
                  initialCompoundName={admetSeed.name || selectedCompound?.name || ''}
                  jobs={jobs}
                  toolsStatus={toolsStatus}
                  isAuthenticated={isAuthenticated}
                  onJobCreated={(j) => setJobs((prev) => [j, ...prev.filter((x) => x.id !== j.id)])}
                />
              )}

              {(section === 'compounds' || section === 'dti') && (
                <CompoundAndDtiView
                  mode={section}
                  activeProject={activeProject}
                  selectedCompound={selectedCompound}
                  savedCompounds={compounds}
                  isAuthenticated={isAuthenticated}
                  onSelectCompound={setSelectedCompound}
                  onCompoundSaved={(c) => setCompounds((prev) => [c, ...prev.filter((x) => x.id !== c.id)])}
                  onSendToDocking={(c) => {
                    setSelectedCompound(c);
                    setSection('docking');
                  }}
                  onSendToAdmet={(smiles, name) => {
                    setAdmetSeed({ smiles, name });
                    setSection('admet');
                  }}
                />
              )}

              {(section === 'natural-products' || section === 'lead-opt') && (
                <NaturalProductsAndLeadOptView
                  mode={section}
                  activeProject={activeProject}
                  savedLeadOpts={leadOpts}
                  toolsStatus={toolsStatus}
                  isAuthenticated={isAuthenticated}
                  onLeadOptSaved={(r) => setLeadOpts((prev) => [r, ...prev])}
                  onSendToAdmet={(smiles, name) => {
                    setAdmetSeed({ smiles, name });
                    setSection('admet');
                  }}
                />
              )}

              {section === 'workflows' && (
                <WorkflowBuilderView
                  workflows={workflows}
                  runs={workflowRuns}
                  activeProject={activeProject}
                  isAuthenticated={isAuthenticated}
                  onWorkflowSaved={(wf) => setWorkflows((prev) => [wf, ...prev.filter((x) => x.id !== wf.id)])}
                  onWorkflowDeleted={(id) => setWorkflows((prev) => prev.filter((x) => x.id !== id))}
                  onRunCompleted={(r) => setWorkflowRuns((prev) => [r, ...prev])}
                />
              )}

              {section === '3d-lab' && (
                <Molecular3DLabView
                  initialPdbId={lab3dSeed.pdbId || selectedProtein?.selectedPdbId || '1M17'}
                  initialAlphaFoldId={lab3dSeed.alphaFoldId || selectedProtein?.alphaFoldId || ''}
                />
              )}

              {(section === 'projects' || section === 'reports' || section === 'knowledge-base') && (
                <ProjectsReportsKbView
                  mode={section}
                  projects={projects}
                  activeProject={activeProject}
                  reports={reports}
                  toolsStatus={toolsStatus}
                  isAuthenticated={isAuthenticated}
                  onSelectProject={setActiveProjectId}
                  onProjectSaved={(p) => setProjects((prev) => [p, ...prev.filter((x) => x.id !== p.id)])}
                  onProjectDeleted={(id) => setProjects((prev) => prev.filter((x) => x.id !== id))}
                  onReportCreated={(r) => setReports((prev) => [r, ...prev.filter((x) => x.id !== r.id)])}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

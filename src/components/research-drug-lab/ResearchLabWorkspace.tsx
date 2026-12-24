import React, { useState } from 'react';
import {
  Beaker,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  Dna,
  ExternalLink,
  FileText,
  FolderKanban,
  Lightbulb,
  Microscope,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { researchDrugLabService, type WorkspaceBootstrapResponse } from '../../services/researchDrugLabService';
import type {
  LiveLiteratureRecord,
  ResearchDataSourceId,
  ResearchGapReportItem,
  ResearchLabProjectType,
  ResearchLabProjectV2,
  ResearchQuestionRecord,
  SharedLabAIMode,
} from '../../types/researchDrugLab';
import { DoEAndFormulationLab } from './DoEAndFormulationLab';
import { DataAnalysisBioinformaticsExportLab } from './DataAnalysisBioinformaticsExportLab';

export type ResearchLabTabKey =
  | 'projects'
  | 'literature'
  | 'gaps-questions'
  | 'doe'
  | 'formulation'
  | 'analytical'
  | 'bioinformatics'
  | 'data-analysis'
  | 'notebook'
  | 'export';

const ALL_12_RESEARCH_TYPES: ResearchLabProjectType[] = [
  'Experimental Pharmacy Research',
  'Drug Formulation Study',
  'Pharmacology Research',
  'Medicinal Chemistry Research',
  'Computational Drug Design',
  'Analytical Method Development',
  'Nanotechnology Research',
  'Clinical Pharmacy Research',
  'Systematic Literature Review',
  'Academic Thesis Research',
  'PhD Dissertation Project',
  'Bioinformatics Research',
];

const LIT_SOURCES: Array<{ id: ResearchDataSourceId; label: string }> = [
  { id: 'pubmed', label: 'PubMed (NCBI)' },
  { id: 'europe_pmc', label: 'Europe PMC' },
  { id: 'crossref', label: 'Crossref' },
  { id: 'openalex', label: 'OpenAlex' },
  { id: 'clinicaltrials', label: 'ClinicalTrials.gov' },
  { id: 'semantic_scholar', label: 'Semantic Scholar' },
];

interface ResearchLabWorkspaceProps {
  activeSubTab: ResearchLabTabKey;
  onChangeSubTab: (tab: ResearchLabTabKey) => void;
  data: WorkspaceBootstrapResponse;
  onRefreshWorkspace: () => Promise<void>;
  incomingCompoundSeed?: { name: string; pubchemCid?: number; logP?: string } | null;
  onOpenAI: (mode: SharedLabAIMode, context: Record<string, unknown>) => void;
  onNavigateTab?: (tab: string) => void;
}

export const ResearchLabWorkspace: React.FC<ResearchLabWorkspaceProps> = ({
  activeSubTab,
  onChangeSubTab,
  data,
  onRefreshWorkspace,
  incomingCompoundSeed,
  onOpenAI,
  onNavigateTab,
}) => {
  const { workspace, settings } = data;
  const availableTypes = settings.enabledResearchTypes?.length
    ? settings.enabledResearchTypes
    : ALL_12_RESEARCH_TYPES;

  const [selectedProjectId, setSelectedProjectId] = useState<string>(workspace.projects[0]?.id || '');
  const activeProject =
    workspace.projects.find((p) => p.id === selectedProjectId) || workspace.projects[0] || null;

  // Project Wizard State
  const [showWizard, setShowWizard] = useState(workspace.projects.length === 0);
  const [projTitle, setProjTitle] = useState('');
  const [projType, setProjType] = useState<ResearchLabProjectType>(availableTypes[0] || 'Drug Formulation Study');
  const [projTarget, setProjTarget] = useState('');
  const [projObjective, setProjObjective] = useState('');
  const [projMethod, setProjMethod] = useState('');

  // Literature State
  const [litQuery, setLitQuery] = useState('PLGA nanoparticles bioavailability');
  const [litYearFrom, setLitYearFrom] = useState<string>('2020');
  const [selectedLitSources, setSelectedLitSources] = useState<ResearchDataSourceId[]>([
    'pubmed',
    'europe_pmc',
    'crossref',
    'openalex',
  ]);
  const [litResults, setLitResults] = useState<LiveLiteratureRecord[]>([]);
  const [litErrors, setLitErrors] = useState<Record<string, string>>({});
  const [litLoading, setLitLoading] = useState(false);
  const [selectedPaperIds, setSelectedPaperIds] = useState<string[]>([]);
  const [collectionName, setCollectionName] = useState('');

  // Gaps & Hypothesis Builder State
  const [gapTopic, setGapTopic] = useState('');
  const [gaps, setGaps] = useState<ResearchGapReportItem[]>([]);
  const [gapSynthesis, setGapSynthesis] = useState('');
  const [gapLoading, setGapLoading] = useState(false);
  const [qTopic, setQTopic] = useState('');
  const [qFramework, setQFramework] = useState<'PICO' | 'FINER' | 'SPIDER' | 'Hypothesis-Driven'>('PICO');
  const [qNotes, setQNotes] = useState('');
  const [builtQuestions, setBuiltQuestions] = useState<ResearchQuestionRecord[]>(workspace.questions || []);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const navTabs: Array<{ id: ResearchLabTabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'projects', label: '12-Type Projects', icon: FolderKanban },
    { id: 'literature', label: 'Literature Discovery', icon: BookOpen },
    { id: 'gaps-questions', label: 'Gap & Question Builder', icon: Lightbulb },
    { id: 'doe', label: 'Experimental DoE', icon: Sliders },
    { id: 'formulation', label: 'Formulation & Nanotech', icon: Beaker },
    { id: 'analytical', label: 'Analytical & ICH Q2', icon: Microscope },
    { id: 'bioinformatics', label: 'Bioinformatics & 3D Protein', icon: Dna },
    { id: 'data-analysis', label: 'Data & Stats Lab', icon: TrendingUp },
    { id: 'notebook', label: 'Digital Lab Notebook', icon: ClipboardList },
    { id: 'export', label: 'Export & Writing Bridge', icon: FileText },
  ];

  // Handlers
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    setError(null);
    try {
      const saved = await researchDrugLabService.saveProject({
        title: projTitle.trim(),
        researchType: projType,
        diseaseOrTarget: projTarget.trim(),
        objective: projObjective.trim() || 'Structured pharmaceutical investigation.',
        methodologySummary: projMethod.trim() || 'Literature-backed experimental workflow.',
        status: 'active',
      });
      await onRefreshWorkspace();
      setSelectedProjectId(saved.id);
      setProjTitle('');
      setProjObjective('');
      setProjMethod('');
      setShowWizard(false);
      setNotice(`Created "${saved.title}" (${saved.researchType}).`);
    } catch (err: any) {
      setError(err?.message || 'Could not create research project.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await researchDrugLabService.deleteProject(id);
      await onRefreshWorkspace();
      setNotice('Project deleted.');
    } catch (err: any) {
      setError(err?.message || 'Delete failed.');
    }
  };

  const handleSearchLiterature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!litQuery.trim()) return;
    setLitLoading(true);
    setError(null);
    try {
      const res = await researchDrugLabService.searchLiterature({
        query: litQuery.trim(),
        sources: selectedLitSources,
        limitPerSource: 4,
        yearFrom: litYearFrom ? Number(litYearFrom) : undefined,
      });
      setLitResults(res.records);
      setLitErrors(res.sourceErrors || {});
      setSelectedPaperIds(res.records.slice(0, 4).map((r) => r.id));
    } catch (err: any) {
      setError(err?.message || 'Literature search failed.');
    } finally {
      setLitLoading(false);
    }
  };

  const handleSaveCollection = async () => {
    const selected = litResults.filter((p) => selectedPaperIds.includes(p.id));
    if (selected.length === 0) {
      setError('Select at least one paper to save into a collection.');
      return;
    }
    try {
      const saved = await researchDrugLabService.saveLiteratureCollection({
        name: collectionName.trim() || `${litQuery.trim()} Collection`,
        projectId: activeProject?.id,
        papers: selected,
        tags: [litQuery.trim()],
      });
      await onRefreshWorkspace();
      setCollectionName('');
      setNotice(`Saved "${saved.name}" (${saved.papers.length} papers).`);
    } catch (err: any) {
      setError(err?.message || 'Failed to save literature collection.');
    }
  };

  const handleAnalyzeGaps = async () => {
    const targetPapers = litResults.filter((p) => selectedPaperIds.includes(p.id));
    if (targetPapers.length === 0) {
      setError('Run a Literature Discovery search first and select 1–6 papers to ground gap detection.');
      return;
    }
    setGapLoading(true);
    setError(null);
    try {
      const res = await researchDrugLabService.analyzeResearchGaps({
        topic: gapTopic.trim() || litQuery.trim() || activeProject?.title || 'Pharmaceutical Research',
        papers: targetPapers,
      });
      setGaps(res.gaps);
      setGapSynthesis(res.synthesisSummary);
    } catch (err: any) {
      setError(err?.message || 'Gap analysis failed.');
    } finally {
      setGapLoading(false);
    }
  };

  const handleBuildQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qTopic.trim()) return;
    setGapLoading(true);
    setError(null);
    try {
      const res = await researchDrugLabService.buildResearchQuestion({
        topic: qTopic.trim(),
        framework: qFramework,
        contextNotes: qNotes.trim() || undefined,
        projectId: activeProject?.id,
      });
      setBuiltQuestions((prev) => [res.question, ...prev]);
      await onRefreshWorkspace();
      setNotice('Generated structured question, null/alternative hypotheses, and feasibility check.');
    } catch (err: any) {
      setError(err?.message || 'Question builder failed.');
    } finally {
      setGapLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Research Lab Sub-navigation */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-2 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = activeSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* TAB: PROJECTS & 12-TYPE WIZARD */}
      {activeSubTab === 'projects' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Research Lab Projects ({workspace.projects.length})
              </h3>
              <p className="text-xs text-slate-500">
                Supports 12 pharmaceutical, formulation, analytical, clinical, nanotechnology, bioinformatics & thesis tracks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowWizard((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showWizard ? 'Hide Wizard' : 'New 12-Type Project'}
            </button>
          </div>

          {showWizard && (
            <form
              onSubmit={handleCreateProject}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 text-xs"
            >
              <div className="font-bold text-sm text-slate-900 dark:text-white">
                Project Creation Wizard
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                  placeholder="Project Title * (e.g. Curcumin-Loaded NLC Gel Optimization)"
                  className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <select
                  value={projType}
                  onChange={(e) => setProjType(e.target.value as ResearchLabProjectType)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {availableTypes.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  value={projTarget}
                  onChange={(e) => setProjTarget(e.target.value)}
                  placeholder="Disease, API, or Biological Target"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  value={projObjective}
                  onChange={(e) => setProjObjective(e.target.value)}
                  placeholder="Primary Research Objective"
                  className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <textarea
                rows={2}
                value={projMethod}
                onChange={(e) => setProjMethod(e.target.value)}
                placeholder="Planned methodology / instruments / study outline..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Initialize Project
                </button>
              </div>
            </form>
          )}

          {workspace.projects.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {workspace.projects.map((p: ResearchLabProjectV2) => {
                const isSelected = activeProject?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedProjectId(p.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition space-y-2 ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                        {p.researchType}
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleDeleteProject(p.id);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{p.objective}</p>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{p.diseaseOrTarget || 'General Track'}</span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onOpenAI('Research Planner', { project: p });
                        }}
                        className="text-blue-600 font-semibold hover:underline cursor-pointer"
                      >
                        AI Plan →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: LIVE LITERATURE DISCOVERY */}
      {activeSubTab === 'literature' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSearchLiterature}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                Live Scientific Literature & Clinical Trials Discovery Engine
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Queries live PubMed, Europe PMC, Crossref, OpenAlex, ClinicalTrials.gov, and Semantic Scholar APIs — every citation links directly to the source record.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={litQuery}
                onChange={(e) => setLitQuery(e.target.value)}
                placeholder="Search compounds, formulations, clinical trials, DOIs, mechanisms..."
                className="flex-1 min-w-[240px] px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                type="number"
                value={litYearFrom}
                onChange={(e) => setLitYearFrom(e.target.value)}
                placeholder="Year from"
                className="w-24 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              <button
                type="submit"
                disabled={litLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                {litLoading ? 'Searching Live APIs...' : 'Search Sources'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {LIT_SOURCES.map((src) => {
                const checked = selectedLitSources.includes(src.id);
                return (
                  <label key={src.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedLitSources((prev) =>
                          checked ? prev.filter((x) => x !== src.id) : [...prev, src.id]
                        )
                      }
                    />
                    <span>{src.label}</span>
                  </label>
                );
              })}
            </div>
          </form>

          {Object.keys(litErrors).length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              {Object.entries(litErrors).map(([src, msg]) => (
                <div key={src}>
                  <strong>{src}:</strong> {msg}
                </div>
              ))}
            </div>
          )}

          {litResults.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800 text-xs">
                <div className="font-bold">
                  Live Results ({litResults.length}) · Selected: {selectedPaperIds.length}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={collectionName}
                    onChange={(e) => setCollectionName(e.target.value)}
                    placeholder="Collection name..."
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCollection}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                  >
                    <BookMarked className="w-3.5 h-3.5" /> Save Collection
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab('gaps-questions')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Analyze Gaps from Selected
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {litResults.map((rec) => {
                  const selected = selectedPaperIds.includes(rec.id);
                  return (
                    <div
                      key={rec.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              setSelectedPaperIds((prev) =>
                                selected ? prev.filter((id) => id !== rec.id) : [...prev, rec.id]
                              )
                            }
                            className="mt-1"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">
                              <span>{rec.provenance.sourceName}</span>
                              {rec.publicationYear && <span>· {rec.publicationYear}</span>}
                              {rec.pmid && <span>· PMID: {rec.pmid}</span>}
                              {rec.doi && <span className="font-mono">· DOI: {rec.doi}</span>}
                              {rec.nctId && <span>· {rec.nctId}</span>}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                              {rec.title}
                            </h4>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {rec.authors.slice(0, 4).join(', ')}
                              {rec.journal ? ` · ${rec.journal}` : ''}
                            </div>
                          </div>
                        </label>
                        <a
                          href={rec.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold shrink-0"
                        >
                          Source <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                        {rec.abstract || 'No abstract returned by upstream index.'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {workspace.collections.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-2.5 text-xs">
              <h4 className="text-sm font-bold">Saved Literature Collections ({workspace.collections.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {workspace.collections.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="font-bold">{c.name}</div>
                    <div className="text-slate-500 tabular-nums">{c.papers.length} verified records</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: EVIDENCE-LINKED GAP ANALYZER & QUESTION BUILDER */}
      {activeSubTab === 'gaps-questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-blue-600" />
                Evidence-Linked Research Gap Analyzer
              </h3>
              <p className="text-slate-500 mt-0.5">
                Every gap finding must cite real PMIDs/DOIs/NCTs from your selected Literature Discovery papers ({selectedPaperIds.length} currently selected).
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={gapTopic}
                onChange={(e) => setGapTopic(e.target.value)}
                placeholder="Focus topic for gap detection..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={gapLoading}
                onClick={handleAnalyzeGaps}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                {gapLoading ? 'Analyzing...' : 'Analyze Gaps'}
              </button>
            </div>
            {gapSynthesis && (
              <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                {gapSynthesis}
              </div>
            )}
            <div className="space-y-2.5">
              {gaps.map((g) => (
                <div key={g.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-blue-600 dark:text-blue-400">{g.category}</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {g.evidenceClassification}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white">{g.gapStatement}</div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Proposed direction: {g.proposedStudyDirection}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    Grounded Citations: {g.supportingCitations.join(', ') || 'Selected papers'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                Research Question, Hypothesis & Feasibility Builder
              </h3>
              <p className="text-slate-500 mt-0.5">
                Structure PICO, FINER, or SPIDER questions with null/alternative hypotheses and equipment feasibility scores.
              </p>
            </div>
            <form onSubmit={handleBuildQuestion} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  value={qTopic}
                  onChange={(e) => setQTopic(e.target.value)}
                  placeholder="Research problem or hypothesis topic *"
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <select
                  value={qFramework}
                  onChange={(e) => setQFramework(e.target.value as any)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="PICO">PICO Framework</option>
                  <option value="FINER">FINER Criteria</option>
                  <option value="SPIDER">SPIDER Qualitative</option>
                  <option value="Hypothesis-Driven">Hypothesis-Driven</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={qNotes}
                onChange={(e) => setQNotes(e.target.value)}
                placeholder="Lab constraints, instrumentation available, or target population notes..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={gapLoading}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                {gapLoading ? 'Generating...' : 'Build Structured Question & Feasibility'}
              </button>
            </form>

            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {builtQuestions.map((q) => (
                <div key={q.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-600">{q.framework}</span>
                    <span className="font-mono font-bold tabular-nums">
                      Feasibility: {q.feasibilityCheck.scoreOutOf10}/10 · ~{q.feasibilityCheck.timeEstimateWeeks} wks
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white">{q.researchQuestion}</div>
                  <div><strong>H₀:</strong> {q.nullHypothesis}</div>
                  <div><strong>H₁:</strong> {q.alternativeHypothesis}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-LABS */}
      {(activeSubTab === 'doe' || activeSubTab === 'formulation' || activeSubTab === 'analytical') && (
        <DoEAndFormulationLab
          mode={activeSubTab}
          projectId={activeProject?.id}
          designs={workspace.experimentalDesigns}
          formulations={workspace.formulations}
          analyticalMethods={workspace.analyticalMethods}
          incomingCompoundSeed={incomingCompoundSeed}
          onDesignSaved={() => {
            void onRefreshWorkspace();
          }}
          onFormulationSaved={() => {
            void onRefreshWorkspace();
          }}
          onAnalyticalSaved={() => {
            void onRefreshWorkspace();
          }}
          onOpenAI={onOpenAI}
        />
      )}

      {(activeSubTab === 'bioinformatics' ||
        activeSubTab === 'data-analysis' ||
        activeSubTab === 'notebook' ||
        activeSubTab === 'export') && (
        <DataAnalysisBioinformaticsExportLab
          mode={activeSubTab}
          activeProject={activeProject}
          datasets={workspace.datasets}
          notebookEntries={workspace.notebookEntries}
          onDatasetIngested={() => {
            void onRefreshWorkspace();
          }}
          onNotebookSaved={() => {
            void onRefreshWorkspace();
          }}
          onOpenAI={onOpenAI}
          onNavigateTab={onNavigateTab}
        />
      )}
    </div>
  );
};

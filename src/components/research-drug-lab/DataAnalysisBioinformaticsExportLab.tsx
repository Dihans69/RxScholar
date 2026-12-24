import React, { useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  ClipboardList,
  Dna,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Lock,
  Search,
  Send,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { researchDrugLabService } from '../../services/researchDrugLabService';
import { BioinformaticsDashboard } from '../bioinformatics/BioinformaticsDashboard';
import { researchService } from '../../services/researchService';
import { ProteinPdb3DViewer } from './ProteinPdb3DViewer';
import type {
  DigitalNotebookEntryV2,
  ParsedDatasetSummary,
  ProteinTargetRecord,
  ResearchLabProjectV2,
  SharedLabAIMode,
  StatisticalTestResult,
} from '../../types/researchDrugLab';

interface DataBioExportProps {
  mode: 'bioinformatics' | 'data-analysis' | 'notebook' | 'export';
  activeProject?: ResearchLabProjectV2 | null;
  datasets: Array<Omit<ParsedDatasetSummary, 'allRows'>>;
  notebookEntries: DigitalNotebookEntryV2[];
  onDatasetIngested: (ds: ParsedDatasetSummary) => void;
  onNotebookSaved: (entry: DigitalNotebookEntryV2) => void;
  onOpenAI: (mode: SharedLabAIMode, context: Record<string, unknown>) => void;
  onNavigateTab?: (tab: string) => void;
}

export const DataAnalysisBioinformaticsExportLab: React.FC<DataBioExportProps> = ({
  mode,
  activeProject,
  datasets,
  notebookEntries,
  onDatasetIngested,
  onNotebookSaved,
  onOpenAI,
  onNavigateTab,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ---------------- Bioinformatics State ----------------
  const [proteinQuery, setProteinQuery] = useState('P00533');
  const [proteinLoading, setProteinLoading] = useState(false);
  const [liveProtein, setLiveProtein] = useState<ProteinTargetRecord | null>(null);
  const [proteinExplanation, setProteinExplanation] = useState<string>('');
  const [showSequenceSuite, setShowSequenceSuite] = useState(false);

  // ---------------- Data Analysis State ----------------
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>(datasets[0]?.datasetId || '');
  const [activeDatasetDetail, setActiveDatasetDetail] = useState<Omit<ParsedDatasetSummary, 'allRows'> | null>(
    datasets[0] || null
  );
  const [testType, setTestType] = useState<StatisticalTestResult['testType']>('t-test');
  const [colA, setColA] = useState('');
  const [colB, setColB] = useState('');
  const [groupCol, setGroupCol] = useState('');
  const [statResult, setStatResult] = useState<StatisticalTestResult | null>(null);
  const [aiStatInterpret, setAiStatInterpret] = useState('');
  const [statLoading, setStatLoading] = useState(false);

  // ---------------- Digital Notebook State ----------------
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>(notebookEntries[0]?.id || '');
  const [nbExpCode, setNbExpCode] = useState(`ELN-${new Date().getFullYear()}-${String(notebookEntries.length + 1).padStart(3, '0')}`);
  const [nbTitle, setNbTitle] = useState('');
  const [nbAim, setNbAim] = useState('');
  const [nbHypothesis, setNbHypothesis] = useState('');
  const [nbProtocol, setNbProtocol] = useState('');
  const [nbObservations, setNbObservations] = useState('');
  const [nbConclusions, setNbConclusions] = useState('');
  const [nbStatus, setNbStatus] = useState<'Draft' | 'In Review' | 'Signed & Locked'>('Draft');
  const [nbChangeNote, setNbChangeNote] = useState('Recorded benchtop updates');

  const currentDataset =
    activeDatasetDetail && activeDatasetDetail.datasetId === selectedDatasetId
      ? activeDatasetDetail
      : datasets.find((d) => d.datasetId === selectedDatasetId) || datasets[0] || null;

  const selectedNotebook = notebookEntries.find((n) => n.id === selectedNotebookId) || null;

  // Handlers: Bioinformatics
  const handleLookupProtein = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proteinQuery.trim()) return;
    setProteinLoading(true);
    setError(null);
    setProteinExplanation('');
    try {
      const protein = await researchDrugLabService.lookupProteinTarget(proteinQuery.trim());
      setLiveProtein(protein);
      setNotice(`Retrieved verified protein profile from ${protein.provenance.sourceName}.`);
    } catch (err: any) {
      setError(err?.message || 'Protein lookup failed.');
    } finally {
      setProteinLoading(false);
    }
  };

  const handleExplainProtein = async () => {
    if (!liveProtein) return;
    setProteinLoading(true);
    setError(null);
    try {
      const res = await researchDrugLabService.explainProteinTarget({ protein: liveProtein });
      setProteinExplanation(res.explanation);
    } catch (err: any) {
      setError(err?.message || 'AI protein explanation failed.');
    } finally {
      setProteinLoading(false);
    }
  };

  // Handlers: Data Analysis
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setStatLoading(true);

    try {
      const isXlsx = file.name.toLowerCase().endsWith('.xlsx');
      const content = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read uploaded file.'));
        reader.onload = () => {
          if (isXlsx && reader.result instanceof ArrayBuffer) {
            const bytes = new Uint8Array(reader.result);
            let binary = '';
            for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
            resolve(btoa(binary));
          } else {
            resolve(String(reader.result || ''));
          }
        };
        if (isXlsx) reader.readAsArrayBuffer(file);
        else reader.readAsText(file);
      });

      const ingested = await researchDrugLabService.ingestDataset({
        fileName: file.name,
        content,
        projectId: activeProject?.id,
        isBase64: isXlsx,
      });
      onDatasetIngested(ingested);
      setSelectedDatasetId(ingested.datasetId);
      setActiveDatasetDetail(ingested);
      const numericCols = ingested.columns.filter((c) => c.inferredType === 'numeric').map((c) => c.name);
      if (numericCols[0]) setColA(numericCols[0]);
      if (numericCols[1]) setColB(numericCols[1]);
      setNotice(`Ingested ${ingested.fileName}: ${ingested.rowCount} rows × ${ingested.columnCount} columns.`);
    } catch (err: any) {
      setError(err?.message || 'Dataset upload failed.');
    } finally {
      setStatLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCleanDataset = async (
    action: 'drop_missing' | 'trim_whitespace' | 'remove_duplicates' | 'fill_numeric_median'
  ) => {
    if (!currentDataset) return;
    setStatLoading(true);
    setError(null);
    try {
      const cleaned = await researchDrugLabService.cleanDataset(currentDataset.datasetId, action);
      onDatasetIngested(cleaned);
      setActiveDatasetDetail(cleaned);
      setNotice(`Applied cleaning "${action}" (${cleaned.rowCount} rows remaining).`);
    } catch (err: any) {
      setError(err?.message || 'Dataset cleaning failed.');
    } finally {
      setStatLoading(false);
    }
  };

  const handleRunStatTest = async () => {
    if (!currentDataset || !colA) return;
    setStatLoading(true);
    setError(null);
    setAiStatInterpret('');
    try {
      const res = await researchDrugLabService.runStatisticalAnalysis(currentDataset.datasetId, {
        testType,
        columnA: colA,
        columnB: colB || undefined,
        groupColumn: groupCol || undefined,
      });
      setStatResult(res);
    } catch (err: any) {
      setError(err?.message || 'Statistical test could not run on selected columns.');
    } finally {
      setStatLoading(false);
    }
  };

  const handleInterpretStat = async () => {
    if (!statResult) return;
    setStatLoading(true);
    try {
      const res = await researchDrugLabService.interpretStatisticalResult({
        result: statResult,
        context: currentDataset?.fileName,
      });
      setAiStatInterpret(res.interpretation);
    } catch (err: any) {
      setError(err?.message || 'AI statistical interpretation unavailable.');
    } finally {
      setStatLoading(false);
    }
  };

  // Handlers: Notebook
  const handleLoadNotebookForEdit = (entry: DigitalNotebookEntryV2) => {
    setSelectedNotebookId(entry.id);
    setNbExpCode(entry.experimentCode);
    setNbTitle(entry.title);
    setNbAim(entry.aim);
    setNbHypothesis(entry.hypothesis || '');
    setNbProtocol(entry.protocolSteps.join('\n'));
    setNbObservations(entry.observations);
    setNbConclusions(entry.conclusions);
    setNbStatus(entry.status);
  };

  const handleSaveNotebook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nbTitle.trim()) return;
    setError(null);
    setNotice(null);
    try {
      const saved = await researchDrugLabService.saveNotebookEntry({
        id: selectedNotebook?.id,
        projectId: activeProject?.id,
        experimentCode: nbExpCode,
        title: nbTitle.trim(),
        status: nbStatus,
        aim: nbAim.trim(),
        hypothesis: nbHypothesis.trim() || undefined,
        protocolSteps: nbProtocol.split('\n').map((s) => s.trim()).filter(Boolean),
        materials: selectedNotebook?.materials || [],
        observations: nbObservations.trim(),
        measurements: selectedNotebook?.measurements || [],
        conclusions: nbConclusions.trim(),
        tags: [activeProject?.researchType || 'Lab Record'],
        attachments: selectedNotebook?.attachments || [],
        changeNote: nbChangeNote,
      });
      onNotebookSaved(saved);
      setSelectedNotebookId(saved.id);
      setNotice(`Saved ELN entry ${saved.experimentCode} (v${saved.versionNumber} · ${saved.status}).`);
    } catch (err: any) {
      setError(err?.message || 'Could not save lab notebook entry.');
    }
  };

  // Export sections builder
  const buildExportSections = () => [
    {
      heading: 'Project Objective & Research Methodology',
      body: activeProject
        ? `Type: ${activeProject.researchType}\nObjective: ${activeProject.objective}\nMethodology: ${activeProject.methodologySummary || 'See linked protocols.'}`
        : 'Compiled Research & Drug Lab Workspace Export',
    },
    {
      heading: 'Digital Lab Notebook Records',
      body:
        notebookEntries.length > 0
          ? notebookEntries
              .map(
                (n) =>
                  `[${n.experimentCode} v${n.versionNumber} - ${n.status}] ${n.title}\nAim: ${n.aim}\nObservations: ${n.observations}\nConclusions: ${n.conclusions}`
              )
              .join('\n\n')
          : 'No lab notebook entries recorded yet.',
    },
    {
      heading: 'Statistical & Experimental Data Summaries',
      body: statResult
        ? `${statResult.title}\n${statResult.statisticLabel} = ${statResult.statisticValue} (p = ${statResult.pValue ?? 'N/A'})\n${statResult.interpretation}\nAssumptions: ${statResult.assumptionsNote}`
        : datasets.length > 0
        ? datasets.map((d) => `${d.fileName}: ${d.rowCount} rows × ${d.columnCount} columns`).join('\n')
        : 'No analytical datasets summarized yet.',
    },
  ];

  return (
    <div className="space-y-5">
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

      {/* ==================================================== */}
      {/* BIOINFORMATICS & PROTEIN LAB */}
      {/* ==================================================== */}
      {mode === 'bioinformatics' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Dna className="w-4 h-4 text-indigo-600" />
                  Live Bioinformatics, UniProtKB, RCSB PDB & AlphaFold DB Lab
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Search any UniProt accession, gene symbol, protein name, or RCSB PDB ID to inspect FASTA sequences, active-site residues, and 3D structures.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSequenceSuite((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {showSequenceSuite ? 'Back to Live Protein Lookup' : 'Open Pairwise Alignment & FASTA Suite'}
              </button>
            </div>

            {!showSequenceSuite && (
              <>
                <form onSubmit={handleLookupProtein} className="flex flex-wrap gap-2">
                  <input
                    value={proteinQuery}
                    onChange={(e) => setProteinQuery(e.target.value)}
                    placeholder="Enter UniProt ID (P00533), gene (EGFR, SLC5A2, BRAF), or PDB ID (7VSI)..."
                    className="flex-1 min-w-[240px] px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={proteinLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {proteinLoading ? 'Querying...' : 'Fetch Live Protein'}
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    { label: 'EGFR (P00533)', q: 'P00533' },
                    { label: 'Human SGLT2 (P31639)', q: 'P31639' },
                    { label: 'COX-2 (P35354)', q: 'P35354' },
                    { label: 'PDB: 7VSI', q: '7VSI' },
                  ].map((preset) => (
                    <button
                      key={preset.q}
                      type="button"
                      onClick={() => setProteinQuery(preset.q)}
                      className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {liveProtein && (
                  <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                            {liveProtein.uniprotAccession || liveProtein.id}
                          </span>
                          {liveProtein.geneName && (
                            <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                              Gene: {liveProtein.geneName}
                            </span>
                          )}
                          <span className="text-slate-500">{liveProtein.organism}</span>
                        </div>
                        <h4 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                          {liveProtein.proteinName}
                        </h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleExplainProtein}
                          disabled={proteinLoading}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> AI Target Explainer
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAI('Bioinformatics Assistant', { protein: liveProtein })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          Ask Bioinformatics AI
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7">
                        <ProteinPdb3DViewer
                          pdbId={liveProtein.pdbIds[0]}
                          alphaFoldId={liveProtein.alphaFoldId}
                          proteinName={liveProtein.proteinName}
                        />
                      </div>

                      <div className="lg:col-span-5 space-y-3 text-xs">
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                          <div className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                            Biological Function ({liveProtein.provenance.sourceName})
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed max-h-40 overflow-y-auto">
                            {liveProtein.functionSummary}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5 tabular-nums">
                          <div className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                            Structure & Binding Metadata
                          </div>
                          <div>Length: <strong>{liveProtein.sequenceLength ?? '—'}</strong> aa</div>
                          <div>PDB IDs: <strong className="font-mono">{liveProtein.pdbIds.slice(0, 6).join(', ') || 'AlphaFold Only'}</strong></div>
                          <div>AlphaFold ID: <strong className="font-mono">{liveProtein.alphaFoldId || '—'}</strong></div>
                          {liveProtein.activeSiteResidues.length > 0 && (
                            <div className="pt-1">
                              Active Sites: {liveProtein.activeSiteResidues.slice(0, 4).map((r) => `${r.position} (${r.description})`).join(' · ')}
                            </div>
                          )}
                        </div>

                        {liveProtein.fastaSequence && (
                          <div className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[10px] max-h-28 overflow-y-auto break-all">
                            &gt;{liveProtein.uniprotAccession || liveProtein.id} {liveProtein.proteinName}{'\n'}
                            {liveProtein.fastaSequence.slice(0, 360)}
                            {liveProtein.fastaSequence.length > 360 ? '...' : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    {proteinExplanation && (
                      <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {proteinExplanation}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {showSequenceSuite && (
            <BioinformaticsDashboard targets={researchService.getTargets()} />
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* RESEARCH DATA ANALYSIS LAB */}
      {/* ==================================================== */}
      {mode === 'data-analysis' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Statistical & Pharmaceutical Data Analysis Lab
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Upload real `.csv`, `.tsv`, `.json`, or `.xlsx` datasets, clean rows, run parametric/non-parametric & compendial tests (t-test, ANOVA, f1/f2 dissolution, stability t90, 4PL EC50), and export Excel reports.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.json,.xlsx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload CSV / TSV / JSON / XLSX
                </button>
              </div>
            </div>

            {datasets.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <select
                  value={currentDataset?.datasetId || ''}
                  onChange={(e) => {
                    const ds = datasets.find((d) => d.datasetId === e.target.value) || null;
                    setSelectedDatasetId(e.target.value);
                    setActiveDatasetDetail(ds);
                    setStatResult(null);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                >
                  {datasets.map((d) => (
                    <option key={d.datasetId} value={d.datasetId}>
                      {d.fileName} ({d.rowCount} rows × {d.columnCount} cols)
                    </option>
                  ))}
                </select>

                {currentDataset && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCleanDataset('drop_missing')}
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Drop Missing
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCleanDataset('fill_numeric_median')}
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Impute Median
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCleanDataset('remove_duplicates')}
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Deduplicate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        researchDrugLabService.downloadDatasetXlsx(currentDataset.datasetId, currentDataset.fileName)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-600 text-white font-semibold hover:bg-blue-500 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Export XLSX
                    </button>
                  </div>
                )}
              </div>
            )}

            {currentDataset && (
              <div className="space-y-4">
                {/* Column Profiling Summary */}
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-2">Column</th>
                        <th className="p-2">Type</th>
                        <th className="p-2">Missing</th>
                        <th className="p-2">Mean</th>
                        <th className="p-2">SD</th>
                        <th className="p-2">Median</th>
                        <th className="p-2">IQR</th>
                        <th className="p-2">Min / Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {currentDataset.columns.map((c) => (
                        <tr key={c.name}>
                          <td className="p-2 font-semibold">{c.name}</td>
                          <td className="p-2 font-mono text-[11px]">{c.inferredType}</td>
                          <td className="p-2 font-mono">{c.missingCount}</td>
                          <td className="p-2 font-mono">{c.mean ?? '—'}</td>
                          <td className="p-2 font-mono">{c.sd ?? '—'}</td>
                          <td className="p-2 font-mono">{c.median ?? '—'}</td>
                          <td className="p-2 font-mono">{c.iqr ?? '—'}</td>
                          <td className="p-2 font-mono">
                            {c.min !== undefined ? `${c.min} / ${c.max}` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Test Configurator */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs items-end">
                  <div>
                    <label className="block font-semibold mb-1">Statistical / Pharma Test</label>
                    <select
                      value={testType}
                      onChange={(e) => setTestType(e.target.value as any)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="t-test">Independent / One-Sample t-test</option>
                      <option value="paired-t-test">Paired t-test</option>
                      <option value="anova">One-Way ANOVA</option>
                      <option value="non-parametric-mann-whitney">Mann-Whitney U</option>
                      <option value="chi-square">Chi-Square Independence</option>
                      <option value="correlation">Pearson Correlation (r)</option>
                      <option value="regression">Linear Regression (R²)</option>
                      <option value="dissolution-f1-f2">USP Dissolution f1 / f2</option>
                      <option value="stability-shelf-life">Stability Shelf-Life (t90%)</option>
                      <option value="dose-response-4pl">4PL Dose-Response (EC50)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Column A (X / Ref / Value)</label>
                    <select
                      value={colA}
                      onChange={(e) => setColA(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">Select column...</option>
                      {currentDataset.columns.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Column B (Y / Test / Optional)</label>
                    <select
                      value={colB}
                      onChange={(e) => setColB(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">None / Optional</option>
                      {currentDataset.columns.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Group Column (for ANOVA / t-test)</label>
                    <select
                      value={groupCol}
                      onChange={(e) => setGroupCol(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">None</option>
                      {currentDataset.columns.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={statLoading || !colA}
                    onClick={handleRunStatTest}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                  >
                    {statLoading ? 'Computing...' : 'Run Analysis'}
                  </button>
                </div>

                {statResult && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{statResult.title}</h4>
                        <p className="text-xs text-slate-500">{statResult.interpretation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleInterpretStat}
                        disabled={statLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> AI Statistical Interpreter
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 block">{statResult.statisticLabel}</span>
                        <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                          {statResult.statisticValue}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 block">p-value</span>
                        <span className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
                          {statResult.pValue !== undefined ? statResult.pValue : 'N/A'}
                        </span>
                      </div>
                      {Object.entries(statResult.secondaryMetrics).slice(0, 2).map(([k, v]) => (
                        <div key={k} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                          <span className="text-slate-500 block">{k}</span>
                          <span className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                            {String(v)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {statResult.chartSeries && statResult.chartSeries.length > 0 && (
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          {statResult.chartSeries[0]?.x !== undefined ? (
                            <LineChart data={statResult.chartSeries}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                              <XAxis dataKey="x" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Line type="monotone" dataKey="y" stroke="#2563eb" strokeWidth={2} dot />
                            </LineChart>
                          ) : (
                            <BarChart data={statResult.chartSeries}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                              <XAxis dataKey={Object.keys(statResult.chartSeries[0])[0]} tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Bar
                                dataKey={
                                  Object.keys(statResult.chartSeries[0]).find((k) => k === 'mean' || k === 'ref' || k === 'value') ||
                                  Object.keys(statResult.chartSeries[0])[1]
                                }
                                fill="#2563eb"
                                radius={[4, 4, 0, 0]}
                              />
                            </BarChart>
                          )}
                        </ResponsiveContainer>
                      </div>
                    )}

                    <p className="text-[11px] text-slate-500">{statResult.assumptionsNote}</p>

                    {aiStatInterpret && (
                      <div className="p-3.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs whitespace-pre-wrap">
                        {aiStatInterpret}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* VERSIONED DIGITAL LAB NOTEBOOK (ELN) */}
      {/* ==================================================== */}
      {mode === 'notebook' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2.5">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-blue-600" />
                  Versioned ELN Records ({notebookEntries.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNotebookId('');
                    setNbExpCode(`ELN-${new Date().getFullYear()}-${String(notebookEntries.length + 1).padStart(3, '0')}`);
                    setNbTitle('');
                    setNbAim('');
                    setNbHypothesis('');
                    setNbProtocol('');
                    setNbObservations('');
                    setNbConclusions('');
                    setNbStatus('Draft');
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  + New Record
                </button>
              </div>

              {notebookEntries.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No ELN entries yet.</p>
              ) : (
                notebookEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleLoadNotebookForEdit(entry)}
                    className={`w-full text-left p-3 rounded-lg border transition cursor-pointer text-xs ${
                      selectedNotebook?.id === entry.id
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                        {entry.experimentCode} · v{entry.versionNumber}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {entry.status}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">{entry.title}</div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <form
              onSubmit={handleSaveNotebook}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  {selectedNotebook?.status === 'Signed & Locked' && <Lock className="w-4 h-4 text-emerald-600" />}
                  {selectedNotebook ? `Editing ${selectedNotebook.experimentCode}` : 'Create Versioned ELN Entry'}
                </h4>
                <select
                  value={nbStatus}
                  disabled={selectedNotebook?.status === 'Signed & Locked'}
                  onChange={(e) => setNbStatus(e.target.value as any)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                >
                  <option value="Draft">Draft</option>
                  <option value="In Review">In Review</option>
                  <option value="Signed & Locked">Signed & Locked (Immutable)</option>
                </select>
              </div>

              {selectedNotebook?.status === 'Signed & Locked' && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">
                  This record is Signed & Locked for audit compliance. Create a new follow-up record to record additional runs.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={nbExpCode}
                  onChange={(e) => setNbExpCode(e.target.value)}
                  disabled={selectedNotebook?.status === 'Signed & Locked'}
                  placeholder="Experiment Code"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
                <input
                  required
                  value={nbTitle}
                  onChange={(e) => setNbTitle(e.target.value)}
                  disabled={selectedNotebook?.status === 'Signed & Locked'}
                  placeholder="Experiment Title *"
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <textarea
                rows={2}
                value={nbAim}
                onChange={(e) => setNbAim(e.target.value)}
                disabled={selectedNotebook?.status === 'Signed & Locked'}
                placeholder="Experimental Aim & Objective..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <textarea
                rows={3}
                value={nbProtocol}
                onChange={(e) => setNbProtocol(e.target.value)}
                disabled={selectedNotebook?.status === 'Signed & Locked'}
                placeholder="Step-by-step protocol (one step per line)..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <textarea
                rows={3}
                value={nbObservations}
                onChange={(e) => setNbObservations(e.target.value)}
                disabled={selectedNotebook?.status === 'Signed & Locked'}
                placeholder="Benchtop observations & raw measurements..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <textarea
                rows={2}
                value={nbConclusions}
                onChange={(e) => setNbConclusions(e.target.value)}
                disabled={selectedNotebook?.status === 'Signed & Locked'}
                placeholder="Scientific conclusions & deviation notes..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <input
                  value={nbChangeNote}
                  onChange={(e) => setNbChangeNote(e.target.value)}
                  disabled={selectedNotebook?.status === 'Signed & Locked'}
                  placeholder="Revision audit note..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={selectedNotebook?.status === 'Signed & Locked'}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Save Revision
                </button>
              </div>
            </form>

            {selectedNotebook && selectedNotebook.versions.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                <h5 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  Immutable Version Audit Trail
                </h5>
                <div className="space-y-1.5">
                  {selectedNotebook.versions.map((v) => (
                    <div key={v.versionNumber} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold">v{v.versionNumber}</span> · {v.changeNote}
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {new Date(v.editedAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* UNIFIED EXPORT CENTER & WRITING STUDIO HANDOFF */}
      {/* ==================================================== */}
      {mode === 'export' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Unified Export Center & Writing Studio Bridge
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Generate real downloadable PDF, Word (DOCX), CSV, and JSON dossiers from your live projects, lab notebook entries, and analyzed datasets — or transfer a structured IMRAD draft directly into Writing Studio.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <button
              type="button"
              onClick={() =>
                researchDrugLabService.exportResearchPdf({
                  title: activeProject?.title || 'RxScholar Research Dossier',
                  subtitle: activeProject?.researchType || 'Pharmaceutical Research Export',
                  sections: buildExportSections(),
                })
              }
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-left space-y-1 cursor-pointer"
            >
              <Download className="w-4 h-4 text-rose-600" />
              <div className="font-bold">Export PDF Report</div>
              <div className="text-[11px] text-slate-500">Formatted A4 dossier</div>
            </button>

            <button
              type="button"
              onClick={() =>
                researchDrugLabService.exportResearchDocx({
                  title: activeProject?.title || 'RxScholar Research Dossier',
                  subtitle: activeProject?.researchType || 'Pharmaceutical Research Export',
                  sections: buildExportSections(),
                })
              }
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-left space-y-1 cursor-pointer"
            >
              <Download className="w-4 h-4 text-blue-600" />
              <div className="font-bold">Export DOCX</div>
              <div className="text-[11px] text-slate-500">Editable Word manuscript</div>
            </button>

            <button
              type="button"
              onClick={() =>
                researchDrugLabService.exportCsv(
                  ['Code', 'Title', 'Status', 'Version', 'Updated'],
                  notebookEntries.map((n) => ({
                    Code: n.experimentCode,
                    Title: n.title,
                    Status: n.status,
                    Version: n.versionNumber,
                    Updated: n.updatedAt,
                  })),
                  activeProject?.title || 'rxscholar-eln-summary'
                )
              }
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-left space-y-1 cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <div className="font-bold">Export Notebook CSV</div>
              <div className="text-[11px] text-slate-500">Tabular ELN log</div>
            </button>

            <button
              type="button"
              onClick={() =>
                researchDrugLabService.exportJson(
                  { project: activeProject, notebookEntries, datasets, statResult },
                  activeProject?.title || 'rxscholar-workspace-bundle'
                )
              }
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-left space-y-1 cursor-pointer"
            >
              <Download className="w-4 h-4 text-amber-600" />
              <div className="font-bold">Export JSON Bundle</div>
              <div className="text-[11px] text-slate-500">Structured provenance archive</div>
            </button>

            <button
              type="button"
              onClick={() => {
                researchDrugLabService.handoffDraftToWritingStudio({
                  title: `${activeProject?.title || 'Pharmaceutical Research'} — Draft Manuscript`,
                  objective: activeProject?.objective || '',
                  sections: buildExportSections(),
                });
                setNotice('Draft transferred to Writing Studio.');
                onNavigateTab?.('writing-studio');
              }}
              className="p-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-left space-y-1 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <div className="font-bold">Send to Writing Studio</div>
              <div className="text-[11px] text-blue-100">Open draft in manuscript editor</div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

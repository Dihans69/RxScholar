import React, { useState } from 'react';
import {
  Box,
  Crosshair,
  Download,
  Dna,
  Loader2,
  Play,
  Save,
  Search,
  Upload,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryJobRecord,
  DiscoveryProject,
  DiscoveryProteinRecord,
  DiscoveryToolStatus,
  ProteinSequenceAnalysis,
} from '../../types/discoveryAi';
import { ProteinPdb3DViewer } from '../research-drug-lab/ProteinPdb3DViewer';
import { ComputeProviderBanner, EvidenceBadge, JobStatusPill } from './EvidenceBadge';

interface ProteinAndPocketViewProps {
  mode: 'protein' | 'pockets';
  activeProject?: DiscoveryProject;
  selectedProtein: DiscoveryProteinRecord | null;
  savedProteins: DiscoveryProteinRecord[];
  jobs: DiscoveryJobRecord[];
  toolsStatus: DiscoveryToolStatus[];
  isAuthenticated: boolean;
  onSelectProtein: (p: DiscoveryProteinRecord) => void;
  onProteinSaved: (p: DiscoveryProteinRecord) => void;
  onJobCreated: (j: DiscoveryJobRecord) => void;
  onOpen3DLab: (pdbId?: string, alphaFoldId?: string) => void;
  onSendToDocking: (p: DiscoveryProteinRecord) => void;
}

export const ProteinAndPocketView: React.FC<ProteinAndPocketViewProps> = ({
  mode,
  activeProject,
  selectedProtein,
  savedProteins,
  jobs,
  toolsStatus,
  isAuthenticated,
  onSelectProtein,
  onProteinSaved,
  onJobCreated,
  onOpen3DLab,
  onSendToDocking,
}) => {
  const [query, setQuery] = useState(selectedProtein?.uniprotAccession || 'EGFR');
  const [fastaInput, setFastaInput] = useState('');
  const [customAnalysis, setCustomAnalysis] = useState<ProteinSequenceAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [duplicateNote, setDuplicateNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pocketTool, setPocketTool] = useState<'fpocket' | 'P2Rank'>('fpocket');
  const [predEngine, setPredEngine] = useState<'AlphaFold' | 'OpenFold' | 'Chai-1' | 'ESMFold'>('OpenFold');

  const pocketProvider = toolsStatus.find((t) => t.providerId === 'pocket_detection_engine');
  const structProvider = toolsStatus.find((t) => t.providerId === 'structure_prediction_engine');
  const blastProvider = toolsStatus.find((t) => t.providerId === 'blast_engine');

  const relevantJobs = jobs.filter((j) =>
    mode === 'pockets' ? j.jobType === 'pocket_detection' : j.jobType === 'structure_prediction' || j.jobType === 'blast'
  );

  const handleLookup = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setWarnings([]);
    setDuplicateNote(null);
    try {
      const res = await DiscoveryAiClient.lookupProtein(query.trim(), {
        projectId: activeProject?.id,
        save: isAuthenticated,
      });
      onSelectProtein(res.protein);
      if (isAuthenticated) onProteinSaved(res.protein);
      setWarnings(res.warnings || []);
      setDuplicateNote(res.duplicateNote || null);
    } catch (e: any) {
      setError(e?.message || 'Protein lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeSequence = async () => {
    if (!fastaInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.analyzeSequence(fastaInput);
      setCustomAnalysis(res.analysis);
    } catch (e: any) {
      setError(e?.message || 'Sequence analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFastaUpload = async (file?: File | null) => {
    if (!file) return;
    const text = await file.text();
    setFastaInput(text);
  };

  const handleSubmitPocketJob = async () => {
    if (!isAuthenticated) return setError('Sign in to submit a binding pocket detection job.');
    if (!selectedProtein) return setError('Retrieve or select a protein structure first.');
    setError(null);
    try {
      const res = await DiscoveryAiClient.submitJob({
        providerId: 'pocket_detection_engine',
        jobType: 'pocket_detection',
        title: `${pocketTool} pockets — ${selectedProtein.selectedPdbId || selectedProtein.uniprotAccession}`,
        projectId: activeProject?.id,
        inputSummary: {
          proteinId: selectedProtein.id,
          uniprotAccession: selectedProtein.uniprotAccession,
          pdbId: selectedProtein.selectedPdbId || '',
          structureKind: selectedProtein.structureKind,
        },
        parameters: { method: pocketTool },
      });
      onJobCreated(res.job);
    } catch (e: any) {
      setError(e?.message || 'Could not submit pocket detection job.');
    }
  };

  const handleSubmitStructurePrediction = async () => {
    if (!isAuthenticated) return setError('Sign in to submit a structure prediction job.');
    const seq = fastaInput.trim() || selectedProtein?.fastaSequence;
    if (!seq) return setError('Paste a FASTA sequence or load a protein first.');
    setError(null);
    try {
      const res = await DiscoveryAiClient.submitJob({
        providerId: 'structure_prediction_engine',
        jobType: 'structure_prediction',
        title: `${predEngine} structure prediction — ${selectedProtein?.geneName || 'Custom sequence'}`,
        projectId: activeProject?.id,
        inputSummary: { sequencePreview: seq.slice(0, 120), length: seq.length },
        parameters: { model: predEngine },
      });
      onJobCreated(res.job);
    } catch (e: any) {
      setError(e?.message || 'Could not submit structure prediction job.');
    }
  };

  const activeAnalysis = customAnalysis || selectedProtein?.analysis;

  return (
    <div className="space-y-5">
      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {mode === 'pockets' ? <Crosshair className="h-5 w-5 text-teal-600" /> : <Dna className="h-5 w-5 text-teal-600" />}
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {mode === 'pockets' ? 'Binding Pocket Detection' : 'Protein Intelligence & Structure Retrieval'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'pockets'
                  ? 'Select a protein structure and dispatch fpocket or P2Rank detection jobs.'
                  : 'Live UniProt, RCSB PDB, AlphaFold DB, and InterPro integration with deterministic sequence analysis.'}
              </p>
            </div>
          </div>
          {savedProteins.length > 0 && (
            <select
              value={selectedProtein?.id || ''}
              onChange={(e) => {
                const found = savedProteins.find((p) => p.id === e.target.value);
                if (found) onSelectProtein(found);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="">Saved proteins ({savedProteins.length})</option>
              {savedProteins.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.geneName || p.uniprotAccession} ({p.selectedPdbId || 'seq'})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLookup()}
              placeholder="Protein name, gene symbol, UniProt accession (P00533), or PDB ID (1M17)"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            onClick={handleLookup}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Fetch Protein
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {duplicateNote && (
          <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 p-2.5 text-xs text-sky-800 dark:text-sky-200">
            Registry note: {duplicateNote}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">
            {warnings.join(' · ')}
          </div>
        )}
      </div>

      {mode === 'pockets' && (
        <div className="space-y-4">
          <ComputeProviderBanner tool={pocketProvider} />
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedProtein ? `${selectedProtein.proteinName} (${selectedProtein.selectedPdbId || selectedProtein.uniprotAccession})` : 'No protein selected yet'}
              </p>
              <p className="text-xs text-slate-500">
                Pockets are computed only by verified external fpocket or P2Rank workers — no synthetic coordinates are displayed.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pocketTool}
                onChange={(e) => setPocketTool(e.target.value as 'fpocket' | 'P2Rank')}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="fpocket">fpocket</option>
                <option value="P2Rank">P2Rank</option>
              </select>
              <button
                onClick={handleSubmitPocketJob}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Run Pocket Detection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loaded Protein Profile */}
      {selectedProtein && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {selectedProtein.proteinName}
                  </h3>
                  <EvidenceBadge
                    category={selectedProtein.structureKind === 'experimental' ? 'experimental_finding' : 'computational_prediction'}
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  UniProt <strong className="text-slate-700 dark:text-slate-200">{selectedProtein.uniprotAccession}</strong>
                  {selectedProtein.geneName ? ` · Gene: ${selectedProtein.geneName}` : ''}
                  {` · ${selectedProtein.organism}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onOpen3DLab(selectedProtein.selectedPdbId, selectedProtein.alphaFoldId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800"
                >
                  <Box className="h-3.5 w-3.5" />
                  3D Lab
                </button>
                <button
                  onClick={() => onSendToDocking(selectedProtein)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700"
                >
                  Docking →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">Length</p>
                <p className="font-bold text-slate-900 dark:text-white">{selectedProtein.sequenceLength} aa</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">Mol. Weight</p>
                <p className="font-bold text-slate-900 dark:text-white">{selectedProtein.analysis.molecularWeightKDa} kDa</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">Isoelectric Point</p>
                <p className="font-bold text-slate-900 dark:text-white">pI {selectedProtein.analysis.isoelectricPoint}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">GRAVY / pH 7.4</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  {selectedProtein.analysis.gravyHydropathy} / {selectedProtein.analysis.netChargeAtPh74 > 0 ? '+' : ''}
                  {selectedProtein.analysis.netChargeAtPh74}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-bold text-slate-900 dark:text-white">Function: </span>
              {selectedProtein.functionSummary}
            </div>

            {selectedProtein.pdbIds.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Experimental PDB Structures ({selectedProtein.pdbIds.length})
                  {selectedProtein.resolutionAngstrom ? ` · ${selectedProtein.selectedPdbId} (${selectedProtein.resolutionAngstrom} Å, ${selectedProtein.experimentalMethod || 'Expt'})` : ''}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedProtein.pdbIds.slice(0, 12).map((pid) => (
                    <button
                      key={pid}
                      onClick={() => onSelectProtein({ ...selectedProtein, selectedPdbId: pid, structureKind: 'experimental' })}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-mono border ${
                        selectedProtein.selectedPdbId === pid
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {pid}
                    </button>
                  ))}
                  {selectedProtein.pdbDownloadUrl && (
                    <a
                      href={selectedProtein.pdbDownloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border border-sky-300 text-sky-700 dark:text-sky-300"
                    >
                      <Download className="h-3 w-3" /> PDB
                    </a>
                  )}
                  {selectedProtein.alphaFoldCifUrl && (
                    <a
                      href={selectedProtein.alphaFoldCifUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border border-amber-300 text-amber-800 dark:text-amber-300"
                    >
                      <Download className="h-3 w-3" /> AlphaFold mmCIF (Predicted)
                    </a>
                  )}
                </div>
              </div>
            )}

            {selectedProtein.domains.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Conserved Domains (InterPro)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedProtein.domains.slice(0, 10).map((d, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-md text-[11px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                      {d.accession} · {d.name}{d.start && d.end ? ` (${d.start}-${d.end})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {selectedProtein.activeSiteResidues.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Curated Active / Binding Sites (UniProt)
                </p>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {selectedProtein.activeSiteResidues.slice(0, 8).map((r, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                      Pos {r.position}: {r.description}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {selectedProtein.variants.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Known Variants & Mutations (UniProt)
                </p>
                <div className="max-h-32 overflow-y-auto space-y-1 text-[11px]">
                  {selectedProtein.variants.slice(0, 8).map((v, idx) => (
                    <div key={idx} className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300">
                      <strong>Pos {v.position}:</strong> {v.description}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                3D Structure Preview
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {selectedProtein.selectedPdbId ? 'Experimental (RCSB)' : selectedProtein.alphaFoldId ? 'Predicted (AlphaFold DB)' : 'No 3D coords'}
              </span>
            </div>
            <ProteinPdb3DViewer
              pdbId={selectedProtein.selectedPdbId}
              alphaFoldId={selectedProtein.alphaFoldId}
              proteinName={selectedProtein.proteinName}
            />
          </div>
        </div>
      )}

      {/* Custom FASTA Sequence Analysis + Structure Prediction */}
      {mode === 'protein' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                FASTA Sequence Analysis (Live Deterministic Math)
              </h3>
              <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" /> Upload FASTA
                <input type="file" accept=".fasta,.fa,.faa,.txt" className="hidden" onChange={(e) => handleFastaUpload(e.target.files?.[0])} />
              </label>
            </div>
            <textarea
              value={fastaInput}
              onChange={(e) => setFastaInput(e.target.value)}
              rows={5}
              placeholder=">sp|P00533|EGFR_HUMAN&#10;MRPSGTAGAALLALLAALCPASRALEEKKVCQGTSNKLTQLGTFEDHFL..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleAnalyzeSequence}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="h-3.5 w-3.5" /> Analyze Sequence
              </button>
              <select
                value={predEngine}
                onChange={(e) => setPredEngine(e.target.value as any)}
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              >
                <option value="OpenFold">OpenFold</option>
                <option value="AlphaFold">AlphaFold</option>
                <option value="Chai-1">Chai-1</option>
                <option value="ESMFold">ESMFold</option>
              </select>
              <button
                onClick={handleSubmitStructurePrediction}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Play className="h-3.5 w-3.5" /> Submit Prediction Job
              </button>
            </div>
            <ComputeProviderBanner tool={structProvider} />
            {blastProvider && !blastProvider.configured && (
              <p className="text-[11px] text-slate-500">
                Note: Remote NCBI BLAST+ alignment requires configuring <span className="font-mono">blast_engine</span> in Admin Panel.
              </p>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Amino Acid Composition (%)
            </h3>
            {activeAnalysis ? (
              <>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activeAnalysis.composition}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="percentage" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-slate-500">{activeAnalysis.methodNote}</p>
              </>
            ) : (
              <p className="text-xs text-slate-500 py-10 text-center">
                Fetch a protein or paste a FASTA sequence to compute amino acid composition, MW, pI, GRAVY, and aliphatic index.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Jobs Log */}
      {relevantJobs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Submitted Jobs ({relevantJobs.length})
          </h3>
          <div className="space-y-2">
            {relevantJobs.slice(0, 8).map((j) => (
              <div key={j.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{j.title}</p>
                  {j.errorMessage && <p className="text-amber-700 dark:text-amber-300 mt-0.5">{j.errorMessage}</p>}
                </div>
                <JobStatusPill status={j.status} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

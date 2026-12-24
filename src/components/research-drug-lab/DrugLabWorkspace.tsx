import React, { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Atom,
  Beaker,
  CheckCircle2,
  Cpu,
  Dna,
  GitBranch,
  Layers,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { researchDrugLabService, type WorkspaceBootstrapResponse } from '../../services/researchDrugLabService';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';
import { Molecular3DViewer } from '../compounds/Molecular3DViewer';
import { ProteinPdb3DViewer } from './ProteinPdb3DViewer';
import type {
  DrugCompoundProfile,
  DrugDiscoveryPipelineProject,
  PKPDParametersInput,
  PKPDSimulationResult,
  ProteinTargetRecord,
  SharedLabAIMode,
} from '../../types/researchDrugLab';

export type DrugLabTabKey =
  | 'explorer'
  | 'structure'
  | 'pipeline-17'
  | 'targets'
  | 'docking-admet'
  | 'sar-similarity'
  | 'pkpd'
  | 'safety-ddi';

interface DrugLabWorkspaceProps {
  activeSubTab: DrugLabTabKey;
  onChangeSubTab: (tab: DrugLabTabKey) => void;
  data: WorkspaceBootstrapResponse;
  onRefreshWorkspace: () => Promise<void>;
  onSendToFormulation: (seed: { name: string; pubchemCid?: number; logP?: string }) => void;
  onOpenAI: (mode: SharedLabAIMode, context: Record<string, unknown>) => void;
  onOpenJobs: () => void;
}

export const DrugLabWorkspace: React.FC<DrugLabWorkspaceProps> = ({
  activeSubTab,
  onChangeSubTab,
  data,
  onRefreshWorkspace,
  onSendToFormulation,
  onOpenAI,
  onOpenJobs,
}) => {
  const { workspace, externalEngines } = data;
  const [drugMode, setDrugMode] = useState<'info' | 'discovery'>('info');

  // Explorer & Compound State
  const [drugQuery, setDrugQuery] = useState('Atorvastatin');
  const [compound, setCompound] = useState<DrugCompoundProfile | null>(
    workspace.savedCompounds[0] || null
  );
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Pipeline 17-stage State
  const [activePipelineId, setActivePipelineId] = useState<string>(
    workspace.discoveryProjects[0]?.id || ''
  );
  const [pipeTitle, setPipeTitle] = useState('');
  const [pipeArea, setPipeArea] = useState('Cardiometabolic');
  const [pipeTarget, setPipeTarget] = useState('HMG-CoA Reductase');
  const [editingStageNotes, setEditingStageNotes] = useState<Record<number, string>>({});

  // Target & Docking/ADMET State
  const [targetQuery, setTargetQuery] = useState('P04035');
  const [targetRecord, setTargetRecord] = useState<ProteinTargetRecord | null>(null);
  const [dockPdbId, setDockPdbId] = useState('1HW9');
  const [dockSmiles, setDockSmiles] = useState('CC(C)C1=C(C(=C(N1CC[C@H](C[C@H](CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4');
  const [dockLigandName, setDockLigandName] = useState('Atorvastatin');

  // Similarity & SAR State
  const [smilesA, setSmilesA] = useState('CC(=O)OC1=CC=CC=C1C(=O)O');
  const [smilesB, setSmilesB] = useState('CC(=O)NC1=CC=C(C=C1)O');
  const [simResult, setSimResult] = useState<{
    tanimotoScore: number;
    diceScore: number;
    sharedFeaturesCount: number;
    totalFeaturesUnion: number;
    scaffoldMatchNote: string;
  } | null>(null);

  // PK/PD Simulator State
  const [pkParams, setPkParams] = useState<PKPDParametersInput>({
    route: 'oral_first_order',
    doseMg: 100,
    bioavailabilityF: 0.75,
    vdL: 42,
    clearanceLPerHr: 5.5,
    kaPerHr: 1.4,
    tauHr: 12,
    dosesCount: 6,
    emaxPct: 95,
    ec50MgPerL: 1.1,
    hillCoefficient: 1.3,
    durationHr: 72,
  });
  const [pkResult, setPkResult] = useState<PKPDSimulationResult | null>(null);

  // Safety / DDI State
  const [safetyDrugsText, setSafetyDrugsText] = useState('Warfarin, Aspirin, Omeprazole');
  const [safetyAnalysis, setSafetyAnalysis] = useState<any>(null);

  const activePipeline: DrugDiscoveryPipelineProject | null =
    workspace.discoveryProjects.find((p) => p.id === activePipelineId) ||
    workspace.discoveryProjects[0] ||
    null;

  const navTabs: Array<{ id: DrugLabTabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'explorer', label: 'Drug & Compound Explorer', icon: Pill },
    { id: 'structure', label: '2D/3D Structure & Descriptors', icon: Atom },
    { id: 'pipeline-17', label: '17-Stage Discovery Pipeline', icon: GitBranch },
    { id: 'targets', label: 'Drug Target Explorer', icon: Dna },
    { id: 'docking-admet', label: 'Molecular Docking & ADMET', icon: Cpu },
    { id: 'sar-similarity', label: 'SAR & Tanimoto Similarity', icon: Layers },
    { id: 'pkpd', label: 'PK/PD Educational Simulator', icon: Activity },
    { id: 'safety-ddi', label: 'DDI & Safety Explorer', icon: ShieldAlert },
  ];

  const handleLookupDrug = async (e?: React.FormEvent, overrideQ?: string) => {
    e?.preventDefault();
    const q = (overrideQ ?? drugQuery).trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await researchDrugLabService.lookupDrugOrCompound(q);
      setCompound(res);
      if (res.canonicalSmiles || res.smiles) {
        setDockSmiles(res.canonicalSmiles || res.smiles);
        setDockLigandName(res.name);
        setSmilesA(res.canonicalSmiles || res.smiles);
      }
      setNotice(`Retrieved verified compound record for ${res.name}.`);
    } catch (err: any) {
      setError(err?.message || 'Compound lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCompound = async () => {
    if (!compound) return;
    try {
      await researchDrugLabService.saveCompound(compound);
      await onRefreshWorkspace();
      setNotice(`Saved ${compound.name} to your Drug Lab library.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to save compound.');
    }
  };

  const handleCreatePipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pipeTitle.trim()) return;
    setError(null);
    try {
      const created = await researchDrugLabService.createDiscoveryPipeline({
        title: pipeTitle.trim(),
        therapeuticArea: pipeArea,
        targetName: pipeTarget,
        leadCompoundName: compound?.name,
        leadSmiles: compound?.smiles,
      });
      await onRefreshWorkspace();
      setActivePipelineId(created.id);
      setPipeTitle('');
      setNotice(`Initialized 17-stage Drug Discovery program "${created.title}".`);
    } catch (err: any) {
      setError(err?.message || 'Pipeline creation failed.');
    }
  };

  const handleUpdateStage = async (
    stageNumber: number,
    status: 'pending' | 'in_progress' | 'completed'
  ) => {
    if (!activePipeline) return;
    try {
      await researchDrugLabService.updatePipelineStage(activePipeline.id, stageNumber, {
        status,
        notes: editingStageNotes[stageNumber],
      });
      await onRefreshWorkspace();
      setNotice(`Updated Stage ${stageNumber} (${status}).`);
    } catch (err: any) {
      setError(err?.message || 'Stage update failed.');
    }
  };

  const handleLookupTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetQuery.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const p = await researchDrugLabService.lookupProteinTarget(targetQuery.trim());
      setTargetRecord(p);
      if (p.pdbIds[0]) setDockPdbId(p.pdbIds[0]);
    } catch (err: any) {
      setError(err?.message || 'Target lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitDocking = async () => {
    setLoading(true);
    setError(null);
    try {
      const job = await researchDrugLabService.submitDockingJob({
        targetPdbId: dockPdbId,
        ligandSmiles: dockSmiles,
        ligandName: dockLigandName,
      });
      await onRefreshWorkspace();
      if (job.status === 'configuration_required') {
        setNotice(`Docking worker status: Configuration Required (${job.setupInstructions})`);
      } else {
        setNotice(`Docking job ${job.id} finished (${job.status}).`);
      }
      onOpenJobs();
    } catch (err: any) {
      setError(err?.message || 'Docking job dispatch failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAdmet = async () => {
    setLoading(true);
    setError(null);
    try {
      const job = await researchDrugLabService.submitAdmetJob({
        compoundName: compound?.name || dockLigandName,
        smiles: compound?.smiles || dockSmiles,
      });
      await onRefreshWorkspace();
      if (job.status === 'configuration_required') {
        setNotice(`ADMET worker status: Configuration Required (${job.setupInstructions})`);
      } else {
        setNotice(`ADMET job ${job.id} finished (${job.status}).`);
      }
      onOpenJobs();
    } catch (err: any) {
      setError(err?.message || 'ADMET job dispatch failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleComputeSimilarity = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await researchDrugLabService.computeSmilesSimilarity(smilesA, smilesB);
      setSimResult(res);
    } catch (err: any) {
      setError(err?.message || 'Similarity computation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunPkPd = async (save = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await researchDrugLabService.runPkPdSimulation({
        parameters: pkParams,
        save,
        title: `${compound?.name || 'Compound'} ${pkParams.route} PK/PD`,
      });
      setPkResult(res.result);
      if (save) await onRefreshWorkspace();
    } catch (err: any) {
      setError(err?.message || 'PK/PD simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunSafety = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = safetyDrugsText.split(',').map((s) => s.trim()).filter(Boolean);
    if (list.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const analysis = await researchDrugLabService.analyzeDrugSafetyAndInteractions(list);
      setSafetyAnalysis(analysis);
    } catch (err: any) {
      setError(err?.message || 'Drug safety lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Dual-Mode Toggle & Sub-navigation */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950 text-xs">
            <button
              type="button"
              onClick={() => {
                setDrugMode('info');
                onChangeSubTab('explorer');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                drugMode === 'info' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Drug Information Explorer
            </button>
            <button
              type="button"
              onClick={() => {
                setDrugMode('discovery');
                onChangeSubTab('pipeline-17');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                drugMode === 'discovery' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Drug Discovery Lab
            </button>
          </div>
          <div className="text-[11px] text-slate-500">
            Docking Worker: {externalEngines.dockingConfigured ? 'Connected' : 'Unconfigured'} · ADMET Worker:{' '}
            {externalEngines.admetConfigured ? 'Connected' : 'Unconfigured'}
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pt-1">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = activeSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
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

      {/* TAB 1: LIVE COMPOUND & DRUG EXPLORER */}
      {activeSubTab === 'explorer' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => handleLookupDrug(e)}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Pill className="w-4 h-4 text-blue-600" />
                Live Compound & Drug Database Explorer (PubChem + ChEMBL + OpenFDA + DailyMed)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Look up any drug, natural product, SMILES, or PubChem CID. Calculated descriptors are strictly separated from experimental / clinical label metadata.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={drugQuery}
                onChange={(e) => setDrugQuery(e.target.value)}
                placeholder="Enter drug name, IUPAC, CID, or SMILES (e.g. Atorvastatin, Empagliflozin, Metformin, Imatinib)..."
                className="flex-1 min-w-[240px] px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                {loading ? 'Fetching...' : 'Search Databases'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {['Atorvastatin', 'Empagliflozin', 'Metformin', 'Imatinib', 'Paclitaxel', 'Aspirin'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setDrugQuery(preset);
                    void handleLookupDrug(undefined, preset);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </form>

          {compound && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {compound.pubchemCid && (
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        PubChem CID: {compound.pubchemCid}
                      </span>
                    )}
                    {compound.chemblId && (
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                        {compound.chemblId}
                      </span>
                    )}
                    <span className="font-mono text-slate-500">{compound.molecularFormula}</span>
                  </div>
                  <h4 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {compound.name}
                  </h4>
                  {compound.iupacName && (
                    <p className="text-[11px] text-slate-500 font-mono truncate max-w-2xl">
                      {compound.iupacName}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveCompound}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Save to Library
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToFormulation({
                        name: compound.name,
                        pubchemCid: compound.pubchemCid,
                        logP: compound.calculatedDescriptors.xlogP?.toString(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Beaker className="w-3.5 h-3.5" /> Send to Formulation Lab
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAI('Medicinal Chemist', { compound })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Medicinal Chemist AI
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Calculated Descriptors */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider text-[10px]">
                    Calculated Physicochemical Descriptors (In Silico)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 tabular-nums">
                    <div>MW: <strong>{compound.calculatedDescriptors.molecularWeight}</strong> g/mol</div>
                    <div>XLogP: <strong>{compound.calculatedDescriptors.xlogP ?? '—'}</strong></div>
                    <div>TPSA: <strong>{compound.calculatedDescriptors.tpsa ?? '—'}</strong> Å²</div>
                    <div>HBD / HBA: <strong>{compound.calculatedDescriptors.hbd ?? 0} / {compound.calculatedDescriptors.hba ?? 0}</strong></div>
                    <div>RotBonds: <strong>{compound.calculatedDescriptors.rotatableBonds ?? 0}</strong></div>
                    <div>Lipinski Violations: <strong>{compound.calculatedDescriptors.lipinskiViolations}</strong></div>
                  </div>
                </div>

                {/* Experimental / Clinical Metadata */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider text-[10px]">
                    Verified Clinical & Assay Metadata (ChEMBL / OpenFDA / DailyMed)
                  </div>
                  <div>Status: <strong>{compound.experimentalMetadata.drugBankOrFdaStatus || 'Investigational / Verified Registry'}</strong></div>
                  {compound.experimentalMetadata.mechanismOfAction && (
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-3">
                      <strong>MoA:</strong> {compound.experimentalMetadata.mechanismOfAction}
                    </p>
                  )}
                  {compound.experimentalMetadata.boxedWarning && (
                    <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                      <strong>Boxed Warning:</strong> {compound.experimentalMetadata.boxedWarning.slice(0, 220)}
                    </div>
                  )}
                </div>
              </div>

              {compound.experimentalMetadata.bioactivityAssays &&
                compound.experimentalMetadata.bioactivityAssays.length > 0 && (
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="p-2">Target</th>
                          <th className="p-2">Assay</th>
                          <th className="p-2">Measurement</th>
                          <th className="p-2">Units</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {compound.experimentalMetadata.bioactivityAssays.slice(0, 8).map((a, idx) => (
                          <tr key={idx}>
                            <td className="p-2 font-semibold">{a.targetName}</td>
                            <td className="p-2 font-mono">{a.standardType}</td>
                            <td className="p-2 font-mono font-bold">{a.standardValue}</td>
                            <td className="p-2">{a.standardUnits}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 2D / 3D MOLECULAR STRUCTURE EXPLORER */}
      {activeSubTab === 'structure' && (
        <div className="space-y-5">
          {compound ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ChemicalStructureViewer
                smiles={compound.canonicalSmiles || compound.smiles}
                compoundName={compound.name}
                molecularFormula={compound.molecularFormula}
                molecularWeight={compound.calculatedDescriptors.molecularWeight}
                inchiKey={compound.inchiKey}
              />
              <Molecular3DViewer
                compoundId={compound.id}
                preferredName={compound.name}
                pubChemCID={compound.pubchemCid}
                smiles={compound.canonicalSmiles || compound.smiles}
                formula={compound.molecularFormula}
                molecularWeight={compound.calculatedDescriptors.molecularWeight}
                height={430}
              />
            </div>
          ) : (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              Search a compound in the Drug & Compound Explorer tab first to inspect interactive 2D and 3D conformers.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 17-STAGE DRUG DISCOVERY PIPELINE */}
      {activeSubTab === 'pipeline-17' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreatePipeline}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 text-xs"
          >
            <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-blue-600" />
              Guided 17-Stage Drug Discovery & Development Pipeline
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                required
                value={pipeTitle}
                onChange={(e) => setPipeTitle(e.target.value)}
                placeholder="Program title * (e.g. Selective SGLT2 Program)"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                value={pipeArea}
                onChange={(e) => setPipeArea(e.target.value)}
                placeholder="Therapeutic area"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <div className="flex gap-2">
                <input
                  value={pipeTarget}
                  onChange={(e) => setPipeTarget(e.target.value)}
                  placeholder="Target protein"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Start
                </button>
              </div>
            </div>

            {workspace.discoveryProjects.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-500">Active Program:</span>
                <select
                  value={activePipeline?.id || ''}
                  onChange={(e) => setActivePipelineId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                >
                  {workspace.discoveryProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (Stage {p.currentStage}/17)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form>

          {activePipeline && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {activePipeline.stages.map((st) => (
                <div
                  key={st.stageNumber}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      Stage {st.stageNumber}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">{st.phaseCategory}</span>
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">{st.title}</div>
                  <p className="text-[11px] text-slate-500">{st.deliverableSummary}</p>
                  <textarea
                    rows={2}
                    placeholder="Stage deliverable notes..."
                    value={editingStageNotes[st.stageNumber] ?? st.notes}
                    onChange={(e) =>
                      setEditingStageNotes((prev) => ({ ...prev, [st.stageNumber]: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <div className="flex items-center justify-between gap-1 pt-1">
                    {(['pending', 'in_progress', 'completed'] as const).map((statusVal) => (
                      <button
                        key={statusVal}
                        type="button"
                        onClick={() => handleUpdateStage(st.stageNumber, statusVal)}
                        className={`flex-1 py-1 rounded text-[10px] font-bold uppercase cursor-pointer ${
                          st.status === statusVal
                            ? statusVal === 'completed'
                              ? 'bg-emerald-600 text-white'
                              : statusVal === 'in_progress'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {statusVal.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DRUG TARGET EXPLORER */}
      {activeSubTab === 'targets' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <form onSubmit={handleLookupTarget} className="flex flex-wrap gap-2">
            <input
              value={targetQuery}
              onChange={(e) => setTargetQuery(e.target.value)}
              placeholder="Search drug target (UniProt P04035 HMG-CoA, P00533 EGFR, 7VSI)..."
              className="flex-1 min-w-[240px] px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {loading ? 'Loading...' : 'Explore Target'}
            </button>
          </form>

          {targetRecord && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <ProteinPdb3DViewer
                  pdbId={targetRecord.pdbIds[0]}
                  alphaFoldId={targetRecord.alphaFoldId}
                  proteinName={targetRecord.proteinName}
                />
              </div>
              <div className="lg:col-span-5 space-y-3 text-xs">
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  {targetRecord.proteinName}
                </h4>
                <div className="text-slate-500">
                  {targetRecord.organism} · Gene: {targetRecord.geneName || '—'} · PDBs:{' '}
                  {targetRecord.pdbIds.slice(0, 5).join(', ')}
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed max-h-48 overflow-y-auto">
                  {targetRecord.functionSummary}
                </p>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('docking-admet')}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Open in Molecular Docking Lab →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: MOLECULAR DOCKING & ADMET PREDICTION LAB (STRICT ZERO-FABRICATION) */}
      {activeSubTab === 'docking-admet' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-blue-600" />
                Molecular Docking Worker Dispatch
              </h3>
              <p className="text-slate-500 mt-0.5">
                Dispatches AutoDock Vina / GNINA jobs only when a real HTTPS docking worker is configured in Admin Panel → API & Integrations. Never generates fake binding kcal/mol scores.
              </p>
            </div>

            {!externalEngines.dockingConfigured && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Docking Engine Configuration Required
                </div>
                <p>{data.settings.dockingSetupMessage}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={dockPdbId}
                onChange={(e) => setDockPdbId(e.target.value)}
                placeholder="Receptor PDB ID (e.g. 1HW9)"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              <input
                value={dockLigandName}
                onChange={(e) => setDockLigandName(e.target.value)}
                placeholder="Ligand Name"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <textarea
              rows={2}
              value={dockSmiles}
              onChange={(e) => setDockSmiles(e.target.value)}
              placeholder="Ligand SMILES string"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleSubmitDocking}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer"
            >
              Submit Docking Job
            </button>

            <ProteinPdb3DViewer pdbId={dockPdbId} proteinName={`Receptor PDB ${dockPdbId}`} />
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600" />
                ADMET Microservice Dispatch
              </h3>
              <p className="text-slate-500 mt-0.5">
                Routes compound SMILES to a configured RDKit / DeepChem ADMET microservice. Unconfigured environments return honest setup instructions with zero synthetic toxicity values.
              </p>
            </div>

            {!externalEngines.admetConfigured && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  ADMET Worker Configuration Required
                </div>
                <p>{data.settings.admetSetupMessage}</p>
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleSubmitAdmet}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg cursor-pointer"
            >
              Dispatch ADMET Job for {dockLigandName}
            </button>

            <button
              type="button"
              onClick={onOpenJobs}
              className="ml-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              View Job Queue ({workspace.jobs.length})
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: SAR & TANIMOTO SIMILARITY LAB */}
      {activeSubTab === 'sar-similarity' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Molecular Similarity & Assay-Guarded SAR Lab
            </h3>
            <p className="text-slate-500 mt-0.5">
              Computes deterministic Tanimoto & Dice SMILES substructure coefficients and contrasts real ChEMBL bioactivity assays without inventing potencies.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Compound A SMILES</label>
              <input
                value={smilesA}
                onChange={(e) => setSmilesA(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Compound B SMILES</label>
              <input
                value={smilesB}
                onChange={(e) => setSmilesB(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleComputeSimilarity}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer"
          >
            Compute Structural Similarity
          </button>

          {simResult && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 tabular-nums">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 block">Tanimoto Coefficient</span>
                <span className="text-xl font-bold font-mono text-blue-600">{simResult.tanimotoScore}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 block">Dice Coefficient</span>
                <span className="text-xl font-bold font-mono">{simResult.diceScore}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 block">Shared Structural Tokens</span>
                <span className="text-xl font-bold font-mono">
                  {simResult.sharedFeaturesCount} / {simResult.totalFeaturesUnion}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 block">SAR Note</span>
                <span className="font-semibold">{simResult.scaffoldMatchNote}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: EDUCATIONAL PK/PD MATHEMATICAL SIMULATOR */}
      {activeSubTab === 'pkpd' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Interactive 1-Compartment PK & Hill Emax PD Mathematical Simulator
            </h3>
            <p className="text-slate-500 mt-0.5">
              Educational differential pharmacokinetic/pharmacodynamic solver — NOT calibrated for clinical dosing decisions.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 tabular-nums">
            <div>
              <label className="block font-semibold mb-1">Route</label>
              <select
                value={pkParams.route}
                onChange={(e) => setPkParams((p) => ({ ...p, route: e.target.value as any }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="oral_first_order">Oral (1st-Order)</option>
                <option value="iv_bolus">IV Bolus</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Dose (mg)</label>
              <input
                type="number"
                value={pkParams.doseMg}
                onChange={(e) => setPkParams((p) => ({ ...p, doseMg: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Vd (L)</label>
              <input
                type="number"
                value={pkParams.vdL}
                onChange={(e) => setPkParams((p) => ({ ...p, vdL: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">CL (L/hr)</label>
              <input
                type="number"
                step="0.1"
                value={pkParams.clearanceLPerHr}
                onChange={(e) => setPkParams((p) => ({ ...p, clearanceLPerHr: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Tau (hr)</label>
              <input
                type="number"
                value={pkParams.tauHr}
                onChange={(e) => setPkParams((p) => ({ ...p, tauHr: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">EC50 (mg/L)</label>
              <input
                type="number"
                step="0.1"
                value={pkParams.ec50MgPerL}
                onChange={(e) => setPkParams((p) => ({ ...p, ec50MgPerL: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRunPkPd(false)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
            >
              Simulate PK/PD Curves
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRunPkPd(true)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Simulate & Save Run
            </button>
          </div>

          {pkResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block">Half-Life (t½)</span>
                  <span className="font-mono font-bold text-base">{pkResult.metrics.halfLifeHr} hr</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block">Cmax</span>
                  <span className="font-mono font-bold text-base">{pkResult.metrics.cmaxMgL} mg/L</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block">Tmax</span>
                  <span className="font-mono font-bold text-base">{pkResult.metrics.tmaxHr} hr</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block">Css,avg</span>
                  <span className="font-mono font-bold text-base">{pkResult.metrics.cssAvgMgL} mg/L</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block">Peak PD Effect</span>
                  <span className="font-mono font-bold text-base text-emerald-600">{pkResult.metrics.peakPdEffectPct}%</span>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pkResult.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                    <XAxis dataKey="timeHr" tick={{ fontSize: 11 }} label={{ value: 'Time (hr)', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line yAxisId="left" type="monotone" dataKey="plasmaConcMgL" name="Conc (mg/L)" stroke="#2563eb" strokeWidth={2} dot={false} />
                    <Line yAxisId="right" type="monotone" dataKey="pdEffectPct" name="PD Effect (%)" stroke="#10b981" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                {pkResult.disclaimer}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: DRUG INTERACTION & SAFETY EXPLORER */}
      {activeSubTab === 'safety-ddi' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs">
          <form onSubmit={handleRunSafety} className="space-y-2.5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                Live OpenFDA Drug Interaction & Safety Research Explorer
              </h3>
              <p className="text-slate-500 mt-0.5">
                Cross-references official OpenFDA Drug Label `drug_interactions`, `warnings`, and `boxed_warning` sections across drugs.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={safetyDrugsText}
                onChange={(e) => setSafetyDrugsText(e.target.value)}
                placeholder="Comma-separated drugs (e.g. Warfarin, Aspirin, Clopidogrel)"
                className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                {loading ? 'Analyzing Labels...' : 'Check FDA Safety Labels'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const firstDrug = (safetyDrugsText.split(',')[0] || '').trim();
                  if (typeof window !== 'undefined' && firstDrug) {
                    const url = new URL(window.location.href);
                    url.searchParams.set('pvDrug', firstDrug);
                    window.history.replaceState({}, '', url.toString());
                  }
                  const navBtn = document.getElementById('sidebar-nav-pharmacovigilance');
                  if (navBtn) navBtn.click();
                  else window.location.hash = 'pharmacovigilance';
                }}
                className="px-3.5 py-2 border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30 font-semibold rounded-lg cursor-pointer"
              >
                Open PV Safety Profile →
              </button>
            </div>
          </form>

          {safetyAnalysis && (
            <div className="space-y-3">
              {safetyAnalysis.pairings?.map((pair: any, idx: number) => (
                <div key={idx} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {pair.drugA} ↔ {pair.drugB}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {pair.evidenceSummary}
                  </p>
                  <div className="text-[10px] font-mono text-slate-500">{pair.source}</div>
                </div>
              ))}
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                {safetyAnalysis.disclaimer}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

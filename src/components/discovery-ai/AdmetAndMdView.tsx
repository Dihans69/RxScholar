import React, { useState } from 'react';
import { Activity, Loader2, Play, ShieldAlert } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryJobRecord,
  DiscoveryProject,
  DiscoveryToolStatus,
} from '../../types/discoveryAi';
import { ComputeProviderBanner, JobStatusPill } from './EvidenceBadge';

interface AdmetAndMdViewProps {
  mode: 'admet' | 'md';
  activeProject?: DiscoveryProject;
  initialSmiles?: string;
  initialCompoundName?: string;
  jobs: DiscoveryJobRecord[];
  toolsStatus: DiscoveryToolStatus[];
  isAuthenticated: boolean;
  onJobCreated: (j: DiscoveryJobRecord) => void;
}

const ADMET_ENDPOINT_GROUPS = [
  { group: 'Absorption', items: ['GI Absorption', 'Caco-2 Permeability', 'P-gp Substrate/Inhibitor', 'Oral Bioavailability'] },
  { group: 'Distribution', items: ['Blood-Brain Barrier (BBB)', 'Plasma Protein Binding (PPB)', 'Volume of Distribution (Vd)'] },
  { group: 'Metabolism', items: ['CYP1A2 / 2C9 / 2C19 / 2D6 / 3A4', 'Metabolic Stability'] },
  { group: 'Excretion', items: ['Clearance (CL)', 'Half-life (t1/2)'] },
  { group: 'Toxicity', items: ['hERG Inhibition', 'Ames Mutagenicity', 'DILI / Hepatotoxicity', 'Cardiotoxicity', 'Carcinogenicity'] },
];

export const AdmetAndMdView: React.FC<AdmetAndMdViewProps> = ({
  mode,
  activeProject,
  initialSmiles = '',
  initialCompoundName = '',
  jobs,
  toolsStatus,
  isAuthenticated,
  onJobCreated,
}) => {
  const [smiles, setSmiles] = useState(initialSmiles);
  const [label, setLabel] = useState(initialCompoundName);
  const [mdEngine, setMdEngine] = useState<'OpenMM' | 'GROMACS' | 'AMBER'>('OpenMM');
  const [pdbId, setPdbId] = useState('');
  const [durationNs, setDurationNs] = useState(10);
  const [temperatureK, setTemperatureK] = useState(300);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tool = toolsStatus.find((t) => t.providerId === (mode === 'admet' ? 'admet_engine' : 'md_engine'));
  const relevantJobs = jobs.filter((j) =>
    mode === 'admet' ? j.jobType === 'admet' : j.jobType === 'molecular_dynamics'
  );

  const handleSubmitAdmet = async () => {
    if (!isAuthenticated) return setError('Sign in to run ADMET & toxicity prediction jobs.');
    if (!smiles.trim()) return setError('Enter a valid SMILES string.');
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.submitJob({
        providerId: 'admet_engine',
        jobType: 'admet',
        title: `ADMET Profile: ${label.trim() || smiles.trim().slice(0, 20)}`,
        projectId: activeProject?.id,
        inputSummary: { smiles: smiles.trim(), compoundName: label.trim() },
        parameters: { endpoints: 'full_admet_tox' },
      });
      onJobCreated(res.job);
    } catch (e: any) {
      setError(e?.message || 'ADMET job submission failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitMd = async () => {
    if (!isAuthenticated) return setError('Sign in to submit molecular dynamics simulations.');
    if (!pdbId.trim()) return setError('Enter a receptor/complex PDB ID.');
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.submitJob({
        providerId: 'md_engine',
        jobType: 'molecular_dynamics',
        title: `${mdEngine} MD (${durationNs} ns): ${pdbId.trim()}`,
        projectId: activeProject?.id,
        inputSummary: { pdbId: pdbId.trim(), ligandSmiles: smiles.trim() },
        parameters: { engine: mdEngine, durationNs, temperatureK, solvent: 'explicit_TIP3P' },
      });
      onJobCreated(res.job);
    } catch (e: any) {
      setError(e?.message || 'MD job submission failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <ComputeProviderBanner tool={tool} />

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {mode === 'admet' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">ADMET & Toxicity Prediction</h2>
              <p className="text-xs text-slate-500">
                Real endpoint predictions require a configured ADMET worker. Unpredicted endpoints are labeled honestly as Not Supported / Provider Required.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Compound name (optional)"
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <input
              value={smiles}
              onChange={(e) => setSmiles(e.target.value)}
              placeholder="SMILES (e.g., COc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC)"
              className="md:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>

          <button
            onClick={handleSubmitAdmet}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Submit ADMET Job
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            {ADMET_ENDPOINT_GROUPS.map((g) => (
              <div key={g.group} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">{g.group}</p>
                {g.items.map((item) => (
                  <div key={item} className="flex items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="truncate">{item}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-[9px] font-semibold shrink-0">
                      {tool?.configured ? 'Queued' : 'Not set'}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Molecular Dynamics Simulation</h2>
              <p className="text-xs text-slate-500">
                GPU-backed OpenMM, GROMACS, or AMBER simulations for RMSD, RMSF, radius of gyration, H-bond stability, and MM-PBSA/GBSA traces.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Complex PDB ID</span>
              <input value={pdbId} onChange={(e) => setPdbId(e.target.value)} placeholder="e.g., 1M17" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Engine</span>
              <select value={mdEngine} onChange={(e) => setMdEngine(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="OpenMM">OpenMM</option>
                <option value="GROMACS">GROMACS</option>
                <option value="AMBER">AMBER</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Duration (ns)</span>
              <input type="number" min={1} max={1000} value={durationNs} onChange={(e) => setDurationNs(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Temperature (K)</span>
              <input type="number" min={250} max={400} value={temperatureK} onChange={(e) => setTemperatureK(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </label>
          </div>

          <button
            onClick={handleSubmitMd}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Submit MD Simulation Job
          </button>
        </div>
      )}

      {/* Job History */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {mode === 'admet' ? 'ADMET Jobs' : 'MD Simulation Jobs'} ({relevantJobs.length})
        </h3>
        {relevantJobs.length === 0 ? (
          <p className="text-xs text-slate-500">No jobs recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {relevantJobs.map((j) => (
              <div key={j.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{j.title}</p>
                  {j.errorMessage && <p className="text-amber-700 dark:text-amber-300 mt-0.5">{j.errorMessage}</p>}
                </div>
                <JobStatusPill status={j.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

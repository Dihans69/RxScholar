import React, { useState } from 'react';
import { AlertTriangle, Crosshair, Filter, Loader2, Play, Search } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryCompoundRecord,
  DiscoveryJobRecord,
  DiscoveryProject,
  DiscoveryProteinRecord,
  DiscoveryToolStatus,
} from '../../types/discoveryAi';
import { ComputeProviderBanner, JobStatusPill } from './EvidenceBadge';

interface DockingAndScreeningViewProps {
  mode: 'docking' | 'screening';
  activeProject?: DiscoveryProject;
  selectedProtein: DiscoveryProteinRecord | null;
  selectedCompound: DiscoveryCompoundRecord | null;
  savedCompounds: DiscoveryCompoundRecord[];
  jobs: DiscoveryJobRecord[];
  toolsStatus: DiscoveryToolStatus[];
  isAuthenticated: boolean;
  onJobCreated: (j: DiscoveryJobRecord) => void;
  onCompoundFound: (c: DiscoveryCompoundRecord) => void;
  onSendToAdmet: (smiles: string, name: string) => void;
}

export const DockingAndScreeningView: React.FC<DockingAndScreeningViewProps> = ({
  mode,
  activeProject,
  selectedProtein,
  selectedCompound,
  savedCompounds,
  jobs,
  toolsStatus,
  isAuthenticated,
  onJobCreated,
  onCompoundFound,
  onSendToAdmet,
}) => {
  const [proteinId, setProteinId] = useState(selectedProtein?.selectedPdbId || selectedProtein?.uniprotAccession || '');
  const [ligandInput, setLigandInput] = useState(selectedCompound?.smiles || selectedCompound?.name || '');
  const [engine, setEngine] = useState<'AutoDock Vina' | 'GNINA' | 'Uni-Dock'>('AutoDock Vina');
  const [center, setCenter] = useState({ x: 0, y: 0, z: 0 });
  const [boxSize, setBoxSize] = useState({ x: 20, y: 20, z: 20 });
  const [exhaustiveness, setExhaustiveness] = useState(8);
  const [libraryQuery, setLibraryQuery] = useState('erlotinib');
  const [screeningSource, setScreeningSource] = useState<'PubChem' | 'ChEMBL' | 'ZINC'>('ChEMBL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tool = toolsStatus.find(
    (t) => t.providerId === (mode === 'docking' ? 'docking_engine' : 'virtual_screening_engine')
  );
  const relevantJobs = jobs.filter((j) =>
    mode === 'docking' ? j.jobType === 'docking' : j.jobType === 'virtual_screening'
  );

  const handleSubmitDocking = async () => {
    if (!isAuthenticated) return setError('Sign in to submit docking jobs.');
    if (!proteinId.trim() || !ligandInput.trim()) {
      return setError('Provide both a target protein PDB/UniProt ID and a ligand SMILES, CID, or ChEMBL ID.');
    }
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.submitJob({
        providerId: 'docking_engine',
        jobType: 'docking',
        title: `${engine}: ${proteinId.trim()} × ${ligandInput.trim().slice(0, 24)}`,
        projectId: activeProject?.id,
        inputSummary: { proteinId: proteinId.trim(), ligand: ligandInput.trim() },
        parameters: { engine, center, boxSize, exhaustiveness },
      });
      onJobCreated(res.job);
    } catch (e: any) {
      setError(e?.message || 'Failed to submit docking job.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookupLibraryLead = async () => {
    if (!libraryQuery.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.lookupCompound(libraryQuery.trim(), {
        projectId: activeProject?.id,
        save: isAuthenticated,
      });
      onCompoundFound(res.compound);
    } catch (e: any) {
      setError(e?.message || 'Compound retrieval failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitScreening = async () => {
    if (!isAuthenticated) return setError('Sign in to submit virtual screening jobs.');
    if (!proteinId.trim()) return setError('Select a target protein PDB/UniProt ID first.');
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.submitJob({
        providerId: 'virtual_screening_engine',
        jobType: 'virtual_screening',
        title: `Virtual Screen (${screeningSource}): ${proteinId.trim()}`,
        projectId: activeProject?.id,
        inputSummary: {
          proteinId: proteinId.trim(),
          source: screeningSource,
          compoundsCount: savedCompounds.length,
        },
        parameters: { engine, boxCenter: center, boxSize },
      });
      onJobCreated(res.job);
    } catch (e: any) {
      setError(e?.message || 'Failed to submit screening job.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Scientific Warning:</strong> Docking scores are computational ranking indicators, not experimentally measured binding affinities or proof of biological activity. Never attempt browser-side docking on large compound libraries.
        </span>
      </div>

      <ComputeProviderBanner tool={tool} />

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {mode === 'docking' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Crosshair className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Molecular Docking Lab</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Target Receptor (PDB / UniProt)</span>
              <input
                value={proteinId}
                onChange={(e) => setProteinId(e.target.value)}
                placeholder="e.g., 1M17 or P00533"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Ligand (SMILES / CID / ChEMBL)</span>
              <input
                value={ligandInput}
                onChange={(e) => setLigandInput(e.target.value)}
                placeholder="e.g., erlotinib or SMILES"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Docking Engine</span>
              <select
                value={engine}
                onChange={(e) => setEngine(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="AutoDock Vina">AutoDock Vina</option>
                <option value="GNINA">GNINA (CNN Rescoring)</option>
                <option value="Uni-Dock">Uni-Dock (GPU)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 text-xs">
            {(['x', 'y', 'z'] as const).map((axis) => (
              <label key={`c-${axis}`} className="space-y-1">
                <span className="text-[10px] uppercase text-slate-500">Center {axis.toUpperCase()} (Å)</span>
                <input
                  type="number"
                  value={center[axis]}
                  onChange={(e) => setCenter({ ...center, [axis]: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
            ))}
            {(['x', 'y', 'z'] as const).map((axis) => (
              <label key={`b-${axis}`} className="space-y-1">
                <span className="text-[10px] uppercase text-slate-500">Box {axis.toUpperCase()} (Å)</span>
                <input
                  type="number"
                  value={boxSize[axis]}
                  onChange={(e) => setBoxSize({ ...boxSize, [axis]: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
            ))}
            <label className="space-y-1">
              <span className="text-[10px] uppercase text-slate-500">Exhaustiveness</span>
              <input
                type="number"
                min={1}
                max={64}
                value={exhaustiveness}
                onChange={(e) => setExhaustiveness(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>
          </div>

          <button
            onClick={handleSubmitDocking}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Submit Docking Job
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Virtual Screening Queue</h2>
            </div>
            <button
              onClick={handleSubmitScreening}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <Play className="h-3.5 w-3.5" />
              Queue Screening Campaign
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input
              value={proteinId}
              onChange={(e) => setProteinId(e.target.value)}
              placeholder="Target PDB / UniProt (e.g., 1M17)"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <select
              value={screeningSource}
              onChange={(e) => setScreeningSource(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="PubChem">PubChem</option>
              <option value="ChEMBL">ChEMBL</option>
              <option value="ZINC">ZINC (requires external worker / license)</option>
            </select>
            <div className="flex gap-2">
              <input
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Add compound to library"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                onClick={handleLookupLibraryLead}
                className="px-3 py-2 rounded-xl bg-teal-600 text-white font-semibold"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2 pr-3">Compound</th>
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">MW (Da)</th>
                  <th className="py-2 pr-3">XLogP</th>
                  <th className="py-2 pr-3">Lipinski</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {savedCompounds.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      No compounds queued yet. Add compounds via PubChem/ChEMBL search above.
                    </td>
                  </tr>
                ) : (
                  savedCompounds.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{c.name}</td>
                      <td className="py-2 pr-3 font-mono text-[11px]">{c.chemblId || (c.pubchemCid ? `CID:${c.pubchemCid}` : '—')}</td>
                      <td className="py-2 pr-3">{c.descriptors.molecularWeight || '—'}</td>
                      <td className="py-2 pr-3">{c.descriptors.xlogP ?? '—'}</td>
                      <td className="py-2 pr-3">{c.descriptors.lipinskiViolations} viol.</td>
                      <td className="py-2 pr-3">{c.sourceDatabase}</td>
                      <td className="py-2">
                        <button
                          onClick={() => onSendToAdmet(c.smiles, c.name)}
                          className="text-teal-700 dark:text-teal-400 font-semibold hover:underline"
                        >
                          Send to ADMET →
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Jobs Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {mode === 'docking' ? 'Docking Jobs' : 'Screening Campaigns'} ({relevantJobs.length})
        </h3>
        {relevantJobs.length === 0 ? (
          <p className="text-xs text-slate-500">No jobs submitted yet.</p>
        ) : (
          <div className="space-y-2">
            {relevantJobs.map((j) => (
              <div key={j.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{j.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{new Date(j.createdAt).toLocaleString()}</p>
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

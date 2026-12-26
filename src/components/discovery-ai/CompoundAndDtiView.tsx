import React, { useMemo, useState } from 'react';
import { Atom, ExternalLink, Loader2, Network, Search } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryCompoundRecord,
  DiscoveryProject,
  DrugTargetInteractionRecord,
} from '../../types/discoveryAi';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';
import { EvidenceBadge } from './EvidenceBadge';

interface CompoundAndDtiViewProps {
  mode: 'compounds' | 'dti';
  activeProject?: DiscoveryProject;
  selectedCompound: DiscoveryCompoundRecord | null;
  savedCompounds: DiscoveryCompoundRecord[];
  isAuthenticated: boolean;
  onSelectCompound: (c: DiscoveryCompoundRecord) => void;
  onCompoundSaved: (c: DiscoveryCompoundRecord) => void;
  onSendToDocking: (c: DiscoveryCompoundRecord) => void;
  onSendToAdmet: (smiles: string, name: string) => void;
}

export const CompoundAndDtiView: React.FC<CompoundAndDtiViewProps> = ({
  mode,
  activeProject,
  selectedCompound,
  savedCompounds,
  isAuthenticated,
  onSelectCompound,
  onCompoundSaved,
  onSendToDocking,
  onSendToAdmet,
}) => {
  const [query, setQuery] = useState(mode === 'dti' ? 'EGFR' : selectedCompound?.name || 'imatinib');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [duplicateNote, setDuplicateNote] = useState<string | null>(null);
  const [interactions, setInteractions] = useState<DrugTargetInteractionRecord[]>([]);
  const [dtiQueryType, setDtiQueryType] = useState<'target' | 'compound'>('target');

  const handleSearchCompound = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setWarnings([]);
    setDuplicateNote(null);
    try {
      const res = await DiscoveryAiClient.lookupCompound(query.trim(), {
        projectId: activeProject?.id,
        save: isAuthenticated,
      });
      onSelectCompound(res.compound);
      if (isAuthenticated) onCompoundSaved(res.compound);
      setWarnings(res.warnings || []);
      setDuplicateNote(res.duplicateNote || null);
    } catch (e: any) {
      setError(e?.message || 'Compound lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchDti = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setWarnings([]);
    try {
      const res = await DiscoveryAiClient.searchDti(query.trim());
      setInteractions(res.interactions);
      setDtiQueryType(res.queryType);
      setWarnings(res.warnings || []);
    } catch (e: any) {
      setError(e?.message || 'DTI lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  // Build bipartite SVG layout for top 10 DTI rows
  const network = useMemo(() => {
    const slice = interactions.slice(0, 10);
    const compounds = Array.from(new Set(slice.map((r) => r.compoundName)));
    const targets = Array.from(new Set(slice.map((r) => r.targetName)));
    const height = Math.max(220, Math.max(compounds.length, targets.length) * 44 + 40);
    const leftNodes = compounds.map((name, i) => ({
      name,
      x: 150,
      y: 35 + i * ((height - 70) / Math.max(1, compounds.length - 1 || 1)),
    }));
    const rightNodes = targets.map((name, i) => ({
      name,
      x: 470,
      y: 35 + i * ((height - 70) / Math.max(1, targets.length - 1 || 1)),
    }));
    const edges = slice
      .map((r) => {
        const l = leftNodes.find((n) => n.name === r.compoundName);
        const t = rightNodes.find((n) => n.name === r.targetName);
        if (!l || !t) return null;
        return { x1: l.x, y1: l.y, x2: t.x, y2: t.y, label: `${r.activityType}: ${r.activityValue} ${r.activityUnits}` };
      })
      .filter(Boolean) as Array<{ x1: number; y1: number; x2: number; y2: number; label: string }>;
    return { height, leftNodes, rightNodes, edges };
  }, [interactions]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {mode === 'dti' ? <Network className="h-5 w-5 text-teal-600" /> : <Atom className="h-5 w-5 text-teal-600" />}
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {mode === 'dti' ? 'Drug–Target Interaction Explorer' : 'Compound Intelligence'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'dti'
                  ? 'Experimental bioactivity assays (IC50, Ki, Kd, EC50) retrieved directly from ChEMBL.'
                  : 'Live PubChem, ChEMBL, and OpenFDA retrieval with 2D structure visualization and Lipinski/Veber/Ghose analysis.'}
              </p>
            </div>
          </div>
          {mode === 'compounds' && savedCompounds.length > 0 && (
            <select
              value={selectedCompound?.id || ''}
              onChange={(e) => {
                const found = savedCompounds.find((c) => c.id === e.target.value);
                if (found) onSelectCompound(found);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Saved compounds ({savedCompounds.length})</option>
              {savedCompounds.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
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
              onKeyDown={(e) => e.key === 'Enter' && (mode === 'dti' ? handleSearchDti() : handleSearchCompound())}
              placeholder={mode === 'dti' ? 'Target gene (EGFR, BRAF) or drug name (imatinib)' : 'Compound name, PubChem CID, or ChEMBL ID'}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            onClick={mode === 'dti' ? handleSearchDti : handleSearchCompound}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {mode === 'dti' ? 'Find Interactions' : 'Fetch Compound'}
          </button>
        </div>

        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>}
        {duplicateNote && <div className="rounded-xl border border-sky-200 bg-sky-50 dark:bg-sky-950/40 p-2.5 text-xs text-sky-800 dark:text-sky-200">Registry note: {duplicateNote}</div>}
        {warnings.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">{warnings.join(' · ')}</div>}
      </div>

      {mode === 'compounds' && selectedCompound && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            {selectedCompound.smiles ? (
              <ChemicalStructureViewer
                smiles={selectedCompound.smiles}
                compoundName={selectedCompound.name}
                molecularFormula={selectedCompound.molecularFormula}
                molecularWeight={selectedCompound.descriptors.molecularWeight}
                inchiKey={selectedCompound.inchiKey}
                compact
              />
            ) : (
              <p className="text-xs text-slate-500 text-center py-8">No SMILES returned for 2D rendering.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onSendToDocking(selectedCompound)}
                className="flex-1 px-3 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
              >
                Send to Docking
              </button>
              <button
                onClick={() => onSendToAdmet(selectedCompound.smiles, selectedCompound.name)}
                className="flex-1 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
              >
                Send to ADMET
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedCompound.name}</h3>
                  <EvidenceBadge category="retrieved_evidence" />
                </div>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  {selectedCompound.pubchemCid ? `CID: ${selectedCompound.pubchemCid}` : ''}
                  {selectedCompound.chemblId ? ` · ${selectedCompound.chemblId}` : ''}
                  {selectedCompound.molecularFormula ? ` · ${selectedCompound.molecularFormula}` : ''}
                </p>
              </div>
              {selectedCompound.sourceUrl && (
                <a href={selectedCompound.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline">
                  Source <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">MW</p>
                <p className="font-bold">{selectedCompound.descriptors.molecularWeight} Da</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">XLogP / TPSA</p>
                <p className="font-bold">{selectedCompound.descriptors.xlogP ?? '—'} / {selectedCompound.descriptors.tpsa ?? '—'}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">HBD / HBA</p>
                <p className="font-bold">{selectedCompound.descriptors.hbd ?? '—'} / {selectedCompound.descriptors.hba ?? '—'}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase text-slate-500">Lipinski / Veber</p>
                <p className="font-bold">
                  {selectedCompound.descriptors.lipinskiViolations} viol. / {selectedCompound.descriptors.veberCompliant ? 'Pass' : 'Fail'}
                </p>
              </div>
            </div>

            {selectedCompound.boxedWarning && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
                <strong>FDA Boxed Warning:</strong> {selectedCompound.boxedWarning}
              </div>
            )}

            {selectedCompound.bioactivityAssays.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Experimental Bioactivity Assays (ChEMBL)
                </p>
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                        <th className="py-1.5 pr-2">Target</th>
                        <th className="py-1.5 pr-2">Type</th>
                        <th className="py-1.5 pr-2">Value</th>
                        <th className="py-1.5">pChEMBL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedCompound.bioactivityAssays.map((a, i) => (
                        <tr key={i}>
                          <td className="py-1.5 pr-2 font-medium">{a.targetName}</td>
                          <td className="py-1.5 pr-2">{a.standardType}</td>
                          <td className="py-1.5 pr-2 font-mono">{a.standardValue} {a.standardUnits}</td>
                          <td className="py-1.5">{a.pchemblValue || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'dti' && (
        <div className="space-y-4">
          {interactions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Bipartite Drug–Target Network ({dtiQueryType} view · top 10 ChEMBL assays)
                </p>
                <EvidenceBadge category="experimental_finding" />
              </div>
              <svg viewBox={`0 0 640 ${network.height}`} className="w-full max-w-3xl mx-auto">
                {network.edges.map((e, i) => (
                  <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="#0d9488" strokeOpacity={0.55} strokeWidth={1.8}>
                    <title>{e.label}</title>
                  </line>
                ))}
                {network.leftNodes.map((n, i) => (
                  <g key={`l-${i}`}>
                    <circle cx={n.x} cy={n.y} r={6} fill="#0d9488" />
                    <text x={n.x - 10} y={n.y + 4} textAnchor="end" fontSize={10} className="fill-slate-800 dark:fill-slate-200">
                      {n.name.slice(0, 22)}
                    </text>
                  </g>
                ))}
                {network.rightNodes.map((n, i) => (
                  <g key={`r-${i}`}>
                    <circle cx={n.x} cy={n.y} r={6} fill="#4f46e5" />
                    <text x={n.x + 10} y={n.y + 4} textAnchor="start" fontSize={10} className="fill-slate-800 dark:fill-slate-200">
                      {n.name.slice(0, 24)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2 pr-3">Compound</th>
                  <th className="py-2 pr-3">Target</th>
                  <th className="py-2 pr-3">Organism</th>
                  <th className="py-2 pr-3">Assay</th>
                  <th className="py-2 pr-3">Value</th>
                  <th className="py-2">pChEMBL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {interactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Search a target (e.g., EGFR) or drug (e.g., imatinib) to view live ChEMBL interaction records.
                    </td>
                  </tr>
                ) : (
                  interactions.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-3 font-semibold">{r.compoundName}</td>
                      <td className="py-2 pr-3">{r.targetName}</td>
                      <td className="py-2 pr-3 text-slate-500">{r.organism || '—'}</td>
                      <td className="py-2 pr-3">{r.activityType}</td>
                      <td className="py-2 pr-3 font-mono">{r.relation}{r.activityValue} {r.activityUnits}</td>
                      <td className="py-2">{r.pchemblValue || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

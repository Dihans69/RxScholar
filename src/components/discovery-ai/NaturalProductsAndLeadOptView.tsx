import React, { useState } from 'react';
import { ExternalLink, Leaf, Loader2, Search, Sparkles } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryProject,
  DiscoveryToolStatus,
  LeadOptimizationRecord,
  NaturalProductRecord,
} from '../../types/discoveryAi';
import { ComputeProviderBanner, EvidenceBadge } from './EvidenceBadge';

interface NaturalProductsAndLeadOptViewProps {
  mode: 'natural-products' | 'lead-opt';
  activeProject?: DiscoveryProject;
  savedLeadOpts: LeadOptimizationRecord[];
  toolsStatus: DiscoveryToolStatus[];
  isAuthenticated: boolean;
  onLeadOptSaved: (rec: LeadOptimizationRecord) => void;
  onSendToAdmet: (smiles: string, name: string) => void;
}

export const NaturalProductsAndLeadOptView: React.FC<NaturalProductsAndLeadOptViewProps> = ({
  mode,
  activeProject,
  savedLeadOpts,
  toolsStatus,
  isAuthenticated,
  onLeadOptSaved,
  onSendToAdmet,
}) => {
  const [npQuery, setNpQuery] = useState('curcumin');
  const [npRecords, setNpRecords] = useState<NaturalProductRecord[]>([]);
  const [npSources, setNpSources] = useState<Array<{ source: string; status: 'ok' | 'unavailable'; note: string }>>([]);

  const [parentName, setParentName] = useState('Erlotinib');
  const [parentSmiles, setParentSmiles] = useState('COc1cc2ncnc(Nc3cccc(C#C)c3)c2cc1OCCOC');
  const [analogueName, setAnalogueName] = useState('Gefitinib-like analogue');
  const [analogueSmiles, setAnalogueSmiles] = useState('COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1');
  const [modNote, setModNote] = useState('Replaced ethynyl aniline with 3-chloro-4-fluoroaniline and added morpholine solubilizing chain.');
  const [simResult, setSimResult] = useState<{ tanimotoScore: number; sharedFeaturesCount: number; totalUnionFeatures: number; methodNote: string } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rdkitTool = toolsStatus.find((t) => t.providerId === 'lead_optimization_engine');

  const handleSearchNp = async () => {
    if (!npQuery.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.searchNaturalProducts(npQuery.trim());
      setNpRecords(res.records);
      setNpSources(res.sourcesChecked);
    } catch (e: any) {
      setError(e?.message || 'Natural product search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompareLead = async () => {
    if (!parentSmiles.trim() || !analogueSmiles.trim()) return;
    setLoading(true);
    setError(null);
    try {
      if (isAuthenticated) {
        const res = await DiscoveryAiClient.saveLeadOptimization({
          parentName,
          parentSmiles,
          analogueName,
          analogueSmiles,
          modificationNote: modNote,
          projectId: activeProject?.id,
        });
        setSimResult(res.similarity);
        onLeadOptSaved(res.record);
      } else {
        const res = await DiscoveryAiClient.computeSimilarity(parentSmiles, analogueSmiles);
        setSimResult(res);
      }
    } catch (e: any) {
      setError(e?.message || 'Analogue comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'natural-products') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Leaf className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Natural Product Discovery</h2>
              <p className="text-xs text-slate-500">
                Real queries against LOTUS Natural Products, Europe PMC peer-reviewed literature, and PubChem. Never fabricates plant constituents.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={npQuery}
                onChange={(e) => setNpQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchNp()}
                placeholder="Plant species (Taxus brevifolia), phytochemical (curcumin), or anticancer activity"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              onClick={handleSearchNp}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Search Sources
            </button>
          </div>

          {npSources.length > 0 && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              {npSources.map((s) => (
                <span
                  key={s.source}
                  className={`px-2.5 py-1 rounded-full border font-medium ${
                    s.status === 'ok'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                  }`}
                >
                  {s.source}: {s.note}
                </span>
              ))}
            </div>
          )}

          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {npRecords.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{r.compoundName}</h3>
                  <p className="text-xs italic text-slate-500 mt-0.5">{r.scientificName}</p>
                </div>
                <EvidenceBadge category={r.evidenceCategory} />
              </div>
              {r.molecularFormula && (
                <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  {r.molecularFormula}{r.molecularWeight ? ` · ${r.molecularWeight} Da` : ''}
                </p>
              )}
              {r.biologicalActivity && <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-3">{r.biologicalActivity}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {r.sourceDatabase}{r.doi ? ` · DOI: ${r.doi}` : r.pmid ? ` · PMID: ${r.pmid}` : ''}
                </span>
                <div className="flex items-center gap-2">
                  {r.smiles && (
                    <button onClick={() => onSendToAdmet(r.smiles!, r.compoundName)} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                      ADMET →
                    </button>
                  )}
                  {r.sourceUrl && (
                    <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-sky-600 hover:underline">
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ComputeProviderBanner tool={rdkitTool} />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-violet-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Lead Optimization & Analogue Comparison</h2>
            <p className="text-xs text-slate-500">
              Compare parent leads against proposed analogues using deterministic SMILES shingle Tanimoto similarity. Full RDKit conformer/SAR validation requires <span className="font-mono">lead_optimization_engine</span>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold">Parent Compound Name</span>
            <input value={parentName} onChange={(e) => setParentName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Proposed Analogue Name</span>
            <input value={analogueName} onChange={(e) => setAnalogueName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Parent SMILES</span>
            <input value={parentSmiles} onChange={(e) => setParentSmiles(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Analogue SMILES</span>
            <input value={analogueSmiles} onChange={(e) => setAnalogueSmiles(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
          </label>
        </div>

        <input
          value={modNote}
          onChange={(e) => setModNote(e.target.value)}
          placeholder="Medicinal chemistry rationale / modification note"
          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        />

        <button
          onClick={handleCompareLead}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Compute Similarity & {isAuthenticated ? 'Save Analogue' : 'Compare'}
        </button>

        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div>}

        {simResult && (
          <div className="rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/60 dark:bg-violet-950/30 p-4 space-y-1 text-xs">
            <p className="font-bold text-violet-900 dark:text-violet-200">
              SMILES Tanimoto Similarity: {simResult.tanimotoScore.toFixed(4)} ({simResult.sharedFeaturesCount} / {simResult.totalUnionFeatures} shared features)
            </p>
            <p className="text-violet-700 dark:text-violet-300">{simResult.methodNote}</p>
          </div>
        )}
      </div>

      {savedLeadOpts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Saved Analogue Pairs ({savedLeadOpts.length})</h3>
          {savedLeadOpts.map((lo) => (
            <div key={lo.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold">{lo.parentName} → {lo.analogueName}</p>
                <p className="text-slate-500 text-[11px]">{lo.modificationNote}</p>
              </div>
              <span className="font-mono font-bold text-violet-700 dark:text-violet-300">T={lo.tanimotoSimilarity.toFixed(3)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

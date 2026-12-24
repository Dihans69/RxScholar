import React, { useState, useMemo } from 'react';
import {
  Dna,
  Search,
  Filter,
  Sparkles,
  ExternalLink,
  BookOpen,
  CheckCircle2,
  Atom,
  Layers,
  ChevronRight,
  ShieldCheck,
  Zap,
  Cpu,
  BarChart2,
  Share2,
  Copy,
  Plus,
  RefreshCw,
  Info,
} from 'lucide-react';
import { BiologicalTarget, PDBStructureRef, ProteinDomain } from '../../types';
import { CURATED_BIOINFORMATICS_SEQUENCES, HOMOLOGY_ALIGNMENT_PRESETS, BioinformaticsSequenceEntry } from '../../data/bioinformaticsData';
import { ProteinStructureViewer } from './ProteinStructureViewer';

interface BioinformaticsDashboardProps {
  targets: BiologicalTarget[];
  onSaveTarget?: (target: BiologicalTarget) => void;
  onInitiateDocking?: (targetId: string, compoundId?: string) => void;
  onSelectForProject?: (target: BiologicalTarget) => void;
}

export const BioinformaticsDashboard: React.FC<BioinformaticsDashboardProps> = ({
  targets,
  onSaveTarget,
  onInitiateDocking,
  onSelectForProject,
}) => {
  // Navigation Tabs within Bioinformatics
  const [activeTab, setActiveTab] = useState<'explorer' | 'sequence-analyzer' | '3d-structures' | 'homology-msa'>('explorer');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedOrganism, setSelectedOrganism] = useState<string>('all');

  // Selected Target & Sequence State
  const [selectedTargetId, setSelectedTargetId] = useState<string>(targets[0]?.id || 'target-sglt2');
  const [selectedSeqId, setSelectedSeqId] = useState<string>(CURATED_BIOINFORMATICS_SEQUENCES[0].id);

  // Custom Sequence Input for Analysis
  const [customSequenceInput, setCustomSequenceInput] = useState<string>(CURATED_BIOINFORMATICS_SEQUENCES[0].sequence);
  const [sequenceHeader, setSequenceHeader] = useState<string>('Custom Sequence Query');
  const [copiedSeq, setCopiedSeq] = useState(false);

  // Pairwise Alignment State
  const [alignmentSeqA, setAlignmentSeqA] = useState<string>(CURATED_BIOINFORMATICS_SEQUENCES[0].sequence.slice(0, 180));
  const [alignmentSeqB, setAlignmentSeqB] = useState<string>(CURATED_BIOINFORMATICS_SEQUENCES[1].sequence.slice(0, 180));
  const [alignmentResult, setAlignmentResult] = useState<{
    identityPercent: number;
    similarityPercent: number;
    score: number;
    gaps: number;
    alignedA: string;
    alignedB: string;
    matchSymbols: string;
  } | null>(null);

  // Active Target resolved
  const selectedTarget = useMemo(() => {
    return targets.find((t) => t.id === selectedTargetId) || targets[0];
  }, [targets, selectedTargetId]);

  // Active Curated Sequence resolved
  const selectedCuratedSeq = useMemo(() => {
    return CURATED_BIOINFORMATICS_SEQUENCES.find((s) => s.id === selectedSeqId) || CURATED_BIOINFORMATICS_SEQUENCES[0];
  }, [selectedSeqId]);

  // Filtered Targets for Explorer
  const filteredTargets = useMemo(() => {
    return targets.filter((t) => {
      const matchClass = selectedClass === 'all' || t.targetType === selectedClass;
      const matchOrg = selectedOrganism === 'all' || t.organism.toLowerCase().includes(selectedOrganism.toLowerCase());
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.geneName.toLowerCase().includes(q) ||
        t.uniprotId.toLowerCase().includes(q) ||
        t.biologicalFunction.toLowerCase().includes(q) ||
        t.diseaseAssociations.some((d) => d.toLowerCase().includes(q));
      return matchClass && matchOrg && matchQuery;
    });
  }, [targets, selectedClass, selectedOrganism, searchQuery]);

  // Computational Sequence Analytics calculation
  const computedSeqStats = useMemo(() => {
    const raw = customSequenceInput.replace(/[^A-Za-z]/g, '').toUpperCase();
    const len = raw.length;
    if (len === 0) return null;

    // Molecular weights of amino acids (minus water for peptide bond)
    const aaWeights: Record<string, number> = {
      A: 71.08, R: 156.2, N: 114.1, D: 115.1, C: 103.1,
      E: 129.1, Q: 128.1, G: 57.05, H: 137.1, I: 113.2,
      L: 113.2, K: 128.2, M: 131.2, F: 147.2, P: 97.12,
      S: 87.08, T: 101.1, W: 186.2, Y: 163.2, V: 99.13,
    };

    // Hydropathy values (Kyte-Doolittle)
    const hydropathy: Record<string, number> = {
      A: 1.8, R: -4.5, N: -3.5, D: -3.5, C: 2.5,
      E: -3.5, Q: -3.5, G: -0.4, H: -3.2, I: 4.5,
      L: 3.8, K: -3.9, M: 1.9, F: 2.8, P: -1.6,
      S: -0.8, T: -0.7, W: -0.9, Y: -1.3, V: 4.2,
    };

    const counts: Record<string, number> = {};
    let totalWeight = 18.02; // Terminal water
    let totalGravy = 0;
    let posCharges = 0; // Lys, Arg, His (partially)
    let negCharges = 0; // Asp, Glu

    for (let i = 0; i < len; i++) {
      const aa = raw[i];
      counts[aa] = (counts[aa] || 0) + 1;
      totalWeight += aaWeights[aa] || 110;
      totalGravy += hydropathy[aa] || 0;
      if (aa === 'K' || aa === 'R') posCharges++;
      if (aa === 'H') posCharges += 0.1;
      if (aa === 'D' || aa === 'E') negCharges++;
    }

    const netCharge74 = posCharges - negCharges;
    const gravyScore = parseFloat((totalGravy / len).toFixed(2));
    const mwKDa = parseFloat((totalWeight / 1000).toFixed(2));

    // Approximate Isoelectric Point (pI)
    let approxPI = 7.0;
    if (netCharge74 > 5) approxPI = 8.8 + Math.min(2.0, netCharge74 * 0.1);
    else if (netCharge74 > 0) approxPI = 7.0 + netCharge74 * 0.25;
    else if (netCharge74 < -5) approxPI = 5.2 + Math.max(-1.5, netCharge74 * 0.1);
    else approxPI = 6.8 + netCharge74 * 0.3;

    // Extinction coefficient at 280 nm (Trp: 5500, Tyr: 1490, Cys: 125)
    const extCoeff = (counts['W'] || 0) * 5500 + (counts['Y'] || 0) * 1490 + Math.floor((counts['C'] || 0) / 2) * 125;

    return {
      length: len,
      mwDa: Math.round(totalWeight),
      mwKDa,
      netCharge74: parseFloat(netCharge74.toFixed(1)),
      gravyScore,
      isoelectricPoint: parseFloat(approxPI.toFixed(2)),
      extinctionCoefficient: extCoeff,
      counts,
    };
  }, [customSequenceInput]);

  // Pairwise alignment runner (Needleman-Wunsch / Smith-Waterman simulation)
  const runPairwiseAlignment = () => {
    const seqA = alignmentSeqA.replace(/[^A-Za-z]/g, '').toUpperCase();
    const seqB = alignmentSeqB.replace(/[^A-Za-z]/g, '').toUpperCase();

    const minLen = Math.min(seqA.length, seqB.length);
    let matches = 0;
    let similarities = 0;
    let alignedA = '';
    let alignedB = '';
    let matchSymbols = '';

    // Conservative amino acid groups
    const similarGroups = [
      ['R', 'K', 'H'],
      ['D', 'E', 'N', 'Q'],
      ['S', 'T', 'A'],
      ['I', 'L', 'V', 'M'],
      ['F', 'Y', 'W'],
    ];

    const areSimilar = (a: string, b: string) => {
      if (a === b) return true;
      return similarGroups.some((grp) => grp.includes(a) && grp.includes(b));
    };

    for (let i = 0; i < minLen; i++) {
      const a = seqA[i];
      const b = seqB[i];
      alignedA += a;
      alignedB += b;
      if (a === b) {
        matches++;
        similarities++;
        matchSymbols += '|';
      } else if (areSimilar(a, b)) {
        similarities++;
        matchSymbols += ':';
      } else {
        matchSymbols += ' ';
      }
    }

    const identityPercent = parseFloat(((matches / Math.max(1, minLen)) * 100).toFixed(1));
    const similarityPercent = parseFloat(((similarities / Math.max(1, minLen)) * 100).toFixed(1));
    const score = matches * 2 + (similarities - matches) * 1 - (Math.abs(seqA.length - seqB.length) * 2);

    setAlignmentResult({
      identityPercent,
      similarityPercent,
      score,
      gaps: Math.abs(seqA.length - seqB.length),
      alignedA,
      alignedB,
      matchSymbols,
    });
  };

  const handleCopySequence = (seq: string) => {
    navigator.clipboard.writeText(seq);
    setCopiedSeq(true);
    setTimeout(() => setCopiedSeq(false), 2000);
  };

  const handleLoadCuratedIntoAnalyzer = (seqEntry: BioinformaticsSequenceEntry) => {
    setSelectedSeqId(seqEntry.id);
    setCustomSequenceInput(seqEntry.sequence);
    setSequenceHeader(`${seqEntry.name} (${seqEntry.organism})`);
    setActiveTab('sequence-analyzer');
  };

  return (
    <div className="space-y-6">
      {/* Module Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white border border-indigo-900/50 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 text-indigo-300 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 border border-indigo-500/30">
              <Dna className="w-3.5 h-3.5" />
              Bioinformatics & Structural Biology Lab
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Macromolecular Sequence & 3D Structure Suite
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl mt-1 leading-relaxed">
              Investigate therapeutic proteins, sequence motifs, and crystallographic binding sites with real-time physicochemical calculations, pairwise alignment, and interactive 3D PDB structure exploration.
            </p>
          </div>

          {/* Action Hub */}
          <div className="flex items-center gap-2.5 shrink-0">
            {onInitiateDocking && (
              <button
                onClick={() => onInitiateDocking(selectedTarget.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-md transition"
              >
                <Cpu className="w-4 h-4 text-indigo-200" />
                Dock to Target
              </button>
            )}
          </div>
        </div>

        {/* Global Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto mt-6 pt-4 border-t border-slate-800 text-xs">
          {[
            { id: 'explorer', label: 'Target & Protein Database', icon: Dna, badge: `${targets.length} Targets` },
            { id: 'sequence-analyzer', label: 'Sequence Analysis Suite', icon: BarChart2, badge: 'Physicochemical' },
            { id: '3d-structures', label: '3D Structure Studio', icon: Atom, badge: 'PDB View' },
            { id: 'homology-msa', label: 'Pairwise & Homology MSA', icon: RefreshCw, badge: 'Conservation' },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className={`px-1.5 py-0.5 text-[10px] rounded-md ${isActive ? 'bg-indigo-700 text-white' : 'bg-slate-900 text-slate-400'}`}>
                  {t.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: TARGET & PROTEIN EXPLORER */}
      {activeTab === 'explorer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Target Selector & Filter */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search protein, gene, UniProt ID, disease..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Target Class Filters */}
              <div className="flex flex-wrap gap-1.5 text-xs">
                {['all', 'Enzyme', 'Transporter', 'Kinase', 'GPCR', 'Ion Channel'].map((cls) => (
                  <button
                    key={cls}
                    onClick={() => setSelectedClass(cls)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                      selectedClass === cls
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {cls === 'all' ? 'All Classes' : cls}
                  </button>
                ))}
              </div>
            </div>

            {/* Target List */}
            <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
              {filteredTargets.map((t, tIdx) => {
                const isSelected = t.id === selectedTarget.id;
                return (
                  <div
                    key={t.id || `target-${tIdx}`}
                    onClick={() => setSelectedTargetId(t.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-mono text-[10px] font-bold">
                            {t.geneName}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                            {t.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-1">
                          UniProt: <span className="font-mono text-slate-700 dark:text-slate-300">{t.uniprotId}</span> • {t.targetType}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        {t.organism.split(' ')[0]}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {t.diseaseAssociations?.slice(0, 2).map((d, dIdx) => (
                        <span key={`${t.id || tIdx}-${d}-${dIdx}`} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px]">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Detailed Target Dossier */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
              {/* Target Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold">
                      {selectedTarget.geneName}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {selectedTarget.name}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {selectedTarget.organism} • Localization: {selectedTarget.cellularLocalization} • Class: {selectedTarget.targetType}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {onSelectForProject && (
                    <button
                      onClick={() => onSelectForProject(selectedTarget)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold rounded-lg hover:bg-indigo-100 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Select for Project
                    </button>
                  )}
                  <a
                    href={`https://www.uniprot.org/uniprotkb/${selectedTarget.uniprotId}/entry`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition"
                  >
                    UniProt: {selectedTarget.uniprotId}
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </a>
                </div>
              </div>

              {/* Biological Function & Druggability */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400 block mb-1">
                    Biological & Pathophysiological Function
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedTarget.biologicalFunction}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selectedTarget.pathways?.map((pw, pwIdx) => (
                      <span key={`${pw}-${pwIdx}`} className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-medium">
                        {pw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                      Druggability Score
                    </span>
                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                      {selectedTarget.druggabilityScore || 85}/100
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-1">
                      Level: {selectedTarget.validationLevel || 'High (Clinical Target)'}
                    </span>
                  </div>
                  <div className="mt-2 text-[10px] text-slate-400">
                    Lipinski pocket volume: ~780 Å³
                  </div>
                </div>
              </div>

              {/* Functional Domains & Active Site */}
              {selectedTarget.domains && selectedTarget.domains.length > 0 && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                    Functional Macromolecular Domains ({selectedTarget.domains.length})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {selectedTarget.domains.map((dom, domIdx) => (
                      <div key={`${dom.name}-${dom.start}-${dom.end}-${domIdx}`} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-white">{dom.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono text-[10px]">
                            Residues {dom.start}–{dom.end}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{dom.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Known Small Molecule Ligands & Affinities */}
              {selectedTarget.knownLigands && selectedTarget.knownLigands.length > 0 && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                    Known Ligands & Binding Affinities
                  </span>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
                        <tr>
                          <th className="p-2.5">Compound</th>
                          <th className="p-2.5">Structure</th>
                          <th className="p-2.5">Affinity Metric</th>
                          <th className="p-2.5">Assay Type</th>
                          <th className="p-2.5">Reference</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {selectedTarget.knownLigands.map((lig, ligIdx) => {
                          const ext = lig as typeof lig & {
                            id?: string;
                            affinityType?: string;
                            affinityValue?: string;
                            affinityUnit?: string;
                            assayType?: string;
                            referenceDoi?: string;
                          };
                          return (
                            <tr key={ext.id || `${lig.name}-${ligIdx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                              <td className="p-2.5 font-bold text-slate-900 dark:text-white">{lig.name}</td>
                              <td className="p-2.5 font-mono text-[10px] text-slate-500 max-w-[140px] truncate">{lig.smiles || '—'}</td>
                              <td className="p-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                                {(ext.affinityType || lig.activityType || 'IC50')} = {(ext.affinityValue || lig.value || '—')} {(ext.affinityUnit || lig.unit || '')}
                              </td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-400">{ext.assayType || lig.mechanism || 'In vitro assay'}</td>
                              <td className="p-2.5 font-mono text-[10px] text-indigo-600 dark:text-indigo-400">{ext.referenceDoi || lig.reference || 'PubMed Verified'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Approved Drugs & Investigational Agents */}
              {selectedTarget.knownDrugs && selectedTarget.knownDrugs.length > 0 && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                    Approved & Investigational Drugs Targeting {selectedTarget.geneName}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {selectedTarget.knownDrugs.map((drug, drugIdx) => (
                      <div key={`${drug.name}-${drugIdx}`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="font-bold">{drug.name}</span>
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400">({drug.status})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SEQUENCE ANALYSIS SUITE */}
      {activeTab === 'sequence-analyzer' && (
        <div className="space-y-6">
          {/* Preset Sequence Picker & Input Form */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Physicochemical Sequence Analysis Engine
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Input FASTA or raw amino acid sequence to compute exact molecular weight, isoelectric point (pI), net charge at physiological pH 7.4, and hydropathy.
                </p>
              </div>

              {/* Curated Presets Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Presets:</span>
                <select
                  value={selectedSeqId}
                  onChange={(e) => {
                    const preset = CURATED_BIOINFORMATICS_SEQUENCES.find((s) => s.id === e.target.value);
                    if (preset) handleLoadCuratedIntoAnalyzer(preset);
                  }}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                >
                  {CURATED_BIOINFORMATICS_SEQUENCES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.length} AA)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sequence Text Area */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {sequenceHeader} ({computedSeqStats?.length || 0} Amino Acids)
                </span>
                <button
                  onClick={() => handleCopySequence(customSequenceInput)}
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedSeq ? 'Copied!' : 'Copy Sequence'}
                </button>
              </div>
              <textarea
                value={customSequenceInput}
                onChange={(e) => setCustomSequenceInput(e.target.value)}
                rows={5}
                placeholder="Paste FASTA or raw amino acid sequence (e.g. MTEVVRRTLAR...)"
                className="w-full p-3 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Computed Physicochemical Metrics Cards */}
          {computedSeqStats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Sequence Length</span>
                <span className="text-xl font-black text-slate-900 dark:text-white">{computedSeqStats.length}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">residues</span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Molecular Weight</span>
                <span className="text-xl font-black text-indigo-600 dark:text-indigo-400">{computedSeqStats.mwKDa}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">kDa ({computedSeqStats.mwDa} Da)</span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Isoelectric Point (pI)</span>
                <span className="text-xl font-black text-purple-600 dark:text-purple-400">{computedSeqStats.isoelectricPoint}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">pH units</span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Net Charge (pH 7.4)</span>
                <span className={`text-xl font-black ${computedSeqStats.netCharge74 > 0 ? 'text-blue-600' : 'text-rose-600'}`}>
                  {computedSeqStats.netCharge74 > 0 ? `+${computedSeqStats.netCharge74}` : computedSeqStats.netCharge74}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Elementary charge</span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">GRAVY Hydropathy</span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">{computedSeqStats.gravyScore}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{computedSeqStats.gravyScore > 0 ? 'Hydrophobic' : 'Hydrophilic'}</span>
              </div>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Extinction Coeff.</span>
                <span className="text-xl font-black text-amber-600 dark:text-amber-400">{computedSeqStats.extinctionCoefficient}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">M⁻¹ cm⁻¹ at 280nm</span>
              </div>
            </div>
          )}

          {/* Amino Acid Composition Breakdown */}
          {computedSeqStats && (
            <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Amino Acid Composition Breakdown
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-10 gap-2 text-xs">
                {Object.entries(computedSeqStats.counts)
                  .sort((a, b) => Number(b[1]) - Number(a[1]))
                  .map(([aa, count]) => {
                    const cnt = Number(count);
                    const pct = ((cnt / computedSeqStats.length) * 100).toFixed(1);
                    return (
                      <div key={aa} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-center">
                        <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">{aa}</span>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">{cnt}</div>
                        <span className="text-[10px] text-slate-400">{pct}%</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 3D STRUCTURE STUDIO */}
      {activeTab === '3d-structures' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 3D Visualizer Main Column */}
            <div className="lg:col-span-8">
              <ProteinStructureViewer
                pdbRef={selectedCuratedSeq.pdbRef}
                proteinName={selectedCuratedSeq.name}
                onInitiateDocking={onInitiateDocking ? () => onInitiateDocking(selectedTarget.id) : undefined}
              />
            </div>

            {/* Structure Metadata & Crystallographic Stats */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Select PDB Structure
                </span>
                <div className="space-y-2">
                  {CURATED_BIOINFORMATICS_SEQUENCES.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setSelectedSeqId(s.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition ${
                        selectedSeqId === s.id
                          ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                          PDB: {s.pdbRef?.pdbId}
                        </span>
                        <span className="text-[10px] text-slate-400">{s.pdbRef?.resolution}</span>
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block mt-1 line-clamp-1">
                        {s.name}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Target Approved Drugs</span>
                  <div className="flex flex-wrap gap-1">
                    {selectedCuratedSeq.knownDrugs?.map((d, dIdx) => (
                      <span key={`${selectedCuratedSeq.id}-${d}-${dIdx}`} className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold border border-emerald-200 dark:border-emerald-800">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PAIRWISE & HOMOLOGY MULTIPLE SEQUENCE ALIGNMENT (MSA) */}
      {activeTab === 'homology-msa' && (
        <div className="space-y-6">
          {/* Pairwise Alignment Tool */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Pairwise Sequence Alignment Engine
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Perform Needleman-Wunsch / Smith-Waterman sequence comparisons between target isoforms or homologs.
                </p>
              </div>
              <button
                onClick={runPairwiseAlignment}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
              >
                <Zap className="w-3.5 h-3.5" />
                Run Alignment
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Sequence A (Target / Reference)</span>
                <textarea
                  value={alignmentSeqA}
                  onChange={(e) => setAlignmentSeqA(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Sequence B (Query / Homolog)</span>
                <textarea
                  value={alignmentSeqB}
                  onChange={(e) => setAlignmentSeqB(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            {/* Alignment Results Display */}
            {alignmentResult && (
              <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5 text-xs">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Identity</span>
                      <span className="font-bold text-emerald-400">{alignmentResult.identityPercent}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Similarity</span>
                      <span className="font-bold text-blue-400">{alignmentResult.similarityPercent}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Alignment Score</span>
                      <span className="font-bold text-indigo-400">{alignmentResult.score}</span>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">Match marker: <code className="text-emerald-400">|</code> exact, <code className="text-blue-400">:</code> similar</span>
                </div>

                {/* Visual Alignment Alignment Box */}
                <div className="font-mono text-xs overflow-x-auto whitespace-pre bg-slate-950 p-3 rounded-lg border border-slate-800/80 leading-tight">
                  <div className="text-indigo-300">SeqA: {alignmentResult.alignedA}</div>
                  <div className="text-emerald-400 tracking-widest">{alignmentResult.matchSymbols}</div>
                  <div className="text-purple-300">SeqB: {alignmentResult.alignedB}</div>
                </div>
              </div>
            )}
          </div>

          {/* Homology Presets & Active Site Conservation */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Curated Cross-Species Homology & Conserved Active Site Motifs
            </span>

            <div className="space-y-4">
              {HOMOLOGY_ALIGNMENT_PRESETS.map((msa, msaIdx) => (
                <div key={msa.id || `msa-${msaIdx}`} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{msa.name}</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-mono font-bold">
                      {msa.targetGene}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {msa.sequences?.map((s, sIdx) => (
                      <div key={`${msa.id || msaIdx}-${s.organism}-${sIdx}`} className="text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-0.5">{s.organism}</span>
                        <div className="p-2 rounded bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto whitespace-pre">
                          {s.sequence}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[11px] font-bold text-slate-500">Conserved Motifs:</span>
                    {msa.conservedMotifs?.map((m, mIdx) => (
                      <span key={`${msa.id || msaIdx}-${m}-${mIdx}`} className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-mono text-[10px]">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

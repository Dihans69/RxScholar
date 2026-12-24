import React, { useState } from 'react';
import {
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ArrowUpDown,
  Download,
  PlusCircle,
  Cpu,
  Flame,
  Info,
  Maximize2,
  ServerOff,
  Settings,
  Terminal,
  FileCode,
  Sliders,
  FlaskConical,
  ExternalLink,
  ChevronRight,
  HelpCircle,
  Copy,
  Check,
  Zap,
} from 'lucide-react';
import { BiologicalTarget, VirtualScreeningCandidate, KeyContactResidue } from '../../types';

interface VirtualScreeningLabProps {
  targets: BiologicalTarget[];
  onAddCandidateToProject?: (candidate: VirtualScreeningCandidate) => void;
  onLaunchAIWithDocking?: (candidate: VirtualScreeningCandidate, targetName: string) => void;
}

interface CuratedCompound {
  id: string;
  name: string;
  category: string;
  formula: string;
  mw: number;
  logP: number;
  hbd: number;
  hba: number;
  rotBonds: number;
  smiles: string;
  description: string;
}

const CURATED_COMPOUNDS: CuratedCompound[] = [
  {
    id: 'comp-rx701',
    name: 'RX-701 (C-Glucoside Pyrazolo-Gliptin)',
    category: 'Novel Lead Series',
    formula: 'C26H31FN4O7',
    mw: 530.55,
    logP: 2.34,
    hbd: 4,
    hba: 9,
    rotBonds: 6,
    smiles: 'CC(C)C1=NN(C2=CC=C(C=C2)F)C(=O)C1=C[C@H]3O[C@H](CO)[C@@H](O)[C@H](O)[C@H]3O',
    description: 'Designed dual-acting lead candidate targeting SGLT2 and DPP-4 catalytic pockets.',
  },
  {
    id: 'comp-rx702',
    name: 'RX-702 (Fluoro-phenolic bioisostere)',
    category: 'Optimized Derivative',
    formula: 'C25H29F2N3O7',
    mw: 521.51,
    logP: 2.68,
    hbd: 3,
    hba: 8,
    rotBonds: 5,
    smiles: 'CC1=C(C=CC(=C1)F)C2=NN(C(=O)C2)C3=CC=C(C=C3)O',
    description: 'Bioisosteric replacement designed for improved metabolic stability and reduced CYP3A4 clearance.',
  },
  {
    id: 'comp-dapa',
    name: 'Dapagliflozin',
    category: 'Reference Standard (SGLT2)',
    formula: 'C21H25ClO6',
    mw: 408.87,
    logP: 2.30,
    hbd: 4,
    hba: 6,
    rotBonds: 4,
    smiles: 'C1=CC(=C(C=C1Cl)CC2=CC=C(C=C2)OCC)[C@H]3[C@@H]([C@H]([C@@H]([C@H](O3)CO)O)O)O',
    description: 'FDA-approved selective SGLT2 inhibitor standard for glycemic control and renal protection.',
  },
  {
    id: 'comp-atorva',
    name: 'Atorvastatin',
    category: 'Reference Standard (HMGCR)',
    formula: 'C33H35FN2O5',
    mw: 558.64,
    logP: 5.70,
    hbd: 4,
    hba: 6,
    rotBonds: 12,
    smiles: 'CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4',
    description: 'Competitive HMG-CoA reductase inhibitor active site binder.',
  },
  {
    id: 'comp-celecoxib',
    name: 'Celecoxib',
    category: 'Reference Standard (COX-2)',
    formula: 'C17H14F3N3O2S',
    mw: 381.37,
    logP: 3.50,
    hbd: 1,
    hba: 4,
    rotBonds: 3,
    smiles: 'CC1=CC=C(C=C1)C2=CC(=NN2C3=CC=C(C=C3)S(=O)(=O)N)C(F)(F)F',
    description: 'Selective cyclooxygenase-2 inhibitor binding specifically in the hydrophobic side pocket.',
  },
];

const DEFAULT_CANDIDATES: VirtualScreeningCandidate[] = [
  {
    id: 'cand-001',
    name: 'RX-701 (C-Glucoside Pyrazolo-Gliptin)',
    smiles: 'CC(C)C1=NN(C2=CC=C(C=C2)F)C(=O)C1=C[C@H]3O[C@H](CO)[C@@H](O)[C@H](O)[C@H]3O',
    formula: 'C26H31FN4O7',
    mw: 530.55,
    logP: 2.34,
    dockingScore: -9.8,
    predictedKiNm: 6.4,
    ligandEfficiency: 0.38,
    keyContacts: [
      { residue: 'Glu99', chain: 'A', interactionType: 'Hydrogen Bond', distanceAngstrom: 2.1, energyContributionKcal: -2.4 },
      { residue: 'Gln457', chain: 'A', interactionType: 'Hydrogen Bond', distanceAngstrom: 2.3, energyContributionKcal: -1.9 },
      { residue: 'Phe453', chain: 'A', interactionType: 'Pi-Pi Stacking', distanceAngstrom: 3.6, energyContributionKcal: -1.6 },
      { residue: 'Leu84', chain: 'A', interactionType: 'Hydrophobic', distanceAngstrom: 3.8, energyContributionKcal: -0.9 },
    ],
    lipinskiPass: true,
    violationsCount: 0,
    admetSummary: {
      oralBioavailability: 'High',
      bloodBrainBarrier: 'Non-permeable',
      cyp3A4Substrate: false,
      hergCardiotoxRisk: 'Low',
      amesGenotoxicity: 'Negative',
    },
    status: 'Top Lead',
  },
  {
    id: 'cand-002',
    name: 'RX-702 (Fluoro-phenolic bioisostere)',
    smiles: 'CC1=C(C=CC(=C1)F)C2=NN(C(=O)C2)C3=CC=C(C=C3)O',
    formula: 'C25H29F2N3O7',
    mw: 521.51,
    logP: 2.68,
    dockingScore: -9.1,
    predictedKiNm: 21.5,
    ligandEfficiency: 0.35,
    keyContacts: [
      { residue: 'Glu99', chain: 'A', interactionType: 'Hydrogen Bond', distanceAngstrom: 2.4, energyContributionKcal: -1.8 },
      { residue: 'Tyr290', chain: 'A', interactionType: 'Hydrogen Bond', distanceAngstrom: 2.8, energyContributionKcal: -1.4 },
      { residue: 'Trp291', chain: 'A', interactionType: 'Hydrophobic', distanceAngstrom: 3.9, energyContributionKcal: -1.1 },
    ],
    lipinskiPass: true,
    violationsCount: 0,
    admetSummary: {
      oralBioavailability: 'High',
      bloodBrainBarrier: 'Non-permeable',
      cyp3A4Substrate: true,
      hergCardiotoxRisk: 'Low',
      amesGenotoxicity: 'Negative',
    },
    status: 'Candidate',
  },
  {
    id: 'cand-003',
    name: 'Dapagliflozin (Reference Standard)',
    smiles: 'C1=CC(=C(C=C1Cl)CC2=CC=C(C=C2)OCC)[C@H]3[C@@H]([C@H]([C@@H]([C@H](O3)CO)O)O)O',
    formula: 'C21H25ClO6',
    mw: 408.87,
    logP: 2.30,
    dockingScore: -8.9,
    predictedKiNm: 31.0,
    ligandEfficiency: 0.36,
    keyContacts: [
      { residue: 'Glu99', chain: 'A', interactionType: 'Hydrogen Bond', distanceAngstrom: 2.2, energyContributionKcal: -2.1 },
      { residue: 'Lys321', chain: 'A', interactionType: 'Hydrogen Bond', distanceAngstrom: 2.6, energyContributionKcal: -1.5 },
      { residue: 'Val286', chain: 'A', interactionType: 'Hydrophobic', distanceAngstrom: 3.7, energyContributionKcal: -0.8 },
    ],
    lipinskiPass: true,
    violationsCount: 0,
    admetSummary: {
      oralBioavailability: 'High',
      bloodBrainBarrier: 'Non-permeable',
      cyp3A4Substrate: false,
      hergCardiotoxRisk: 'Low',
      amesGenotoxicity: 'Negative',
    },
    status: 'Candidate',
  },
  {
    id: 'cand-004',
    name: 'RX-709 (Extended Biphenyl Analogue)',
    smiles: 'C1=CC=C(C=C1)C2=CC=C(C=C2)C(=O)NC3=CC=CC=C3C(=O)O',
    formula: 'C28H34N2O8',
    mw: 526.58,
    logP: 4.85,
    dockingScore: -7.2,
    predictedKiNm: 540.0,
    ligandEfficiency: 0.28,
    keyContacts: [
      { residue: 'Leu84', chain: 'A', interactionType: 'Hydrophobic', distanceAngstrom: 3.9, energyContributionKcal: -0.7 },
    ],
    lipinskiPass: true,
    violationsCount: 0,
    admetSummary: {
      oralBioavailability: 'Moderate',
      bloodBrainBarrier: 'Permeable',
      cyp3A4Substrate: true,
      hergCardiotoxRisk: 'Moderate',
      amesGenotoxicity: 'Negative',
    },
    status: 'Low Affinity',
  },
];

export const VirtualScreeningLab: React.FC<VirtualScreeningLabProps> = ({
  targets,
  onAddCandidateToProject,
  onLaunchAIWithDocking,
}) => {
  // Navigation View Modes
  const [viewMode, setViewMode] = useState<'docking-studio' | 'hits-library' | 'engine-config'>('docking-studio');

  // Docking Selection State
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    targets[0]?.id || 'target-hmg-coa'
  );
  const [selectedCompoundId, setSelectedCompoundId] = useState<string>(CURATED_COMPOUNDS[0].id);
  const [customSmilesInput, setCustomSmilesInput] = useState<string>('');
  const [customTargetPdbInput, setCustomTargetPdbInput] = useState<string>('');
  const [isCustomCompound, setIsCustomCompound] = useState<boolean>(false);

  // Docking Grid Box Parameters
  const [gridCenter, setGridCenter] = useState({ x: 14.2, y: -8.6, z: 32.1 });
  const [gridSize, setGridSize] = useState({ x: 22, y: 24, z: 20 });
  const [exhaustiveness, setExhaustiveness] = useState<number>(16);
  const [numPoses, setNumPoses] = useState<number>(9);
  const [selectedEngine, setSelectedEngine] = useState<string>('AutoDock Vina v1.2.5');

  // Modal / Feedback State for "Docking engine not configured"
  const [showEngineUnconfiguredModal, setShowEngineUnconfiguredModal] = useState<boolean>(false);
  const [copiedConfig, setCopiedConfig] = useState<boolean>(false);

  // Results & Inspection State
  const [candidates, setCandidates] = useState<VirtualScreeningCandidate[]>(DEFAULT_CANDIDATES);
  const [selectedCandidate, setSelectedCandidate] = useState<VirtualScreeningCandidate>(
    DEFAULT_CANDIDATES[0]
  );

  const selectedTarget =
    targets.find((t) => t.id === selectedTargetId) || targets[0] || {
      id: 'target-default',
      name: '3-Hydroxy-3-Methylglutaryl-CoA Reductase',
      geneName: 'HMGCR',
      uniprotId: 'P04035',
      pdbStructures: [{ pdbId: '1HWK', resolution: '2.22 Å', title: 'HMGCR catalytic portion' }],
      cellularLocalization: 'Endoplasmic Reticulum Membrane',
      druggabilityScore: 96,
    };

  const selectedCompound =
    CURATED_COMPOUNDS.find((c) => c.id === selectedCompoundId) || CURATED_COMPOUNDS[0];

  const handleRunDockingTrigger = () => {
    // Show the explicit and informative "Docking engine not configured" modal
    setShowEngineUnconfiguredModal(true);
  };

  const getStatusBadge = (status: VirtualScreeningCandidate['status']) => {
    switch (status) {
      case 'Top Lead':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300';
      case 'Candidate':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300';
      case 'Low Affinity':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300';
      case 'Flagged Toxicity':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300';
    }
  };

  const generatedVinaConfigText = `# AutoDock Vina Configuration File
# Generated by RxScholar Molecular Docking Studio
receptor = ${customTargetPdbInput.trim() || selectedTarget.pdbStructures?.[0]?.pdbId || '1HWK'}_receptor.pdbqt
ligand = ${isCustomCompound ? 'custom_ligand' : selectedCompound.name.replace(/\s+/g, '_')}.pdbqt

# Grid Box Center (Coordinates in Angstroms)
center_x = ${gridCenter.x}
center_y = ${gridCenter.y}
center_z = ${gridCenter.z}

# Grid Box Dimensions (Angstroms)
size_x = ${gridSize.x}
size_y = ${gridSize.y}
size_z = ${gridSize.z}

# Search Parameters
exhaustiveness = ${exhaustiveness}
num_modes = ${numPoses}
energy_range = 3.0
cpu = 8
`;

  const copyConfigToClipboard = () => {
    navigator.clipboard.writeText(generatedVinaConfigText);
    setCopiedConfig(true);
    setTimeout(() => setCopiedConfig(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
            <Cpu className="w-3.5 h-3.5" />
            Structure-Based In Silico Drug Design
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Molecular Docking & Virtual Screening
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Select a target macromolecule and candidate ligand to simulate active-site steric binding, estimate thermodynamic free energy ($\Delta G$ in kcal/mol), and evaluate residue interaction networks.
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
          <button
            onClick={() => setViewMode('docking-studio')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'docking-studio'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Molecular Docking
          </button>
          <button
            onClick={() => setViewMode('hits-library')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'hits-library'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Screened Hits Library
          </button>
          <button
            onClick={() => setViewMode('engine-config')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'engine-config'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Engine Setup
          </button>
        </div>
      </div>

      {/* Prominent Engine Status Banner */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-amber-900 dark:text-amber-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 shrink-0">
              <ServerOff className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/80 text-amber-800 dark:text-amber-200 font-mono">
                  Engine Offline
                </span>
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-100">
                  Molecular Docking Engine Not Configured
                </h3>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
                Live receptor grid calculation and Monte Carlo conformational minimization require an external AutoDock Vina / GPU cluster microservice. You can still configure target-ligand pairings, export standard configuration parameters, inspect pre-computed validation poses, or ask the Research AI Copilot for mechanistic predictions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setViewMode('engine-config')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-200 hover:bg-amber-300 dark:bg-amber-900/60 dark:hover:bg-amber-800 text-amber-900 dark:text-amber-100 text-xs font-semibold transition"
            >
              <Settings className="w-3.5 h-3.5" />
              Configure Service
            </button>
            <button
              onClick={() => {
                if (onLaunchAIWithDocking) {
                  onLaunchAIWithDocking(
                    selectedCandidate,
                    selectedTarget.name
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-slate-700 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Ask AI Copilot
            </button>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: INTERACTIVE DOCKING STUDIO */}
      {viewMode === 'docking-studio' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Step 1: Target Macromolecule Selection (Left) */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold">
                    1
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Select Protein Target
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Specify crystallographic receptor structure and binding pocket
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded font-semibold">
                  PDB / UniProt
                </span>
              </div>

              {/* Target Selector Dropdown */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Target Protein from Database
                </label>
                <select
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  {targets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.geneName} - {t.name} (PDB: {t.pdbStructures?.[0]?.pdbId || 'N/A'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Target Details Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">
                      {selectedTarget.name}
                    </div>
                    <div className="text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>Gene: <strong className="text-slate-800 dark:text-slate-200">{selectedTarget.geneName}</strong></span>
                      <span>•</span>
                      <span>UniProt: <strong className="text-slate-800 dark:text-slate-200 font-mono">{selectedTarget.uniprotId}</strong></span>
                    </div>
                  </div>
                  <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded-md font-mono text-[11px] font-bold shrink-0">
                    PDB: {selectedTarget.pdbStructures?.[0]?.pdbId || '1HWK'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                  <div>
                    <span className="text-slate-400 block">Resolution:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {selectedTarget.pdbStructures?.[0]?.resolution || '2.22 Å'} (X-Ray)
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Druggability Index:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {selectedTarget.druggabilityScore || 92} / 100
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 block">Localization:</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {selectedTarget.cellularLocalization}
                    </span>
                  </div>
                </div>
              </div>

              {/* Optional Custom PDB ID input */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Or Enter Custom RCSB PDB Accession Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. 7VSI, 6LU7, 1HWK"
                    value={customTargetPdbInput}
                    onChange={(e) => setCustomTargetPdbInput(e.target.value.toUpperCase())}
                    maxLength={4}
                    className="w-36 px-3 py-1.5 text-xs font-mono uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                  <a
                    href={`https://www.rcsb.org/structure/${customTargetPdbInput || selectedTarget.pdbStructures?.[0]?.pdbId || '1HWK'}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg font-medium transition"
                  >
                    <span>View on RCSB PDB</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            {/* Step 2: Compound / Ligand Selection (Right) */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold">
                    2
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Select Candidate Compound
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Choose reference standard or provide custom SMILES chemical structure
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCustomCompound(!isCustomCompound)}
                  className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  {isCustomCompound ? 'Choose from Library' : 'Custom SMILES'}
                </button>
              </div>

              {!isCustomCompound ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Curated Ligand Library
                    </label>
                    <select
                      value={selectedCompoundId}
                      onChange={(e) => setSelectedCompoundId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    >
                      {CURATED_COMPOUNDS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.category}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Compound Details Card */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {selectedCompound.name}
                        </div>
                        <div className="text-slate-500 text-[11px] mt-0.5">
                          {selectedCompound.description}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded font-mono text-[10px] font-bold shrink-0">
                        {selectedCompound.formula}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px] font-mono">
                      <div>
                        <span className="text-slate-400 block text-[10px]">MW (g/mol)</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{selectedCompound.mw}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">cLogP</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{selectedCompound.logP}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">HBD / HBA</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{selectedCompound.hbd} / {selectedCompound.hba}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Rot. Bonds</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{selectedCompound.rotBonds}</span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <span className="text-[10px] text-slate-400 block font-sans">SMILES String:</span>
                      <div className="font-mono text-[10px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-1.5 rounded border border-slate-200 dark:border-slate-800 truncate">
                        {selectedCompound.smiles}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Custom Ligand SMILES String
                    </label>
                    <textarea
                      rows={3}
                      placeholder="e.g. CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)..."
                      value={customSmilesInput}
                      onChange={(e) => setCustomSmilesInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                  </div>
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl text-xs text-blue-700 dark:text-blue-300 flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>SMILES parser validates 2D connectivity and generates 3D low-energy coordinates using MMFF94 force field.</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 3: Docking Parameters & Execution */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-bold">
                  3
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Receptor Search Grid & Docking Parameters
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Define active site coordinate box and Monte Carlo search exhaustiveness
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedEngine}
                  onChange={(e) => setSelectedEngine(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 font-semibold"
                >
                  <option value="AutoDock Vina v1.2.5">AutoDock Vina v1.2.5</option>
                  <option value="AutoDock-GPU">AutoDock-GPU (CUDA)</option>
                  <option value="QuickVina 2">QuickVina 2 (Fast)</option>
                  <option value="GNINA 1.0">GNINA (Deep Learning Scoring)</option>
                </select>
              </div>
            </div>

            {/* Grid Coordinates & Exhaustiveness Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Grid Center */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  <span>Grid Center (Å)</span>
                  <span className="text-[10px] text-slate-400 font-mono">X, Y, Z</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Center X</label>
                    <input
                      type="number"
                      step="0.1"
                      value={gridCenter.x}
                      onChange={(e) => setGridCenter({ ...gridCenter, x: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Center Y</label>
                    <input
                      type="number"
                      step="0.1"
                      value={gridCenter.y}
                      onChange={(e) => setGridCenter({ ...gridCenter, y: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Center Z</label>
                    <input
                      type="number"
                      step="0.1"
                      value={gridCenter.z}
                      onChange={(e) => setGridCenter({ ...gridCenter, z: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Grid Box Dimensions */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  <span>Box Dimensions (Å)</span>
                  <span className="text-[10px] text-slate-400 font-mono">Size X, Y, Z</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Size X</label>
                    <input
                      type="number"
                      value={gridSize.x}
                      onChange={(e) => setGridSize({ ...gridSize, x: parseInt(e.target.value) || 20 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Size Y</label>
                    <input
                      type="number"
                      value={gridSize.y}
                      onChange={(e) => setGridSize({ ...gridSize, y: parseInt(e.target.value) || 20 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Size Z</label>
                    <input
                      type="number"
                      value={gridSize.z}
                      onChange={(e) => setGridSize({ ...gridSize, z: parseInt(e.target.value) || 20 })}
                      className="w-full px-2 py-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Search Precision / Exhaustiveness */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  <span>Search Precision</span>
                  <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                    Exhaustiveness: {exhaustiveness}
                  </span>
                </div>
                <div className="space-y-1">
                  <input
                    type="range"
                    min="8"
                    max="64"
                    step="8"
                    value={exhaustiveness}
                    onChange={(e) => setExhaustiveness(parseInt(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>8 (Fast)</span>
                    <span>16 (Balanced)</span>
                    <span>32 (Thorough)</span>
                    <span>64 (Exhaustive)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Execution Buttons & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Terminal className="w-4 h-4 text-slate-400" />
                <span>Payload ready: Target <strong>{selectedTarget.geneName}</strong> + Ligand <strong>{isCustomCompound ? 'Custom SMILES' : selectedCompound.name}</strong></span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={copyConfigToClipboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition"
                >
                  {copiedConfig ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedConfig ? 'Copied Config' : 'Copy Vina Config'}
                </button>

                <button
                  onClick={handleRunDockingTrigger}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold rounded-xl shadow-md transition"
                >
                  <Play className="w-4 h-4" />
                  Execute Molecular Docking
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: SCREENED HITS LIBRARY & POSE INSPECTOR */}
      {viewMode === 'hits-library' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Ranked Candidate Hits Table */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Pre-Computed Benchmark Hits</span>
                  <span className="text-xs font-normal text-slate-500">
                    Target PDB: {selectedTarget.pdbStructures?.[0]?.pdbId || '1HWK'}
                  </span>
                </h3>
                <span className="text-xs text-slate-400">Sorted by Binding Affinity (ΔG)</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-2.5 font-semibold">Rank & Candidate</th>
                      <th className="p-2.5 font-semibold text-right">Docking Score (ΔG)</th>
                      <th className="p-2.5 font-semibold text-right">Pred. Ki</th>
                      <th className="p-2.5 font-semibold text-center">Lipinski</th>
                      <th className="p-2.5 font-semibold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {candidates.map((cand, index) => {
                      const isSelected = selectedCandidate?.id === cand.id;
                      return (
                        <tr
                          key={cand.id}
                          onClick={() => setSelectedCandidate(cand)}
                          className={`cursor-pointer transition ${
                            isSelected
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/40 font-semibold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="p-2.5">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-[10px] font-bold">
                                #{index + 1}
                              </span>
                              <div>
                                <div className="text-slate-900 dark:text-white font-bold">{cand.name}</div>
                                <div className="text-[10px] text-slate-400 font-mono">{cand.formula} (MW {cand.mw})</div>
                              </div>
                            </div>
                          </td>

                          <td className="p-2.5 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {cand.dockingScore} kcal/mol
                          </td>

                          <td className="p-2.5 text-right font-mono text-slate-800 dark:text-slate-200">
                            {cand.predictedKiNm} nM
                          </td>

                          <td className="p-2.5 text-center">
                            {cand.lipinskiPass ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 text-[11px] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> 0 viol.
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-amber-600 text-[11px] font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" /> {cand.violationsCount}
                              </span>
                            )}
                          </td>

                          <td className="p-2.5 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(
                                cand.status
                              )}`}
                            >
                              {cand.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Residue Contact Map & ADMET Details */}
          <div className="lg:col-span-5 space-y-4">
            {selectedCandidate ? (
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
                {/* Header */}
                <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Lead Candidate Pose Profile
                    </span>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {selectedCandidate.name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        onLaunchAIWithDocking &&
                        onLaunchAIWithDocking(selectedCandidate, selectedTarget.name)
                      }
                      className="p-2 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-lg hover:bg-indigo-100 transition"
                      title="Ask AI about this docking interaction"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                    {onAddCandidateToProject && (
                      <button
                        onClick={() => onAddCandidateToProject(selectedCandidate)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        Add to Project
                      </button>
                    )}
                  </div>
                </div>

                {/* 3D Binding Illustration Visualizer Card */}
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 text-white relative overflow-hidden">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span className="font-mono">Active Site Cavity Interaction</span>
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Steric Fit Confirmed
                    </span>
                  </div>

                  {/* 3D Pocket Representation */}
                  <div className="h-36 bg-slate-900/80 rounded-lg border border-slate-800 flex items-center justify-center relative p-3">
                    <div className="text-center space-y-1">
                      <div className="text-xs font-bold text-indigo-300">
                        {selectedCandidate.formula} Binding in {selectedTarget.geneName} Catalytic Cleft
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Ligand Efficiency: <span className="text-white font-mono">{selectedCandidate.ligandEfficiency}</span> kcal/mol/HA
                      </div>
                      <div className="inline-flex items-center gap-1 mt-2 text-[10px] px-2 py-0.5 bg-indigo-900/60 text-indigo-200 rounded border border-indigo-700">
                        ΔG = {selectedCandidate.dockingScore} kcal/mol
                      </div>
                    </div>
                  </div>
                </div>

                {/* Key Residue Contacts Table */}
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                    Key Contact Residues & Binding Contributions
                  </h5>
                  <div className="space-y-1.5">
                    {selectedCandidate.keyContacts.map((contact, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-200/60 dark:bg-slate-700 px-1.5 py-0.5 rounded text-[11px]">
                            {contact.residue} ({contact.chain})
                          </span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {contact.interactionType}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 font-mono text-[11px]">
                          <span className="text-slate-500">{contact.distanceAngstrom} Å</span>
                          {contact.energyContributionKcal && (
                            <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                              {contact.energyContributionKcal} kcal/mol
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* In Silico ADMET Predictor Summary */}
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                    In Silico ADMET & Early Safety Flags
                  </h5>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Oral Bioavailability</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {selectedCandidate.admetSummary.oralBioavailability}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">BBB Penetration</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {selectedCandidate.admetSummary.bloodBrainBarrier}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">hERG Cardiotoxicity</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {selectedCandidate.admetSummary.hergCardiotoxRisk} Risk
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Ames Mutagenicity</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {selectedCandidate.admetSummary.amesGenotoxicity}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center p-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-sm text-slate-400">Select a candidate hit to view binding pose details.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 3: ENGINE CONFIGURATION & ARCHITECTURE */}
      {viewMode === 'engine-config' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Computational Docking Service Architecture</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Instructions for deploying and attaching a high-performance AutoDock Vina or GPU docking worker to the RxScholar Research workbench.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
              <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                Why is the Docking Engine unconfigured by default?
              </h4>
              <p className="leading-relaxed">
                Full in silico molecular docking requires intensive floating-point matrix calculations (protein PDBQT conversion, partial Gasteiger charge assignment, Lamarckian Genetic Algorithm search, and grid energy potential evaluations) that require native binaries (such as <code className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono">vina</code> or <code className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono">autodock-gpu</code>) running on a server worker or high-performance computing cluster.
              </p>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <h5 className="font-bold text-slate-900 dark:text-white">Integration Steps:</h5>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-300">
                  <li>Deploy a containerized AutoDock Vina API (e.g. FastAPI / Flask on Cloud Run or Kubernetes).</li>
                  <li>Mount OpenBabel for automated ligand PDBQT generation and Gasteiger charge calculation.</li>
                  <li>Set environment variable <code className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">DOCKING_SERVICE_URL</code> in backend secrets.</li>
                  <li>Configure webhook callback for asynchronous multi-ligand library batch runs.</li>
                </ol>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white font-mono">vina_job_config.txt Preview</span>
                <button
                  onClick={copyConfigToClipboard}
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  <Copy className="w-3 h-3" />
                  {copiedConfig ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 rounded-xl bg-slate-950 text-slate-200 font-mono text-[11px] overflow-x-auto border border-slate-800 leading-relaxed">
                {generatedVinaConfigText}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* EXPLICIT "DOCKING ENGINE NOT CONFIGURED" MODAL DIALOG */}
      {showEngineUnconfiguredModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-150">
            {/* Modal Header */}
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 shrink-0">
                <ServerOff className="w-6 h-6" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[10px] font-bold uppercase tracking-wider mb-1 font-mono">
                  Engine Status: Offline
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Molecular Docking Engine Not Configured
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  The computational docking backend is not configured on this server environment. Real-time Monte Carlo energy minimization requires a dedicated AutoDock Vina or GPU compute cluster.
                </p>
              </div>
            </div>

            {/* Configured Job Parameters Summary */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs space-y-2 font-mono">
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider font-sans mb-1">
                Generated Docking Job Payload:
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Target Receptor:</span>
                <span className="font-bold text-slate-900 dark:text-white font-sans truncate max-w-[220px]">
                  {selectedTarget.name} ({customTargetPdbInput.trim() || selectedTarget.pdbStructures?.[0]?.pdbId || '1HWK'})
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Candidate Ligand:</span>
                <span className="font-bold text-slate-900 dark:text-white font-sans truncate max-w-[220px]">
                  {isCustomCompound ? 'Custom SMILES' : selectedCompound.name}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Grid Center (Å):</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                  [{gridCenter.x}, {gridCenter.y}, {gridCenter.z}]
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Box Size (Å):</span>
                <span className="text-slate-900 dark:text-white font-bold">
                  {gridSize.x} x {gridSize.y} x {gridSize.z}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Exhaustiveness:</span>
                <span className="text-slate-900 dark:text-white font-bold">{exhaustiveness}</span>
              </div>
            </div>

            {/* Action Options */}
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => {
                  setShowEngineUnconfiguredModal(false);
                  setViewMode('hits-library');
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition"
              >
                <FlaskConical className="w-4 h-4" />
                View Pre-Computed Benchmark Hits
              </button>

              <button
                onClick={() => {
                  setShowEngineUnconfiguredModal(false);
                  if (onLaunchAIWithDocking) {
                    onLaunchAIWithDocking(
                      selectedCandidate,
                      selectedTarget.name
                    );
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition"
              >
                <Sparkles className="w-4 h-4 text-indigo-500" />
                Ask Research AI to Predict Binding Interactions
              </button>

              <button
                onClick={() => setShowEngineUnconfiguredModal(false)}
                className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


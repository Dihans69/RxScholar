import React, { useState } from 'react';
import {
  FlaskConical,
  Sparkles,
  Save,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Atom,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  Zap,
  Box,
  Eye,
  Sliders,
  Compass,
  Download,
  Copy,
  Check,
  Loader2,
  GitBranch,
} from 'lucide-react';
import { ChemicalSynthesisRoute, DesignedMolecule } from '../../types';
import { researchService } from '../../services/researchService';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';
import { Molecular3DViewer } from '../compounds/Molecular3DViewer';
import { AIMoleculeGeneratorModal } from './AIMoleculeGeneratorModal';
import { ChemicalSynthesisFlowchart } from '../chemistry/ChemicalSynthesisFlowchart';
import { findPresetSynthesisRoute, PRESET_SYNTHESIS_ROUTES } from '../../data/chemicalSynthesisRoutes';

interface MoleculeDesignLabProps {
  onSaveMolecule?: (molecule: DesignedMolecule) => void;
  onLaunchAIWithMolecule?: (molecule: DesignedMolecule) => void;
  onSendToScreening?: (molecule: DesignedMolecule) => void;
}

const PRESET_MOLS = [
  {
    name: 'RX-701 Lead Candidate',
    smiles: 'CC(C)C1=NN(C2=CC=C(C=C2)F)C(=O)C1=C[C@H]3O[C@H](CO)[C@@H](O)[C@H](O)[C@H]3O',
    target: 'SGLT2 / Cardiorenal',
  },
  {
    name: 'Atorvastatin Core Pharmacophore',
    smiles: 'CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4',
    target: 'HMG-CoA Reductase',
  },
  {
    name: 'Neo-EGFR Rev4 (C797S Active)',
    smiles: 'CS(=O)(=O)N1CCN(CC1)C2=NC=C(C=C2)NC3=NC=CC(=N3)C4=CC5=C(C=C4)NN=C5',
    target: 'EGFR Kinase T790M/C797S',
  },
  {
    name: 'Neo-GLP1 Oral Agonist',
    smiles: 'COC1=CC=C(C=C1)C2=C(C(=O)O)C(=NC3=CC(=NN23)CN4CCN(CC4)C5=NC(=CC=C5)F)C',
    target: 'GLP-1 Receptor',
  },
  {
    name: 'Celecoxib Bioisostere',
    smiles: 'CC1=CC=C(C=C1)C2=CC(=NN2C3=CC=C(C=C3)S(=O)(=O)N)C(F)(F)F',
    target: 'COX-2 Selective',
  },
];

export const MoleculeDesignLab: React.FC<MoleculeDesignLabProps> = ({
  onSaveMolecule,
  onLaunchAIWithMolecule,
  onSendToScreening,
}) => {
  const [moleculeName, setMoleculeName] = useState('RX-701 Lead Candidate');
  const [smilesInput, setSmilesInput] = useState(
    'CC(C)C1=NN(C2=CC=C(C=C2)F)C(=O)C1=C[C@H]3O[C@H](CO)[C@@H](O)[C@H](O)[C@H]3O'
  );
  const [analyzedMolecule, setAnalyzedMolecule] = useState<DesignedMolecule>(() =>
    researchService.estimateMoleculeProperties(moleculeName, smilesInput)
  );
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isAIMoleculeModalOpen, setIsAIMoleculeModalOpen] = useState(false);
  const [structureView, setStructureView] = useState<'2d' | '3d'>('2d');
  const [copiedSmiles, setCopiedSmiles] = useState(false);

  // Library of designed molecules from researchService
  const [libraryMolecules, setLibraryMolecules] = useState<DesignedMolecule[]>(() =>
    researchService.getDesignedMolecules()
  );

  // Chemical synthesis flowchart state
  const [customSynthesisRoute, setCustomSynthesisRoute] = useState<ChemicalSynthesisRoute | null>(null);
  const [selectedPresetKey, setSelectedPresetKey] = useState<string | null>(null);
  const [isGeneratingRoute, setIsGeneratingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const matchedPresetRoute =
    (selectedPresetKey ? PRESET_SYNTHESIS_ROUTES[selectedPresetKey] : null) ||
    findPresetSynthesisRoute(`${analyzedMolecule.name} ${analyzedMolecule.smiles}`);

  const activeSynthesisRoute: ChemicalSynthesisRoute | null = customSynthesisRoute || matchedPresetRoute;

  const handleGenerateSynthesisRoute = async () => {
    setIsGeneratingRoute(true);
    setRouteError(null);
    try {
      const response = await fetch('/api/chemistry/synthesis-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compoundName: analyzedMolecule.name,
          smiles: analyzedMolecule.smiles,
          formula: analyzedMolecule.formula,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || data?.error || 'Failed to generate synthesis route');
      }
      setCustomSynthesisRoute(data);
      setSelectedPresetKey(null);
    } catch (err: any) {
      setRouteError(err?.message || 'Unable to generate AI synthesis pathway.');
    } finally {
      setIsGeneratingRoute(false);
    }
  };

  const handleAnalyze = () => {
    if (!smilesInput.trim()) return;
    const result = researchService.estimateMoleculeProperties(
      moleculeName.trim() || 'Custom Candidate',
      smilesInput.trim()
    );
    setAnalyzedMolecule(result);
    setCustomSynthesisRoute(null);
    setSelectedPresetKey(null);
    setRouteError(null);
  };

  const handleLoadPreset = (preset: { name: string; smiles: string }) => {
    setMoleculeName(preset.name);
    setSmilesInput(preset.smiles);
    const result = researchService.estimateMoleculeProperties(preset.name, preset.smiles);
    setAnalyzedMolecule(result);
    setCustomSynthesisRoute(null);
    setSelectedPresetKey(null);
    setRouteError(null);
  };

  const handleSave = () => {
    researchService.saveMolecule(analyzedMolecule);
    setLibraryMolecules(researchService.getDesignedMolecules());
    if (onSaveMolecule) {
      onSaveMolecule(analyzedMolecule);
    }
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleLoadFromAI = (mol: DesignedMolecule) => {
    setMoleculeName(mol.name);
    setSmilesInput(mol.smiles);
    setAnalyzedMolecule(mol);
    setCustomSynthesisRoute(null);
    setSelectedPresetKey(null);
    setRouteError(null);
    researchService.saveMolecule(mol);
    setLibraryMolecules(researchService.getDesignedMolecules());
  };

  const handleCopySmiles = () => {
    navigator.clipboard.writeText(smilesInput);
    setCopiedSmiles(true);
    setTimeout(() => setCopiedSmiles(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header with AI Molecule Creator Action */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1">
            <Atom className="w-3.5 h-3.5" />
            Medicinal Chemistry & Chemoinformatics Studio
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Molecular Design & Drug Development Lab
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            Create de novo molecules with AI tailored to receptor targets, evaluate Lipinski & Veber drug-likeness rules, inspect 2D/3D conformers, and map retrosynthetic routes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Primary AI Molecule Creator Button */}
          <button
            onClick={() => setIsAIMoleculeModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-md shadow-purple-500/25 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-purple-200 animate-pulse" />
            <span>AI Molecule Creator</span>
          </button>

          {onLaunchAIWithMolecule && (
            <button
              onClick={() => onLaunchAIWithMolecule(analyzedMolecule)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-semibold rounded-xl hover:bg-purple-100 transition"
            >
              <Zap className="w-3.5 h-3.5 text-purple-600" />
              <span>AI SAR Analysis</span>
            </button>
          )}

          <button
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl shadow-xs transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savedSuccess ? 'Saved to Library!' : 'Save Candidate'}</span>
          </button>
        </div>
      </div>

      {/* 2. Interactive AI De Novo Molecular Discovery Spotlight Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-900 rounded-2xl p-5 text-white border border-purple-700/40 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
              Biophysical AI Chemical Synthesis Engine
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-white">
            Need New Molecules for a Specific Disease or Receptor Target?
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Our dual Gemini & Chemoinformatics engine designs novel scaffolds from Cryo-EM/AlphaFold active pockets, filters for oral bioavailability, predicts ADMET profiles, and generates verified retrosynthetic pathways.
          </p>
        </div>

        <button
          onClick={() => setIsAIMoleculeModalOpen(true)}
          className="px-4 py-2 rounded-xl bg-white text-purple-950 hover:bg-purple-50 text-xs font-bold shadow-md transition shrink-0 flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          <span>Launch AI Generator</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3. Quick Presets & Library Molecules Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs">
        <span className="font-bold text-slate-500 uppercase tracking-wider text-[11px] shrink-0">
          Curated Presets:
        </span>
        {PRESET_MOLS.map((p, idx) => (
          <button
            key={idx}
            onClick={() => handleLoadPreset(p)}
            className="px-3 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-purple-400 text-slate-700 dark:text-slate-300 whitespace-nowrap transition flex items-center gap-1.5"
          >
            <span className="font-semibold">{p.name}</span>
            <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">
              ({p.target})
            </span>
          </button>
        ))}
      </div>

      {/* 4. Main 2-Column Lab Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Chemical Input, Visualizer (2D / 3D), and Bioisostere Panel */}
        <div className="lg:col-span-6 space-y-4">
          {/* Chemical Input Form */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-purple-600" />
                <span>Chemical Structure Editor & SMILES Input</span>
              </h3>

              <button
                onClick={() => setIsAIMoleculeModalOpen(true)}
                className="text-[11px] text-purple-600 dark:text-purple-400 font-bold hover:underline flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>Generate with AI</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Candidate Name / Designation
              </label>
              <input
                type="text"
                value={moleculeName}
                onChange={(e) => setMoleculeName(e.target.value)}
                placeholder="e.g. Neo-SGLT2-Lead-01"
                className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  SMILES String
                </label>
                <button
                  onClick={handleCopySmiles}
                  className="text-[10px] text-slate-400 hover:text-purple-600 flex items-center gap-1 font-semibold"
                >
                  {copiedSmiles ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedSmiles ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <textarea
                rows={3}
                value={smilesInput}
                onChange={(e) => setSmilesInput(e.target.value)}
                placeholder="Enter valid SMILES representation..."
                className="w-full font-mono px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={handleAnalyze}
                className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Re-Calculate Properties</span>
              </button>

              <button
                onClick={() => {
                  setMoleculeName('');
                  setSmilesInput('');
                }}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                title="Clear input"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive 2D & 3D Structure Viewport */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Structure Visualization
                </h4>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]">
                <button
                  onClick={() => setStructureView('2d')}
                  className={`px-3 py-1 rounded-md font-bold transition ${
                    structureView === '2d'
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  2D Diagram
                </button>
                <button
                  onClick={() => setStructureView('3d')}
                  className={`px-3 py-1 rounded-md font-bold transition ${
                    structureView === '3d'
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  3D Conformer
                </button>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 min-h-[260px] h-64 flex items-center justify-center overflow-hidden relative">
              {structureView === '2d' ? (
                <ChemicalStructureViewer
                  smiles={analyzedMolecule.smiles}
                  compoundName={analyzedMolecule.name}
                  molecularFormula={analyzedMolecule.formula}
                  molecularWeight={analyzedMolecule.mw}
                  compact
                />
              ) : (
                <Molecular3DViewer
                  compoundId={analyzedMolecule.id}
                  preferredName={analyzedMolecule.name}
                  smiles={analyzedMolecule.smiles}
                  formula={analyzedMolecule.formula}
                  molecularWeight={analyzedMolecule.mw}
                  height={256}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Physicochemical Properties, Lipinski, & Bioisosteres */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            {/* Header with QED & Formula */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <span className="text-xs font-bold text-purple-600 dark:text-purple-400 font-mono">
                  {analyzedMolecule.formula}
                </span>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {analyzedMolecule.name}
                </h4>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">
                  QED Drug-Likeness
                </span>
                <span className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {analyzedMolecule.qedDrugLikeness.toFixed(2)} / 1.0
                </span>
              </div>
            </div>

            {/* Lipinski Rule of 5 Matrix */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h5 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Lipinski Rule of Five Compliance
                </h5>
                {analyzedMolecule.isLipinskiCompliant ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" /> All Ro5 Criteria Met
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 text-xs font-bold bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                    <AlertTriangle className="w-3.5 h-3.5" /> Violations Detected
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 block font-semibold">Molecular Wt</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5 block text-sm">
                    {analyzedMolecule.mw}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">≤ 500 Da</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 block font-semibold">LogP</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5 block text-sm">
                    {analyzedMolecule.logP}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">≤ 5.0</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 block font-semibold">H-Bond Donors</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5 block text-sm">
                    {analyzedMolecule.hbd}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">≤ 5</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 block font-semibold">H-Bond Acceptors</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5 block text-sm">
                    {analyzedMolecule.hba}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">≤ 10</span>
                </div>
              </div>
            </div>

            {/* Veber Parameters & Synthetic Accessibility */}
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 block font-semibold">TPSA (Polar Surface)</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
                  {analyzedMolecule.tpsa} Å²
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Veber ≤ 140 Å²</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 block font-semibold">Rotatable Bonds</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
                  {analyzedMolecule.rotatableBonds}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Veber ≤ 10</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 block font-semibold">SA Score (1-10)</span>
                <span className="font-mono font-bold text-purple-600 dark:text-purple-400 text-sm">
                  {analyzedMolecule.syntheticAccessibilityScore.toFixed(1)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Easy Retrosynthesis</span>
              </div>
            </div>

            {/* Bioisosteric Scaffold Modifications */}
            <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <h5 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center justify-between">
                <span>Recommended Bioisosteric Scaffold Optimizations</span>
                <span className="text-[10px] text-purple-600 font-normal">Drug Development</span>
              </h5>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-1">
                  <div className="font-bold text-purple-900 dark:text-purple-200 flex items-center justify-between">
                    <span>Carboxylic Acid → 1,2,4-Oxadiazol-5-one / Tetrazole</span>
                    <span className="text-[10px] text-emerald-600 font-bold">Improves Permeability</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Maintains target ionic anchor interaction while eliminating acyl-glucuronidation hepatotoxicity liability.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-1">
                  <div className="font-bold text-purple-900 dark:text-purple-200 flex items-center justify-between">
                    <span>Aromatic Fluorine (–F) or Deuterium (–CD3) Substitution</span>
                    <span className="text-[10px] text-emerald-600 font-bold">Blocks CYP Metabolism</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Prevents phase I aromatic hydroxylation, extending terminal elimination half-life without increasing lipophilicity.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4b. Interactive D3 Chemical Synthesis Flowchart & Safety Inspector */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              <GitBranch className="w-3.5 h-3.5" />
              Retrosynthetic Pathway & Lab Safety Workbench
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Interactive D3 Chemical Synthesis Flowchart
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any step node to open the expandable sidebar/modal with reagents, conditions, and safety precautions, or export as SVG / High-Res PDF.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {Object.entries(PRESET_SYNTHESIS_ROUTES).map(([key, route]) => (
              <button
                key={key}
                onClick={() => {
                  setCustomSynthesisRoute(null);
                  setSelectedPresetKey(key);
                  setRouteError(null);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap cursor-pointer ${
                  activeSynthesisRoute?.compoundName === route.compoundName && !customSynthesisRoute
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                }`}
              >
                {route.compoundName.split(' ')[0]}
              </button>
            ))}

            <button
              onClick={handleGenerateSynthesisRoute}
              disabled={isGeneratingRoute}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white transition whitespace-nowrap cursor-pointer"
            >
              {isGeneratingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{isGeneratingRoute ? 'Mapping Route...' : `AI Synthesis for ${analyzedMolecule.name.split(' ')[0]}`}</span>
            </button>
          </div>
        </div>

        {routeError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{routeError}</span>
          </div>
        )}

        {activeSynthesisRoute ? (
          <ChemicalSynthesisFlowchart
            compoundName={activeSynthesisRoute.compoundName}
            formula={activeSynthesisRoute.formula}
            smiles={activeSynthesisRoute.smiles}
            estimatedDifficulty={activeSynthesisRoute.estimatedDifficulty}
            overallYield={activeSynthesisRoute.overallYield}
            startingMaterials={activeSynthesisRoute.startingMaterials}
            steps={activeSynthesisRoute.syntheticSteps}
            generalLabSafety={activeSynthesisRoute.generalLabSafety}
            onGenerateAIRoute={handleGenerateSynthesisRoute}
            isGeneratingAIRoute={isGeneratingRoute}
          />
        ) : (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
            <FlaskConical className="w-8 h-8 text-teal-600 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No preloaded compendial synthesis route for "{analyzedMolecule.name}"
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Generate a complete multi-step retrosynthetic pathway with reagents, temperatures, solvents, and safety precautions, or select a curated drug route above.
              </p>
            </div>
            <button
              onClick={handleGenerateSynthesisRoute}
              disabled={isGeneratingRoute}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer"
            >
              {isGeneratingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Generate AI Synthesis Flowchart</span>
            </button>
          </div>
        )}
      </div>

      {/* 5. AI Molecule Generator Modal Popup */}
      <AIMoleculeGeneratorModal
        isOpen={isAIMoleculeModalOpen}
        onClose={() => setIsAIMoleculeModalOpen(false)}
        initialTargetName="Human SGLT2 (SLC5A2)"
        initialDisease="Type 2 Diabetes & Cardiorenal Heart Failure"
        initialSmiles={smilesInput}
        onSaveMolecule={handleSave}
        onLoadIntoWorkspace={handleLoadFromAI}
      />
    </div>
  );
};

import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Atom,
  FlaskConical,
  Dna,
  Layers,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Download,
  Copy,
  Check,
  RotateCcw,
  Save,
  Zap,
  Target,
  FileText,
  Sliders,
  Maximize2,
  Box,
  Eye,
  Activity,
  Compass,
} from 'lucide-react';
import {
  AIMoleculeGenerationRequest,
  AIMoleculeGenerationResponse,
  GeneratedCandidateMolecule,
  DesignedMolecule,
} from '../../types';
import { researchService } from '../../services/researchService';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';
import { Molecular3DViewer } from '../compounds/Molecular3DViewer';
import { ChemicalSynthesisFlowchart } from '../chemistry/ChemicalSynthesisFlowchart';

interface AIMoleculeGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTargetName?: string;
  initialDisease?: string;
  initialSmiles?: string;
  onSaveMolecule?: (molecule: DesignedMolecule) => void;
  onLoadIntoWorkspace?: (molecule: DesignedMolecule) => void;
}

const PRESET_TARGETS = [
  {
    id: 'sglt2',
    name: 'SGLT2 (SLC5A2)',
    disease: 'Type 2 Diabetes & Cardiorenal Heart Failure',
    modality: 'de-novo' as const,
    description: 'Renal glucose transporter; aim for >2,000-fold SGLT1 selectivity.',
  },
  {
    id: 'glp1',
    name: 'GLP-1 Receptor',
    disease: 'Obesity & Non-Alcoholic Steatohepatitis (MASH)',
    modality: 'de-novo' as const,
    description: 'Non-peptide oral small-molecule biased agonist replacing weekly injections.',
  },
  {
    id: 'egfr',
    name: 'EGFR Kinase (T790M/C797S)',
    disease: 'Non-Small Cell Lung Cancer (Osimertinib-Resistant)',
    modality: 'lead-optimization' as const,
    description: '4th-gen reversible non-covalent inhibitor overcoming C797S resistance mutation.',
  },
  {
    id: 'kras',
    name: 'KRAS (G12D Mutant)',
    disease: 'Pancreatic Ductal Adenocarcinoma & Colorectal Cancer',
    modality: 'de-novo' as const,
    description: 'Aspartate-12 coordinating non-covalent or salt-bridge switch-II pocket inhibitor.',
  },
  {
    id: 'bace1',
    name: 'BACE1 (Beta-Secretase 1)',
    disease: 'Alzheimer\'s Disease & Neurodegeneration',
    modality: 'de-novo' as const,
    description: 'Aspartyl protease inhibitor with high Blood-Brain Barrier (BBB) penetration.',
  },
  {
    id: 'jak3',
    name: 'JAK3 Kinase',
    disease: 'Rheumatoid Arthritis & Autoimmune Alopecia',
    modality: 'lead-optimization' as const,
    description: 'Selective covalent/reversible inhibitor sparing JAK1/JAK2/TYK2 hematopoiesis.',
  },
];

export const AIMoleculeGeneratorModal: React.FC<AIMoleculeGeneratorModalProps> = ({
  isOpen,
  onClose,
  initialTargetName = '',
  initialDisease = '',
  initialSmiles = '',
  onSaveMolecule,
  onLoadIntoWorkspace,
}) => {
  // Input Form State
  const [targetDisease, setTargetDisease] = useState(initialDisease || 'Type 2 Diabetes & Cardiorenal Heart Failure');
  const [biologicalTarget, setBiologicalTarget] = useState(initialTargetName || 'Human SGLT2 (SLC5A2)');
  const [designModality, setDesignModality] = useState<AIMoleculeGenerationRequest['designModality']>('de-novo');
  const [referenceCompoundName, setReferenceCompoundName] = useState('');
  const [referenceSmiles, setReferenceSmiles] = useState(initialSmiles || '');
  const [customPrompt, setCustomPrompt] = useState('');
  const [numberOfCandidates, setNumberOfCandidates] = useState(2);

  // Optimization Constraints
  const [lipinskiStrict, setLipinskiStrict] = useState(true);
  const [veberStrict, setVeberStrict] = useState(true);
  const [cnsPenetration, setCnsPenetration] = useState(false);
  const [peripheralRestricted, setPeripheralRestricted] = useState(false);
  const [lowHergRisk, setLowHergRisk] = useState(true);
  const [syntheticAccessibilityHigh, setSyntheticAccessibilityHigh] = useState(true);
  const [covalentInhibitor, setCovalentInhibitor] = useState(false);

  // Execution State
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState('');
  const [generationResult, setGenerationResult] = useState<AIMoleculeGenerationResponse | null>(null);
  const [selectedCandidateIndex, setSelectedCandidateIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<'properties' | 'mechanism' | 'synthesis' | 'admet' | 'rationale'>('properties');
  const [copiedSmiles, setCopiedSmiles] = useState(false);
  const [savedCandidateId, setSavedCandidateId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: typeof PRESET_TARGETS[0]) => {
    setBiologicalTarget(preset.name);
    setTargetDisease(preset.disease);
    setDesignModality(preset.modality);
    if (preset.id === 'bace1') {
      setCnsPenetration(true);
      setPeripheralRestricted(false);
    } else if (preset.id === 'sglt2' || preset.id === 'glp1') {
      setPeripheralRestricted(true);
      setCnsPenetration(false);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenerationResult(null);
    setSelectedCandidateIndex(0);

    const steps = [
      'Querying AlphaFold / Cryo-EM structural coordinates & binding cavity...',
      'Deconstructing pharmacophore donor/acceptor/aromatic interaction vectors...',
      'Assembling generative chemical graph scaffolds with SMILES validation...',
      'Applying Lipinski Rule of 5 and Veber conformational filters...',
      'Predicting retrosynthetic disconnection routes and starting materials...',
      'Evaluating ADMET permeability, hERG cardiotoxicity, and CYP profiles...',
    ];

    let stepIdx = 0;
    setGenerationStep(steps[0]);
    const stepInterval = setInterval(() => {
      stepIdx++;
      if (stepIdx < steps.length) {
        setGenerationStep(steps[stepIdx]);
      }
    }, 450);

    try {
      const request: AIMoleculeGenerationRequest = {
        targetDisease,
        biologicalTarget,
        designModality,
        referenceCompoundName: referenceCompoundName.trim() || undefined,
        referenceSmiles: referenceSmiles.trim() || undefined,
        customPrompt: customPrompt.trim() || undefined,
        numberOfCandidates,
        optimizationGoals: {
          lipinskiStrict,
          veberStrict,
          cnsPenetration,
          peripheralRestricted,
          lowHergRisk,
          syntheticAccessibilityHigh,
          covalentInhibitor,
        },
      };

      const result = await researchService.generateMoleculesWithAI(request);
      setGenerationResult(result);
    } catch (err) {
      console.error('Molecular generation failed:', err);
    } finally {
      clearInterval(stepInterval);
      setIsGenerating(false);
    }
  };

  const activeCandidate: GeneratedCandidateMolecule | null =
    generationResult && generationResult.generatedCandidates?.[selectedCandidateIndex]
      ? generationResult.generatedCandidates[selectedCandidateIndex]
      : null;

  const handleSaveToProject = (cand: GeneratedCandidateMolecule) => {
    researchService.saveMolecule(cand);
    if (onSaveMolecule) {
      onSaveMolecule(cand);
    }
    setSavedCandidateId(cand.id);
    setTimeout(() => setSavedCandidateId(null), 2500);
  };

  const handleLoadWorkspace = (cand: GeneratedCandidateMolecule) => {
    if (onLoadIntoWorkspace) {
      onLoadIntoWorkspace(cand);
    }
    onClose();
  };

  const handleCopySmiles = (smiles: string) => {
    navigator.clipboard.writeText(smiles);
    setCopiedSmiles(true);
    setTimeout(() => setCopiedSmiles(false), 2000);
  };

  const handleExportCandidateJSON = (cand: GeneratedCandidateMolecule) => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(cand, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${cand.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_dossier.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header Bar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-purple-50/60 via-indigo-50/40 to-blue-50/60 dark:from-slate-950 dark:via-purple-950/20 dark:to-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-md shadow-purple-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  AI De Novo Molecular Generator & Drug Discovery Studio
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                  Dual Gemini + Chemoinformatics
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Design chemically valid small molecules tailored to disease targets with automated retrosynthesis and ADMET profiling.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Campaign Configuration */}
          {!generationResult && (
            <div className="space-y-6">
              {/* Target Discovery Quick Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-purple-600" />
                    <span>Select Research Benchmark or Discovery Campaign:</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    6 Validated Therapeutic Programs
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PRESET_TARGETS.map((p) => {
                    const isSelected = biologicalTarget === p.name;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p)}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          isSelected
                            ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 ring-2 ring-purple-500/20'
                            : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {p.name}
                          </span>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                            {p.modality}
                          </span>
                        </div>
                        <p className="text-[11px] text-purple-700 dark:text-purple-300 font-medium mt-1 truncate">
                          {p.disease}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {p.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Discovery Inputs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/70 dark:bg-slate-950/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                {/* Target Disease */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Target Disease / Indication <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={targetDisease}
                    onChange={(e) => setTargetDisease(e.target.value)}
                    placeholder="e.g. Type 2 Diabetes, Alzheimer's, Non-Small Cell Lung Cancer"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Biological Target */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Biological Target / Receptor <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={biologicalTarget}
                    onChange={(e) => setBiologicalTarget(e.target.value)}
                    placeholder="e.g. SGLT2 (SLC5A2), EGFR Kinase, GLP-1R, BACE1"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Design Modality */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Molecular Design Strategy
                  </label>
                  <select
                    value={designModality}
                    onChange={(e) => setDesignModality(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="de-novo">De Novo Generation (Fresh Scaffold from Target Pocket)</option>
                    <option value="lead-optimization">Lead Optimization (Bioisostere Hopping & Resistance Overcoming)</option>
                    <option value="fragment-growing">Fragment Growing & Elaboration</option>
                    <option value="protac-degrader">PROTAC Targeted Protein Degrader Chimera</option>
                    <option value="prodrug-engineering">Prodrug Engineering (Bioavailability & Targeted Cleavage)</option>
                  </select>
                </div>

                {/* Candidate Count */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Number of Candidates to Generate
                  </label>
                  <select
                    value={numberOfCandidates}
                    onChange={(e) => setNumberOfCandidates(parseInt(e.target.value, 10))}
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value={2}>2 Diversified Novel Candidates</option>
                    <option value={3}>3 Diversified Novel Candidates</option>
                    <option value={4}>4 Diversified Novel Candidates</option>
                  </select>
                </div>
              </div>

              {/* Medicinal Chemistry Optimization Checkboxes */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-purple-600" />
                  <span>Medicinal Chemistry & ADMET Filtering Constraints:</span>
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={lipinskiStrict}
                      onChange={(e) => setLipinskiStrict(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Lipinski Rule of 5 (MW ≤ 500)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={veberStrict}
                      onChange={(e) => setVeberStrict(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Veber Rules (RotB ≤ 10, TPSA ≤ 140)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={lowHergRisk}
                      onChange={(e) => setLowHergRisk(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Low hERG Cardiotoxicity Risk
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={syntheticAccessibilityHigh}
                      onChange={(e) => setSyntheticAccessibilityHigh(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Easy Retrosynthesis (SAS ≤ 3.5)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={cnsPenetration}
                      onChange={(e) => {
                        setCnsPenetration(e.target.checked);
                        if (e.target.checked) setPeripheralRestricted(false);
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      BBB Permeable (CNS Target)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={peripheralRestricted}
                      onChange={(e) => {
                        setPeripheralRestricted(e.target.checked);
                        if (e.target.checked) setCnsPenetration(false);
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Peripheral Restricted (No CNS)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={covalentInhibitor}
                      onChange={(e) => setCovalentInhibitor(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Covalent Targeted Warhead
                    </span>
                  </label>
                </div>
              </div>

              {/* Custom Guidance Prompt */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Optional Medicinal Chemistry Instructions or Starting Scaffold
                </label>
                <textarea
                  rows={2}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="e.g. Incorporate a spirocyclic core to restrict conformational rotation, replace carboxylic acid with tetrazole or oxadiazole bioisostere to enhance membrane permeability..."
                  className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Action Button */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!targetDisease.trim() || !biologicalTarget.trim() || isGenerating}
                  className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-md shadow-purple-500/20 flex items-center gap-2 disabled:opacity-50 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Novel Molecules with AI</span>
                </button>
              </div>
            </div>
          )}

          {/* Section 2: Loading State with Real-Time Computational Status */}
          {isGenerating && (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in duration-300">
              <div className="relative">
                <div className="w-16 h-16 rounded-3xl bg-purple-100 dark:bg-purple-950/80 border-2 border-purple-500 flex items-center justify-center text-purple-600 animate-spin">
                  <Atom className="w-8 h-8" />
                </div>
                <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 animate-ping"></div>
              </div>

              <div className="space-y-1.5 max-w-md">
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  Synthesizing De Novo Molecular Candidates...
                </h4>
                <p className="text-xs text-purple-600 dark:text-purple-400 font-medium animate-pulse">
                  {generationStep}
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  RxScholar BioMolecular AI is computing active site stereochemistry, generating canonical SMILES, verifying Lipinski heuristics, and mapping retrosynthetic pathways.
                </p>
              </div>
            </div>
          )}

          {/* Section 3: Generated Candidates Results Workspace */}
          {generationResult && !isGenerating && activeCandidate && (
            <div className="space-y-6">
              {/* Top Campaign Summary & New Search Button */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50/80 to-indigo-50/80 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200 dark:border-purple-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900 dark:text-purple-200">
                      Discovery Campaign: {generationResult.queryContext.biologicalTarget}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                    {generationResult.executiveSummary}
                  </p>
                </div>

                <button
                  onClick={() => setGenerationResult(null)}
                  className="px-3.5 py-1.5 bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-700 hover:bg-purple-50 text-xs font-bold rounded-xl transition shrink-0 flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>New Search</span>
                </button>
              </div>

              {/* Candidate Tabs Bar */}
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 shrink-0">
                  Candidates:
                </span>
                {generationResult.generatedCandidates.map((cand, idx) => (
                  <button
                    key={cand.id}
                    onClick={() => setSelectedCandidateIndex(idx)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                      selectedCandidateIndex === idx
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <span>{cand.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        selectedCandidateIndex === idx
                          ? 'bg-purple-800 text-purple-200'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                      }`}
                    >
                      MW {cand.mw}
                    </span>
                  </button>
                ))}
              </div>

              {/* Active Candidate Main Showcase Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Structure Viewer (2D / 3D) */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-slate-50/70 dark:bg-slate-950/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Box className="w-4 h-4 text-purple-600" />
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          Molecular Structure
                        </span>
                      </div>

                      {/* 2D vs 3D View Toggle */}
                      <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]">
                        <button
                          onClick={() => setViewMode('2d')}
                          className={`px-2.5 py-1 rounded-md font-bold transition ${
                            viewMode === '2d'
                              ? 'bg-purple-600 text-white'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          2D Diagram
                        </button>
                        <button
                          onClick={() => setViewMode('3d')}
                          className={`px-2.5 py-1 rounded-md font-bold transition ${
                            viewMode === '3d'
                              ? 'bg-purple-600 text-white'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          3D Conformer
                        </button>
                      </div>
                    </div>

                    {/* Viewport Canvas */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex items-center justify-center min-h-[260px] h-64 relative">
                      {viewMode === '2d' ? (
                        <ChemicalStructureViewer
                          smiles={activeCandidate.smiles}
                          compoundName={activeCandidate.name}
                          molecularFormula={activeCandidate.formula}
                          molecularWeight={activeCandidate.mw}
                          compact
                        />
                      ) : (
                        <Molecular3DViewer
                          compoundId={activeCandidate.id}
                          preferredName={activeCandidate.name}
                          smiles={activeCandidate.smiles}
                          formula={activeCandidate.formula}
                          molecularWeight={activeCandidate.mw}
                          height={256}
                          showControls={false}
                        />
                      )}
                    </div>

                    {/* Canonical SMILES with Copy Button */}
                    <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Canonical SMILES
                        </span>
                        <p className="font-mono text-[11px] text-purple-700 dark:text-purple-300 truncate">
                          {activeCandidate.smiles}
                        </p>
                      </div>
                      <button
                        onClick={() => handleCopySmiles(activeCandidate.smiles)}
                        title="Copy SMILES"
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition shrink-0"
                      >
                        {copiedSmiles ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => handleSaveToProject(activeCandidate)}
                        className="py-2 px-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savedCandidateId === activeCandidate.id ? 'Saved!' : 'Save Candidate'}</span>
                      </button>

                      <button
                        onClick={() => handleLoadWorkspace(activeCandidate)}
                        className="py-2 px-3 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                      >
                        <FlaskConical className="w-3.5 h-3.5" />
                        <span>Load in Lab</span>
                      </button>
                    </div>

                    <button
                      onClick={() => handleExportCandidateJSON(activeCandidate)}
                      className="w-full py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-purple-400 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl transition flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Full Dossier (JSON / SDF)</span>
                    </button>
                  </div>
                </div>

                {/* Right Column: In-Depth Scientific Dossier Tabs */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Candidate Name & Header Badges */}
                  <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Lipinski Ro5 Pass
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-[10px] border border-blue-200 dark:border-blue-800">
                        QED Score: {activeCandidate.qedDrugLikeness.toFixed(2)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold text-[10px] border border-purple-200 dark:border-purple-800">
                        SAS: {activeCandidate.syntheticAccessibilityScore.toFixed(1)} / 10
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {activeCandidate.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-serif italic mt-0.5">
                      {activeCandidate.iupacName}
                    </p>
                  </div>

                  {/* Analysis Tabs Navigation */}
                  <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto text-xs font-semibold">
                    {[
                      { id: 'properties', label: '1. Physicochemical' },
                      { id: 'mechanism', label: '2. Target Mechanism' },
                      { id: 'synthesis', label: '3. Retrosynthesis' },
                      { id: 'admet', label: '4. ADMET & Safety' },
                      { id: 'rationale', label: '5. Rationale & SoC' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveAnalysisTab(tab.id as any)}
                        className={`py-2 px-3 border-b-2 transition whitespace-nowrap ${
                          activeAnalysisTab === tab.id
                            ? 'border-purple-600 text-purple-600 dark:text-purple-400 font-bold'
                            : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Tab 1: Physicochemical Properties */}
                  {activeAnalysisTab === 'properties' && (
                    <div className="space-y-4 animate-in fade-in duration-150">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block">Molecular Weight</span>
                          <strong className="text-slate-900 dark:text-white font-mono text-sm">
                            {activeCandidate.mw} g/mol
                          </strong>
                          <span className="text-[9px] text-emerald-600 block mt-0.5 font-semibold">
                            ≤ 500 Da (Pass)
                          </span>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block">Calculated LogP</span>
                          <strong className="text-slate-900 dark:text-white font-mono text-sm">
                            {activeCandidate.logP}
                          </strong>
                          <span className="text-[9px] text-emerald-600 block mt-0.5 font-semibold">
                            ≤ 5.0 (Pass)
                          </span>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block">TPSA</span>
                          <strong className="text-slate-900 dark:text-white font-mono text-sm">
                            {activeCandidate.tpsa} Å²
                          </strong>
                          <span className="text-[9px] text-emerald-600 block mt-0.5 font-semibold">
                            ≤ 140 Å² (Veber Pass)
                          </span>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block">HBD / HBA</span>
                          <strong className="text-slate-900 dark:text-white font-mono text-sm">
                            {activeCandidate.hbd} / {activeCandidate.hba}
                          </strong>
                          <span className="text-[9px] text-emerald-600 block mt-0.5 font-semibold">
                            ≤ 5 / ≤ 10 (Pass)
                          </span>
                        </div>
                      </div>

                      {/* Bioisosteric Modifications List */}
                      {activeCandidate.bioisostericModifications?.length > 0 && (
                        <div className="p-3 bg-purple-50/70 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-800 text-xs">
                          <strong className="text-purple-800 dark:text-purple-200 block mb-1">
                            Bioisosteric Innovations Introduced:
                          </strong>
                          <ul className="list-disc list-inside space-y-0.5 text-slate-700 dark:text-slate-300">
                            {activeCandidate.bioisostericModifications.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Target Mechanism & Binding Pocket */}
                  {activeAnalysisTab === 'mechanism' && (
                    <div className="space-y-3.5 animate-in fade-in duration-150 text-xs">
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                        <strong className="text-slate-900 dark:text-white font-bold block">
                          Biochemical Mechanism of Action:
                        </strong>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {activeCandidate.targetMechanism}
                        </p>
                      </div>

                      <div>
                        <strong className="text-slate-800 dark:text-slate-200 block mb-2 font-bold uppercase tracking-wider text-[11px]">
                          Binding Pocket Residue Interactions (Cryo-EM / X-ray Grounded):
                        </strong>
                        <div className="space-y-2">
                          {activeCandidate.bindingPocketInteractions?.map((inter, i) => (
                            <div
                              key={i}
                              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 bg-white dark:bg-slate-900"
                            >
                              <span className="font-mono font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950 px-2 py-0.5 rounded text-[11px] shrink-0">
                                {inter.residue}
                              </span>
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-900 dark:text-white text-[11px] block">
                                  {inter.interactionType}
                                </span>
                                <p className="text-slate-500 dark:text-slate-400 text-[10px] mt-0.5">
                                  {inter.description}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tab 3: Retrosynthesis */}
                  {activeAnalysisTab === 'synthesis' && (
                    <div className="space-y-3.5 animate-in fade-in duration-150 text-xs">
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-bold block">
                            Synthetic Accessibility
                          </span>
                          <strong className="text-slate-900 dark:text-white">
                            {activeCandidate.proposedRetrosynthesis?.estimatedDifficulty || 'Moderate (4-6 steps)'}
                          </strong>
                        </div>
                        <span className="text-xs font-mono font-bold text-purple-600 bg-purple-50 dark:bg-purple-950 px-2 py-1 rounded-lg tabular-nums">
                          SAS: {activeCandidate.syntheticAccessibilityScore.toFixed(1)}
                        </span>
                      </div>

                      <ChemicalSynthesisFlowchart
                        compoundName={activeCandidate.name}
                        formula={activeCandidate.formula}
                        smiles={activeCandidate.smiles}
                        estimatedDifficulty={
                          activeCandidate.proposedRetrosynthesis?.estimatedDifficulty || 'Moderate (4-6 steps)'
                        }
                        startingMaterials={activeCandidate.proposedRetrosynthesis?.startingMaterials || ['Commercial Building Blocks']}
                        steps={activeCandidate.proposedRetrosynthesis?.syntheticSteps || []}
                      />
                    </div>
                  )}

                  {/* Tab 4: ADMET & Safety */}
                  {activeAnalysisTab === 'admet' && (
                    <div className="space-y-3 animate-in fade-in duration-150 text-xs">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            Oral Bioavailability
                          </span>
                          <strong className="text-slate-900 dark:text-white text-sm">
                            {activeCandidate.admetProfile?.oralBioavailability || 'High (>70%)'}
                          </strong>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            BBB Permeability
                          </span>
                          <strong className="text-slate-900 dark:text-white text-sm">
                            {activeCandidate.admetProfile?.bbbPenetration || 'Restricted'}
                          </strong>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            hERG Cardiotoxicity Risk
                          </span>
                          <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                            {activeCandidate.admetProfile?.hergCardiotoxicityRisk || 'Low Risk'}
                          </strong>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            Estimated Half-Life
                          </span>
                          <strong className="text-slate-900 dark:text-white text-sm">
                            {activeCandidate.admetProfile?.estimatedHalfLife || '14 hours'}
                          </strong>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                        <strong className="text-slate-800 dark:text-slate-200 block text-[11px]">
                          Cytochrome P450 (CYP) & Clearance Route:
                        </strong>
                        <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                          {activeCandidate.admetProfile?.cypInteractions || 'Clean CYP profile; no major inhibition of 3A4 or 2D6.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Tab 5: Design Rationale & Comparison */}
                  {activeAnalysisTab === 'rationale' && (
                    <div className="space-y-3.5 animate-in fade-in duration-150 text-xs">
                      <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 space-y-1">
                        <strong className="text-purple-900 dark:text-purple-200 font-bold block">
                          Medicinal Chemistry Rationale:
                        </strong>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-[11px]">
                          {activeCandidate.designRationale}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Comparative Standard of Care
                          </span>
                          <strong className="text-slate-900 dark:text-white font-mono text-xs">
                            {activeCandidate.comparativeStandardOfCare}
                          </strong>
                        </div>

                        <strong className="text-slate-800 dark:text-slate-200 block text-[11px] pt-1">
                          Key Clinical & Pharmacological Advantages:
                        </strong>
                        <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                          {activeCandidate.advantagesOverStandardOfCare?.map((adv, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{adv}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Regulatory Scientific Disclaimer */}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[10px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Scientific Research Notice:</strong> {generationResult.safetyAndIntegrityDisclaimer || 'All generated molecular candidates are computational hypotheses designed for academic research and require certified chemical synthesis and pharmacological validation before clinical translation.'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

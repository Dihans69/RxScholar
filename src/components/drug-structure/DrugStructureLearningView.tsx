import React, { useState } from 'react';
import {
  Atom,
  Search,
  BookOpen,
  Sparkles,
  Layers,
  HelpCircle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ChevronRight,
  Info,
  Award,
  Zap,
  Target,
  ArrowRight,
  GitBranch,
  Loader2,
  AlertTriangle,
  FlaskConical,
} from 'lucide-react';
import {
  ChemicalSynthesisRoute,
  DrugStructureProfile,
  UserProfile,
} from '../../types';
import { DRUG_STRUCTURE_DATABASE } from '../../data/drugStructureData';
import { ChemicalSynthesisFlowchart } from '../chemistry/ChemicalSynthesisFlowchart';
import { findPresetSynthesisRoute } from '../../data/chemicalSynthesisRoutes';

type FunctionalGroupDetail = DrugStructureProfile['functionalGroups'][0];

interface DrugStructureLearningViewProps {
  currentUser?: UserProfile | null;
  onNavigateToTab?: (tab: string, targetId?: string) => void;
  onSelectCompound?: (compoundId: string) => void;
  onSelectMedicine?: (medicineId: string) => void;
}

export const DrugStructureLearningView: React.FC<DrugStructureLearningViewProps> = ({
  currentUser,
  onNavigateToTab,
  onSelectCompound,
  onSelectMedicine,
}) => {
  const [selectedDrug, setSelectedDrug] = useState<DrugStructureProfile>(DRUG_STRUCTURE_DATABASE[0]);
  const [selectedGroup, setSelectedGroup] = useState<FunctionalGroupDetail | null>(
    DRUG_STRUCTURE_DATABASE[0].functionalGroups[0]
  );
  const [activeTab, setActiveTab] = useState<'explorer' | 'sar' | 'bioisosteres' | 'synthesis' | 'quiz'>('explorer');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiSynthesisRoutes, setAiSynthesisRoutes] = useState<Record<string, ChemicalSynthesisRoute>>({});
  const [isGeneratingRoute, setIsGeneratingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const activeSynthesisRoute: ChemicalSynthesisRoute | null =
    aiSynthesisRoutes[selectedDrug.id] ||
    findPresetSynthesisRoute(`${selectedDrug.genericName} ${selectedDrug.smiles}`);

  const handleGenerateSynthesisRoute = async () => {
    setIsGeneratingRoute(true);
    setRouteError(null);
    try {
      const response = await fetch('/api/chemistry/synthesis-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compoundName: selectedDrug.genericName,
          smiles: selectedDrug.smiles,
          formula: selectedDrug.formula,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || data?.error || 'Failed to generate synthesis route');
      }
      setAiSynthesisRoutes((prev) => ({ ...prev, [selectedDrug.id]: data }));
    } catch (err: any) {
      setRouteError(err?.message || 'Unable to generate AI synthesis route.');
    } finally {
      setIsGeneratingRoute(false);
    }
  };

  // Interactive Quiz State
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showQuizResult, setShowQuizResult] = useState(false);
  const [quizScore, setQuizScore] = useState(0);

  const quizQuestions = [
    {
      q: 'Which functional group in Amoxicillin prevents gastric acid degradation compared to Penicillin G?',
      options: [
        'Aromatic Phenol Ring',
        'Strained 4-Membered Beta-Lactam Ring',
        'Alpha-Amino Group (pos ionized at gastric pH)',
        'Carboxylic Acid at C3',
      ],
      correct: 2,
      rationale: 'The electron-withdrawing alpha-amino group is protonated in the stomach (pKa ~7.2), which repels proton attack and protects the neighboring beta-lactam carbonyl from acid-catalyzed ring opening.',
    },
    {
      q: 'In Ciprofloxacin, which substituent confers a ~100-fold increase in DNA Gyrase inhibitory potency over Nalidixic Acid?',
      options: [
        'C-1 Cyclopropyl group',
        'C-6 Fluorine atom',
        'C-7 Piperazine ring',
        'C-3 Carboxylic acid',
      ],
      correct: 1,
      rationale: 'The C-6 fluorine atom penetrates deeply into the DNA Gyrase GyrA pocket, providing tremendous (~100x) enhancement in bactericidal potency and Gram-positive coverage.',
    },
    {
      q: 'What is the primary role of the C-3/C-4 beta-hydroxy acid / lactone pharmacophore in Atorvastatin (Statins)?',
      options: [
        'Mimics the mevalonate intermediate in HMG-CoA Reductase transition-state',
        'Inactivates cytochrome P450 3A4 irreversibly',
        'Acts as a detergent solubilizing bile salts',
        'Crosslinks with LDL receptor on hepatocyte membranes',
      ],
      correct: 0,
      rationale: 'The dihydroxyheptanoic acid head group is a direct structural bioisostere/mimic of the native HMG-CoA intermediate, binding the catalytic core with nanomolar affinity.',
    },
  ];

  const filteredDrugs = DRUG_STRUCTURE_DATABASE.filter((d) =>
    d.genericName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.chemicalClass.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.therapeuticCategory.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.primaryTarget.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div id="drug-structure-learning-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-950 via-slate-900 to-cyan-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-teal-900/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-semibold uppercase tracking-wider border border-cyan-500/30">
            <Atom className="w-3.5 h-3.5" />
            Medicinal Chemistry Interactive Studio
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Drug Chemical Structure & SAR Learning Lab
          </h1>
          <p className="text-sm sm:text-base text-cyan-100/80 max-w-2xl">
            Explore 2D vector structural formulas, clickable functional group pharmacophores, pKa ionization profiles, metabolic soft spots, and structural evolutionary pathways.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 sm:gap-4 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('explorer')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'explorer'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Atom className="w-4 h-4" />
          Structure & Pharmacophore Studio
        </button>
        <button
          onClick={() => setActiveTab('sar')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'sar'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          SAR Evolution & Analog Series
        </button>
        <button
          onClick={() => setActiveTab('bioisosteres')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'bioisosteres'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Bioisosteric Replacement
        </button>
        <button
          onClick={() => setActiveTab('synthesis')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'synthesis'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <GitBranch className="w-4 h-4" />
          Synthesis Pathway
        </button>
        <button
          onClick={() => setActiveTab('quiz')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'quiz'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Award className="w-4 h-4" />
          Functional Group SAR Quiz
        </button>
      </div>

      {/* 1. EXPLORER VIEW */}
      {activeTab === 'explorer' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Column: Drug Selector */}
          <div className="lg:col-span-1 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search drug / class..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
              />
            </div>

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredDrugs.map((drug) => (
                <button
                  key={drug.id}
                  onClick={() => {
                    setSelectedDrug(drug);
                    setSelectedGroup(drug.functionalGroups[0]);
                  }}
                  className={`w-full p-3.5 rounded-xl text-left transition-all border ${
                    selectedDrug.id === drug.id
                      ? 'bg-cyan-50 dark:bg-cyan-950/60 border-cyan-500 text-cyan-900 dark:text-cyan-100'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-xs">{drug.genericName}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{drug.therapeuticCategory}</div>
                  <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono mt-1">
                    {drug.formula} • {drug.molecularWeight} g/mol
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Center & Right Column: Interactive Structure & Group Analysis */}
          <div className="lg:col-span-3 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Structure Canvas Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        {selectedDrug.genericName}
                      </h2>
                      <span className="text-xs text-slate-500">{selectedDrug.chemicalClass}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      MW: {selectedDrug.molecularWeight}
                    </span>
                  </div>

                  {/* Structural Formula Representation */}
                  <div className="mt-4 p-6 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center min-h-[180px] text-center space-y-2">
                    <Atom className="w-12 h-12 text-cyan-600 animate-pulse" />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono">
                      {selectedDrug.formula}
                    </span>
                    <span className="text-xs text-slate-500">
                      Class: {selectedDrug.chemicalClass}
                    </span>
                  </div>

                  <div className="mt-3 text-[11px] font-mono text-slate-500 break-all bg-slate-100 dark:bg-slate-800 p-2.5 rounded-lg">
                    <strong>SMILES:</strong> {selectedDrug.smiles}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Target: <strong>{selectedDrug.primaryTarget}</strong>
                  </span>
                  {onNavigateToTab && (
                    <button
                      onClick={() => onNavigateToTab('medicines')}
                      className="text-cyan-600 dark:text-cyan-400 font-bold hover:underline flex items-center gap-1"
                    >
                      Search Medicines <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Functional Groups Selector & Details */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-600" />
                  Click Functional Group for SAR Breakdown
                </h3>

                <div className="flex flex-wrap gap-2">
                  {selectedDrug.functionalGroups.map((group, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedGroup(group)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        selectedGroup?.name === group.name
                          ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {group.name}
                    </button>
                  ))}
                </div>

                {selectedGroup && (
                  <div className="p-4 rounded-xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-900/60 space-y-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                        Group Pharmacophore Role
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                        {selectedGroup.name}
                      </h4>
                      <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {selectedGroup.roleInActivity}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cyan-200 dark:border-cyan-900/60">
                      <div>
                        <span className="text-[10px] text-slate-400">Formula / Segment</span>
                        <div className="font-semibold font-mono text-slate-800 dark:text-slate-200">
                          {selectedGroup.formula}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400">Ionization / Polarity</span>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {selectedGroup.pKaOrPolarity || 'Neutral'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Pharmacophore Points Breakdown */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-600" />
                3D Pharmacophore Feature Mapping
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedDrug.pharmacophoreFeatures.map((feat, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-1"
                  >
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300">
                      {feat.feature}
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">{feat.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SAR EVOLUTION VIEW */}
      {activeTab === 'sar' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">
              Structure-Activity Relationships (SAR)
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              {selectedDrug.genericName} Structural Modifications & Optimization
            </h2>
          </div>

          <div className="space-y-4">
            {selectedDrug.sarInsights.map((sar, i) => (
              <div
                key={i}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-cyan-600 text-white font-bold text-xs flex items-center justify-center">
                      {i + 1}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      {sar.modification}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-8">
                    {sar.clinicalRelevance}
                  </p>
                </div>

                <div className="pl-8 md:pl-0 flex-shrink-0">
                  <span className="px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                    Impact: {sar.effectOnPotencyOrSelectivity}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Related Analogs */}
          {selectedDrug.relatedAnalogs && selectedDrug.relatedAnalogs.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Related Analog Series in Same Chemical Class
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {selectedDrug.relatedAnalogs.map((a, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                    <div className="font-bold text-xs text-slate-900 dark:text-slate-100">{a.name}</div>
                    <div className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium">{a.relation}</div>
                    <p className="text-[11px] text-slate-500 mt-1">{a.structuralDifference}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. BIOISOSTERES EXPLORATION VIEW */}
      {activeTab === 'bioisosteres' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">
              Translational Medicinal Chemistry
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              Bioisosteric Replacement Pathways
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Rational replacement of functional groups with classical and non-classical bioisosteres to enhance metabolic stability, oral bioavailability, and target selectivity.
            </p>
          </div>

          <div className="space-y-4">
            {selectedDrug.bioisosteresExploration && selectedDrug.bioisosteresExploration.length > 0 ? (
              selectedDrug.bioisosteresExploration.map((bio, i) => (
                <div key={i} className="p-5 rounded-2xl border border-cyan-200 dark:border-cyan-900/60 bg-cyan-50/30 dark:bg-cyan-950/20 space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="px-3 py-1 rounded-lg bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300 font-bold text-xs">
                      Original: {bio.originalGroup}
                    </span>
                    <ArrowRight className="w-4 h-4 text-cyan-600" />
                    <span className="px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                      Isosteric Switch: {bio.replacementGroup}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {bio.impactOnMetabolismAndBinding}
                  </p>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-xs text-slate-500">
                No bioisosteric explorations documented for this specific entity.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3b. SYNTHESIS PATHWAY FLOWCHART VIEW */}
      {activeTab === 'synthesis' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">
                Medicinal Chemistry Process Synthesis
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {selectedDrug.genericName} Synthesis Flowchart & Lab Safety
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Click any reaction node to inspect reagents, conditions, and safety precautions, or export SVG / High-Res PDF.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedDrug.id}
                onChange={(e) => {
                  const found = DRUG_STRUCTURE_DATABASE.find((d) => d.id === e.target.value);
                  if (found) {
                    setSelectedDrug(found);
                    setSelectedGroup(found.functionalGroups[0]);
                    setRouteError(null);
                  }
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {DRUG_STRUCTURE_DATABASE.map((drug) => (
                  <option key={drug.id} value={drug.id}>
                    {drug.genericName}
                  </option>
                ))}
              </select>

              <button
                onClick={handleGenerateSynthesisRoute}
                disabled={isGeneratingRoute}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs font-bold transition whitespace-nowrap cursor-pointer"
              >
                {isGeneratingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{activeSynthesisRoute ? 'Regenerate AI Route' : 'Generate AI Route'}</span>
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
              formula={activeSynthesisRoute.formula || selectedDrug.formula}
              smiles={activeSynthesisRoute.smiles || selectedDrug.smiles}
              estimatedDifficulty={activeSynthesisRoute.estimatedDifficulty}
              overallYield={activeSynthesisRoute.overallYield}
              startingMaterials={activeSynthesisRoute.startingMaterials}
              steps={activeSynthesisRoute.syntheticSteps}
              generalLabSafety={activeSynthesisRoute.generalLabSafety}
              onGenerateAIRoute={handleGenerateSynthesisRoute}
              isGeneratingAIRoute={isGeneratingRoute}
            />
          ) : (
            <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
              <FlaskConical className="w-9 h-9 text-cyan-600 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Generate {selectedDrug.genericName} Synthesis Flowchart
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Click below to generate an interactive D3 chemical synthesis route with full reagents, reaction conditions, and lab safety precautions for {selectedDrug.genericName}.
                </p>
              </div>
              <button
                onClick={handleGenerateSynthesisRoute}
                disabled={isGeneratingRoute}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer"
              >
                {isGeneratingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{isGeneratingRoute ? 'Generating Pathway...' : 'Generate AI Synthesis Flowchart'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. FUNCTIONAL GROUP SAR QUIZ */}
      {activeTab === 'quiz' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-cyan-600" />
              Question {quizIndex + 1} of {quizQuestions.length}
            </h3>
            <span className="text-xs font-bold text-emerald-600">Score: {quizScore} pts</span>
          </div>

          <div className="space-y-4">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              {quizQuestions[quizIndex].q}
            </p>

            <div className="space-y-2.5">
              {quizQuestions[quizIndex].options.map((opt, i) => {
                const isChosen = selectedOption === i;
                const isCorrect = i === quizQuestions[quizIndex].correct;

                let optClass = 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
                if (showQuizResult) {
                  if (isCorrect) optClass = 'bg-emerald-100 dark:bg-emerald-950 border-emerald-500 text-emerald-900 dark:text-emerald-100';
                  else if (isChosen && !isCorrect) optClass = 'bg-rose-100 dark:bg-rose-950 border-rose-500 text-rose-900 dark:text-rose-100';
                } else if (isChosen) {
                  optClass = 'bg-cyan-50 dark:bg-cyan-950 border-cyan-500';
                }

                return (
                  <button
                    key={i}
                    disabled={showQuizResult}
                    onClick={() => setSelectedOption(i)}
                    className={`w-full p-3.5 rounded-xl border text-left text-xs font-semibold transition-all ${optClass}`}
                  >
                    {String.fromCharCode(65 + i)}. {opt}
                  </button>
                );
              })}
            </div>

            {showQuizResult && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-cyan-600" /> Rationale:
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  {quizQuestions[quizIndex].rationale}
                </p>
              </div>
            )}

            <div className="pt-4 flex items-center justify-end gap-3">
              {!showQuizResult ? (
                <button
                  disabled={selectedOption === null}
                  onClick={() => {
                    if (selectedOption === null) return;
                    setShowQuizResult(true);
                    if (selectedOption === quizQuestions[quizIndex].correct) {
                      setQuizScore((prev) => prev + 10);
                    }
                  }}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs disabled:opacity-40"
                >
                  Check Answer
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (quizIndex < quizQuestions.length - 1) {
                      setQuizIndex((prev) => prev + 1);
                      setSelectedOption(null);
                      setShowQuizResult(false);
                    } else {
                      setQuizIndex(0);
                      setSelectedOption(null);
                      setShowQuizResult(false);
                      setQuizScore(0);
                    }
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  {quizIndex < quizQuestions.length - 1 ? 'Next Question' : 'Restart Quiz'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

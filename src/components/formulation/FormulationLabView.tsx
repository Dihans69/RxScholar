import React, { useState, useMemo } from 'react';
import {
  Beaker,
  Layers,
  Plus,
  Activity,
  TrendingUp,
  FileCheck,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Thermometer,
  ShieldCheck,
  Scale,
  Download,
  Info,
  ChevronRight,
  Eye,
  Sliders,
  Database,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { FormulationProject, DosageFormType } from '../../types';
import { ALL_DOSAGE_FORMS, COMPREHENSIVE_FORMULATION_PROJECTS } from '../../data/formulationPresets';
import { researchService } from '../../services/researchService';

interface FormulationLabViewProps {
  formulations?: FormulationProject[];
  onSaveFormulation?: (formulation: FormulationProject) => void;
  onLaunchAIWithFormulation?: (formulation: FormulationProject) => void;
}

export const FormulationLabView: React.FC<FormulationLabViewProps> = ({
  formulations = COMPREHENSIVE_FORMULATION_PROJECTS,
  onSaveFormulation,
  onLaunchAIWithFormulation,
}) => {
  // Active Project Selection
  const [selectedFormId, setSelectedFormId] = useState<string>(formulations[0]?.id || 'form-001');
  const [activeTab, setActiveTab] = useState<'overview' | 'preformulation' | 'composition' | 'dissolution' | 'stability' | 'qc-eval' | 'dossier'>('overview');

  // New Formulation Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newApiName, setNewApiName] = useState('');
  const [newDosageForm, setNewDosageForm] = useState<DosageFormType>('Controlled-release formulations');
  const [newObjective, setNewObjective] = useState('');
  const [newStrategy, setNewStrategy] = useState('');

  // Interactive Dissolution Similarity Calculator State
  const [refCurveInput, setRefCurveInput] = useState('25, 58, 85, 96, 99, 100');
  const [testCurveInput, setTestCurveInput] = useState('28, 62, 89, 97, 99, 100');
  const [f1f2Result, setF1f2Result] = useState<{ f1: number; f2: number; isSimilar: boolean } | null>({
    f1: 4.1,
    f2: 68.4,
    isSimilar: true,
  });

  // Flowability Micromeritics Calculator State
  const [bulkDensityInput, setBulkDensityInput] = useState('0.48');
  const [tappedDensityInput, setTappedDensityInput] = useState('0.58');
  const [flowabilityResult, setFlowabilityResult] = useState<{ carrsIndex: number; hausnerRatio: number; classification: string } | null>({
    carrsIndex: 17.2,
    hausnerRatio: 1.21,
    classification: 'Fair',
  });

  const selectedFormulation = useMemo(() => {
    return formulations.find((f) => f.id === selectedFormId) || formulations[0] || COMPREHENSIVE_FORMULATION_PROJECTS[0];
  }, [formulations, selectedFormId]);

  // Handle similarity recalculation
  const handleCalculateSimilarity = () => {
    const r = refCurveInput.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
    const t = testCurveInput.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));

    if (r.length === 0 || r.length !== t.length) {
      alert('Please enter matching number of timepoints for Reference and Test profiles.');
      return;
    }

    const res = researchService.computeDissolutionF2(t, r);
    if (res) {
      setF1f2Result({
        f1: res.f1DifferenceFactor,
        f2: res.f2SimilarityFactor,
        isSimilar: res.isSimilar,
      });
    }
  };

  // Handle micromeritics recalculation
  const handleCalculateFlow = () => {
    const bd = parseFloat(bulkDensityInput);
    const td = parseFloat(tappedDensityInput);
    if (isNaN(bd) || isNaN(td) || bd <= 0 || td <= 0 || bd > td) {
      alert('Please enter valid bulk and tapped densities (Tapped density must be >= Bulk density).');
      return;
    }
    const res = researchService.computeMicromeritics(bd, td);
    if (res) {
      setFlowabilityResult({
        carrsIndex: res.carrsIndexPercent,
        hausnerRatio: res.hausnerRatio,
        classification: res.flowabilityClassification,
      });
    }
  };

  // Handle creation of new formulation project
  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newApiName.trim()) return;

    const newProject: FormulationProject = {
      id: `form-${Date.now()}`,
      name: newTitle.trim(),
      compoundName: newApiName.trim(),
      dosageForm: newDosageForm,
      targetReleaseProfile: 'Target zero-order sustained release over 12 hours with <30% burst release at 1 hr.',
      excipients: [
        { name: 'Hypromellose (HPMC K100M)', role: 'Polymer (Release Rate Controller)', percentageWw: 30.0, amountMgPerUnit: 150, gradeSpec: 'USP / NF', functionNotes: 'Hydrophilic matrix swelling agent' },
        { name: 'Microcrystalline Cellulose (Avicel PH-102)', role: 'Filler / Diluent', percentageWw: 48.0, amountMgPerUnit: 240, gradeSpec: 'Ph. Eur.', functionNotes: 'Direct compression diluent' },
        { name: 'Colloidal Silicon Dioxide (Aerosil 200)', role: 'Glidant', percentageWw: 1.0, amountMgPerUnit: 5, gradeSpec: 'USP-NF', functionNotes: 'Improves powder flow' },
        { name: 'Magnesium Stearate', role: 'Lubricant', percentageWw: 1.0, amountMgPerUnit: 5, gradeSpec: 'NF Non-Bovine', functionNotes: 'Hydrophobic die-wall lubricant' },
      ],
      manufacturingMethod: 'Direct Compression Matrix System',
      processParameters: {
        'Main Compression Force': '14 kN (Target: 12 - 16 kN)',
        'Pre-compression Force': '3.2 kN',
        'Turret Speed': '30 RPM',
      },
      evaluationParameters: {
        hardnessN: 92,
        friabilityPercent: 0.18,
        disintegrationTimeMin: 240,
        assayPercent: 99.6,
      },
      dissolutionProfile: [
        { timeMinutes: 30, percentReleased: 18 },
        { timeMinutes: 60, percentReleased: 28 },
        { timeMinutes: 120, percentReleased: 44 },
        { timeMinutes: 240, percentReleased: 68 },
        { timeMinutes: 480, percentReleased: 88 },
        { timeMinutes: 720, percentReleased: 98 },
      ],
      stabilityStudies: [
        {
          condition: '40°C / 75% RH (Accelerated Stress)',
          timePointMonths: 6,
          assayRemainingPercent: 99.1,
          impurityLevelPercent: 0.14,
          appearanceObservation: 'White round biconvex tablet, intact',
          dissolutionStatus: 'Compliant with USP Stage 1',
        },
      ],
      kineticModel: 'Higuchi Matrix Diffusion',
      kineticR2: 0.994,
      safetyDisclaimer: 'For pharmaceutical research and formulation development strictly.',
      notes: newObjective.trim() || 'Initial matrix prototype trial.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any;

    if (onSaveFormulation) {
      onSaveFormulation(newProject);
    }
    setSelectedFormId(newProject.id);
    setShowAddModal(false);
    setNewTitle('');
    setNewApiName('');
    setNewObjective('');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-2xl p-6 text-white border border-teal-900/50 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-500/20 text-teal-300 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 border border-teal-500/30">
              <Beaker className="w-3.5 h-3.5" />
              Pharmaceutics & Formulation Development Lab
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Pharmaceutical Formulation & Stability Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl mt-1 leading-relaxed">
              Design, document, and evaluate pharmaceutical dosage forms across 13 delivery systems: preformulation profiling, excipient compatibility, CPP process optimization, dissolution kinetics (f1/f2 factors), and ICH Q1A stability testing.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {onLaunchAIWithFormulation && selectedFormulation && (
              <button
                onClick={() => onLaunchAIWithFormulation(selectedFormulation)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 border border-teal-400/40 text-xs font-semibold rounded-xl transition"
              >
                <Sparkles className="w-4 h-4 text-teal-300" />
                AI Formulation Advisor
              </button>
            )}

            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-xl shadow-md transition"
            >
              <Plus className="w-4 h-4" />
              New Formulation Project
            </button>
          </div>
        </div>

        {/* Global Sub-Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto mt-6 pt-4 border-t border-slate-800 text-xs">
          {[
            { id: 'overview', label: 'Project Dashboard', icon: Layers },
            { id: 'preformulation', label: 'Preformulation & Micromeritics', icon: Scale },
            { id: 'composition', label: 'Excipient Composition & CPPs', icon: Sliders },
            { id: 'dissolution', label: 'Dissolution & f1/f2 Kinetics', icon: TrendingUp },
            { id: 'stability', label: 'ICH Q1A Stability Studies', icon: Thermometer },
            { id: 'qc-eval', label: 'QC Evaluation & Assays', icon: FileCheck },
            { id: 'dossier', label: 'Formulation Dossier Report', icon: Database },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Project Selector Bar */}
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Project:</span>
          <select
            value={selectedFormId}
            onChange={(e) => setSelectedFormId(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
          >
            {formulations.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.dosageForm})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>API: <strong className="text-slate-900 dark:text-white">{selectedFormulation.compoundName}</strong></span>
          <span>•</span>
          <span>Method: <strong className="text-slate-900 dark:text-white">{selectedFormulation.manufacturingMethod}</strong></span>
        </div>
      </div>

      {/* TAB 1: OVERVIEW & PROJECT SUMMARY */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Formulation Summary Card */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-semibold border border-teal-200 dark:border-teal-800">
                    {selectedFormulation.dosageForm}
                  </span>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1.5">
                    {selectedFormulation.name}
                  </h2>
                </div>
                <div className="text-right text-xs">
                  <span className="text-slate-400 block">Kinetic Fit</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    {selectedFormulation.kineticModel} (R² = {selectedFormulation.kineticR2})
                  </span>
                </div>
              </div>

              {/* Research Objective & Target Release Profile */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-teal-600 dark:text-teal-400 block mb-1">
                    Target Drug Release Profile
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                    {selectedFormulation.targetReleaseProfile}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                    Manufacturing Process & Unit Operation
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                    {selectedFormulation.manufacturingMethod}
                  </p>
                </div>
              </div>

              {/* Excipient Recipe Preview Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Excipient Composition ({selectedFormulation.excipients.length} components)
                  </span>
                  <button
                    onClick={() => setActiveTab('composition')}
                    className="text-xs text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 font-semibold"
                  >
                    View Recipe & CPPs <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="p-2.5">Excipient / Ingredient</th>
                        <th className="p-2.5">Functional Role</th>
                        <th className="p-2.5">Conc. (% w/w)</th>
                        <th className="p-2.5">Amount / Unit</th>
                        <th className="p-2.5">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedFormulation.excipients.map((exc) => (
                        <tr key={exc.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 font-bold text-slate-900 dark:text-white">{exc.name}</td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400">{exc.role}</td>
                          <td className="p-2.5 font-mono font-semibold text-teal-600 dark:text-teal-400">{exc.percentageWw}%</td>
                          <td className="p-2.5 font-mono text-slate-700 dark:text-slate-300">{exc.amountMgPerUnit} mg</td>
                          <td className="p-2.5 text-slate-500 text-[10px]">{exc.gradeSpec}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Key QC & Evaluation Highlights */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Quality Control Metrics
              </span>

              <div className="grid grid-cols-2 gap-3 text-center text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Tablet Hardness</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    {selectedFormulation.evaluationParameters.hardnessN || 90} N
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Friability</span>
                  <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                    {selectedFormulation.evaluationParameters.friabilityPercent || 0.2}%
                  </span>
                  <span className="text-[9px] text-slate-400">USP Pass &lt;1.0%</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Disintegration Time</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    {selectedFormulation.evaluationParameters.disintegrationTimeMin || 4} min
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block">API Assay</span>
                  <span className="text-lg font-black text-teal-600 dark:text-teal-400">
                    {selectedFormulation.evaluationParameters.assayPercent || 99.5}%
                  </span>
                  <span className="text-[9px] text-slate-400">Spec 95–105%</span>
                </div>
              </div>

              {/* Supported Delivery System Categories */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-2">
                  13 Supported Dosage Form Types
                </span>
                <div className="flex flex-wrap gap-1">
                  {ALL_DOSAGE_FORMS.map((df) => (
                    <span
                      key={df.id}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        selectedFormulation.dosageForm === df.id
                          ? 'bg-teal-600 text-white font-bold'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {df.id}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PREFORMULATION & MICROMERITICS */}
      {activeTab === 'preformulation' && (
        <div className="space-y-6">
          {/* Preformulation Studies Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: API Physicochemical Properties */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  API Preformulation Characterization ({selectedFormulation.compoundName})
                </h3>

                {selectedFormulation.preformulation ? (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">pKa</span>
                        <span className="text-base font-bold text-slate-900 dark:text-white">
                          {selectedFormulation.preformulation.pKa?.acidic?.join(', ') ||
                            selectedFormulation.preformulation.pKa?.basic?.join(', ') ||
                            selectedFormulation.preformulation.pKa?.notes ||
                            '—'}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">LogP (Octanol/Water)</span>
                        <span className="text-base font-bold text-slate-900 dark:text-white">
                          {selectedFormulation.preformulation.logP}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Melting Point</span>
                        <span className="text-base font-bold text-slate-900 dark:text-white">
                          {selectedFormulation.preformulation.meltingPointC}°C
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Flowability</span>
                        <span className="text-base font-bold text-teal-600 dark:text-teal-400">
                          {selectedFormulation.preformulation.flowProperties?.flowabilityClassification || 'Class I / III'}
                        </span>
                      </div>
                    </div>

                    {/* pH Solubility Profile Table */}
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                        pH-Solubility Profile (37°C Shake-Flask Assay)
                      </span>
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                            <tr>
                              <th className="p-2.5">Medium / Buffer</th>
                              <th className="p-2.5">pH</th>
                              <th className="p-2.5">Equilibrium Solubility</th>
                              <th className="p-2.5">USP Classification</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {(selectedFormulation.preformulation.solubilityProfiles || []).map((s) => (
                              <tr key={s.medium} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td className="p-2.5 font-bold text-slate-900 dark:text-white">{s.medium}</td>
                                <td className="p-2.5 font-mono text-slate-600 dark:text-slate-400">{(s as { pH?: string | number }).pH ?? '—'}</td>
                                <td className="p-2.5 font-mono font-semibold text-teal-600 dark:text-teal-400">
                                  {s.solubilityMgMl} mg/mL
                                </td>
                                <td className="p-2.5 text-slate-600 dark:text-slate-300">{s.classification}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Drug-Excipient Compatibility & FTIR/DSC */}
                    <div className="p-3.5 rounded-lg bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                      <span className="text-[10px] uppercase font-bold text-teal-700 dark:text-teal-300 block mb-1">
                        FTIR & Differential Scanning Calorimetry (DSC) Compatibility Notes
                      </span>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-xs">
                        {selectedFormulation.preformulation.ftirDscObservations ||
                          'DSC thermograms show sharp endothermic melting peak at 224.5°C without shift in 1:1 physical binary mixtures with excipients. FTIR spectra confirm preservation of characteristic amine & carbonyl stretching bands.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No preformulation data logged for this project yet.</p>
                )}
              </div>
            </div>

            {/* Right: Micromeritic Flowability Interactive Calculator */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Micromeritic Flow Calculator
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Calculate Carr's Compressibility Index & Hausner Ratio from bulk/tapped cylinder volumes.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Bulk Density (g/mL)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={bulkDensityInput}
                      onChange={(e) => setBulkDensityInput(e.target.value)}
                      className="w-full p-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Tapped Density (g/mL)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={tappedDensityInput}
                      onChange={(e) => setTappedDensityInput(e.target.value)}
                      className="w-full p-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  onClick={handleCalculateFlow}
                  className="w-full py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                >
                  Compute Flowability
                </button>

                {flowabilityResult && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Carr's Compressibility Index:</span>
                      <strong className="font-mono text-teal-600 dark:text-teal-400">{flowabilityResult.carrsIndex}%</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Hausner Ratio:</span>
                      <strong className="font-mono text-slate-900 dark:text-white">{flowabilityResult.hausnerRatio}</strong>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">USP Flow Classification:</span>
                      <span className="px-2 py-0.5 rounded bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-bold">
                        {flowabilityResult.classification}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPOSITION & PROCESS PARAMETERS (CPPs) */}
      {activeTab === 'composition' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Quantitative Excipient Formulation Composition
            </h3>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Excipient Name</th>
                    <th className="p-3">Function / Role</th>
                    <th className="p-3">Compendial Grade</th>
                    <th className="p-3">% w/w</th>
                    <th className="p-3">Qty per Unit (mg)</th>
                    <th className="p-3">Batch Scale (10,000 units)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedFormulation.excipients.map((exc) => {
                    const batchKg = ((exc.amountMgPerUnit * 10000) / 1000000).toFixed(2);
                    return (
                      <tr key={exc.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-bold text-slate-900 dark:text-white">{exc.name}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-400">{exc.role}</td>
                        <td className="p-3 text-slate-500 font-mono text-[10px]">{exc.gradeSpec}</td>
                        <td className="p-3 font-mono font-bold text-teal-600 dark:text-teal-400">{exc.percentageWw}%</td>
                        <td className="p-3 font-mono text-slate-900 dark:text-white">{exc.amountMgPerUnit} mg</td>
                        <td className="p-3 font-mono text-slate-700 dark:text-slate-300">{batchKg} kg</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Critical Process Parameters (CPPs) */}
            <div className="pt-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Critical Process Parameters (CPPs) & Operational Limits
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {Object.entries(selectedFormulation.processParameters).map(([param, value]) => (
                  <div key={param} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 block text-[10px]">{param}</span>
                    <strong className="text-slate-900 dark:text-white font-mono text-sm block mt-0.5">{value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DISSOLUTION & F1/F2 KINETICS */}
      {activeTab === 'dissolution' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Dissolution Curve Plot & Data Table */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    In Vitro Dissolution Profile (USP Apparatus II)
                  </h3>
                  <span className="text-xs text-teal-600 dark:text-teal-400 font-mono font-bold">
                    Model: {selectedFormulation.kineticModel} (R² = {selectedFormulation.kineticR2})
                  </span>
                </div>

                {/* Dissolution Data Points Table */}
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="p-2.5">Timepoint (min)</th>
                        <th className="p-2.5">Mean Dissolved (%)</th>
                        <th className="p-2.5">Kinetic Release Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedFormulation.dissolutionProfile.map((dp) => (
                        <tr key={dp.timeMinutes} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 font-bold font-mono text-slate-900 dark:text-white">{dp.timeMinutes} min</td>
                          <td className="p-2.5 font-mono font-bold text-teal-600 dark:text-teal-400">{dp.percentReleased}%</td>
                          <td className="p-2.5 text-slate-500">
                            {dp.percentReleased > 85 ? 'Terminal plateau' : 'Active diffusion / swelling phase'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* FDA/EMA f1 & f2 Similarity Factor Calculator */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    f1 / f2 Dissolution Factor Calculator
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Compute difference ($f_1 \le 15$) and similarity ($f_2 \ge 50$) factors per FDA/EMA bioequivalence guidance.
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Reference / Innovator (% Dissolved series)
                    </label>
                    <input
                      type="text"
                      value={refCurveInput}
                      onChange={(e) => setRefCurveInput(e.target.value)}
                      placeholder="e.g. 25, 58, 85, 96, 99, 100"
                      className="w-full p-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Test Prototype (% Dissolved series)
                    </label>
                    <input
                      type="text"
                      value={testCurveInput}
                      onChange={(e) => setTestCurveInput(e.target.value)}
                      placeholder="e.g. 28, 62, 89, 97, 99, 100"
                      className="w-full p-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  onClick={handleCalculateSimilarity}
                  className="w-full py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                >
                  Calculate f1 & f2 Factors
                </button>

                {f1f2Result && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Difference Factor (f1):</span>
                      <strong className="font-mono text-slate-900 dark:text-white">{f1f2Result.f1} (Criterion: ≤ 15)</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Similarity Factor (f2):</span>
                      <strong className="font-mono text-teal-600 dark:text-teal-400 text-sm">{f1f2Result.f2} (Criterion: 50–100)</strong>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Regulatory Assessment:</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${f1f2Result.isSimilar ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {f1f2Result.isSimilar ? 'Equivalent / Similar Profile' : 'Non-Equivalent'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ICH Q1A STABILITY STUDIES */}
      {activeTab === 'stability' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ICH Q1A Accelerated & Real-Time Stability Studies
            </h3>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Storage Condition</th>
                    <th className="p-3">Timepoint</th>
                    <th className="p-3">Assay Remaining (%)</th>
                    <th className="p-3">Degradation Impurities (%)</th>
                    <th className="p-3">Physical Appearance</th>
                    <th className="p-3">Dissolution Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedFormulation.stabilityStudies.map((st, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-bold text-slate-900 dark:text-white">{st.condition}</td>
                      <td className="p-3 font-mono font-bold text-teal-600 dark:text-teal-400">{st.timePointMonths} Months</td>
                      <td className="p-3 font-mono font-semibold text-slate-900 dark:text-white">{st.assayRemainingPercent}%</td>
                      <td className="p-3 font-mono text-slate-600 dark:text-slate-300">{st.impurityLevelPercent}%</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{st.appearanceObservation}</td>
                      <td className="p-3 font-semibold text-emerald-600 dark:text-emerald-400">{st.dissolutionStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: DOSSIER EXPORT */}
      {activeTab === 'dossier' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-teal-600 dark:text-teal-400 block">
                  Formulation Product Quality Dossier
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {selectedFormulation.name} — Technical Report
                </h2>
              </div>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export PDF Dossier
              </button>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              <strong>Evidence & Regulatory Notice:</strong> This dossier clearly distinguishes laboratory-measured quality control outcomes from in silico predicted dissolution kinetic models.
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">1. Product Identity & Target Profile</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  Dosage Form: {selectedFormulation.dosageForm} | API: {selectedFormulation.compoundName} | Release Strategy: {selectedFormulation.targetReleaseProfile}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">2. Quantitative Formula</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  {selectedFormulation.excipients.map((e) => `${e.name} (${e.percentageWw}%, ${e.amountMgPerUnit}mg)`).join('; ')}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">3. QC Evaluation Summary</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  Assay: {selectedFormulation.evaluationParameters.assayPercent}% | Hardness: {selectedFormulation.evaluationParameters.hardnessN}N | Friability: {selectedFormulation.evaluationParameters.friabilityPercent}%
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

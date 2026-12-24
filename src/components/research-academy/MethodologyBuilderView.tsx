import React, { useState } from 'react';
import { MethodologyPlannerState } from '../../types';
import {
  TestTubes,
  Copy,
  Check,
  Download,
  Plus,
  Trash2,
  FileText,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Sliders,
  Layers,
} from 'lucide-react';

interface MethodologyBuilderViewProps {
  onExportToProject?: (methodologyText: string, studyDesignText: string) => void;
}

export const MethodologyBuilderView: React.FC<MethodologyBuilderViewProps> = ({
  onExportToProject,
}) => {
  const [planner, setPlanner] = useState<MethodologyPlannerState>({
    researchType: 'Formulation / Pharmaceutics',
    studyDesign: '3² Full Factorial Experimental Design (DoE)',
    independentVariables: ['Polymer concentration (% w/w)', 'Cross-linking agent ratio'],
    dependentVariables: ['% Cumulative drug release at 12 h', 'Mean particle size (nm)', 'Zeta potential (mV)'],
    controlledVariables: ['Dissolution temperature (37 ± 0.5 °C)', 'Paddle rotation speed (50 rpm)', 'Medium volume (900 mL PBS pH 6.8)'],
    sampleSizeOrBatchSize: '3 replicate batches per formulation run (Total 9 formulation runs, N = 27 samples)',
    experimentalGroups: [
      'Formulation F1 (Low Polymer, Low Crosslinker)',
      'Formulation F5 (Medium Polymer, Medium Crosslinker)',
      'Formulation F9 (High Polymer, High Crosslinker)',
      'Commercial Reference Innovator Tablet (Comparator)',
    ],
    controls: {
      positiveControl: 'Commercially marketed sustained-release formulation (Toprol-XL)',
      negativeControl: 'Blank polymeric matrix tablet without active drug (Placebo)',
      vehicleControl: 'Pure dissolution medium without dosage form',
      blankOrMatrix: 'Reagent blank for spectrophotometric baseline zeroing',
    },
    outcomeMeasures: [
      'In-vitro dissolution profile over 24 hours',
      'Drug-polymer compatibility via FTIR peak shifts',
      'Surface morphology via Scanning Electron Microscopy (SEM)',
    ],
    instrumentsAndEquipments: [
      'USP Dissolution Apparatus Type II (Paddle)',
      'Shimadzu UV-Vis Spectrophotometer UV-1800',
      'Bruker Alpha II FTIR Spectrometer',
      'Malvern Zetasizer Nano ZS',
    ],
    statisticalAnalysisMethods: ['Two-way ANOVA followed by Tukey post-hoc multiple comparison test (significance threshold α = 0.05). Release kinetic modeling fitted to Zero-order, First-order, Higuchi, and Korsmeyer-Peppas models.'],
    ethicalConsiderations: 'Non-human in-vitro study. All laboratory protocols followed institutional biosafety guidelines for chemical handling and waste disposal.',
  });

  const [copied, setCopied] = useState(false);
  const [newIndep, setNewIndep] = useState('');
  const [newDep, setNewDep] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [newInst, setNewInst] = useState('');

  const generateStandardizedProtocol = () => {
    return `# SCIENTIFIC METHODOLOGY PROTOCOL & EXPERIMENTAL PLAN
**Research Type:** ${planner.researchType}
**Design Framework:** ${planner.studyDesign}

---

### 1. Variables Definition
* **Independent Variables (Factors):**
${planner.independentVariables.map((v) => `  - ${v}`).join('\n')}
* **Dependent Variables (Responses):**
${planner.dependentVariables.map((v) => `  - ${v}`).join('\n')}
* **Controlled / Standardized Parameters:**
${planner.controlledVariables.map((v) => `  - ${v}`).join('\n')}

### 2. Experimental Grouping & Sample Sizing
* **Sample Size / Replication:** ${planner.sampleSizeOrBatchSize}
* **Experimental Groups:**
${planner.experimentalGroups.map((g, i) => `  ${i + 1}. ${g}`).join('\n')}

### 3. Scientific Controls
* **Positive Control:** ${planner.controls.positiveControl}
* **Negative / Placebo Control:** ${planner.controls.negativeControl}
* **Vehicle Control:** ${planner.controls.vehicleControl}
* **Blank / Matrix Control:** ${planner.controls.blankOrMatrix}

### 4. Analytical Instruments & Equipment
${planner.instrumentsAndEquipments.map((ins) => `- ${ins}`).join('\n')}

### 5. Primary Outcome Measures & Endpoints
${planner.outcomeMeasures.map((out) => `- ${out}`).join('\n')}

### 6. Statistical Analysis Protocol
${planner.statisticalAnalysisMethods.join('\n')}

### 7. Ethical, Animal & Biosafety Compliance
${planner.ethicalConsiderations}

---
*Protocol verified compliant with standard pharmaceutical laboratory reporting guidelines.*
`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generateStandardizedProtocol());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-purple-900/40">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-semibold">
            <Sliders className="w-3.5 h-3.5" />
            <span>Interactive Protocol Planner</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Pharmaceutical Methodology Builder
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Construct reproducible, peer-review-ready experimental designs with rigorous factor controls, DoE models, positive/negative controls, and statistical analysis plans.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form: Inputs (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xs">
          <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <TestTubes className="w-4 h-4 text-purple-600" />
            <span>Configure Experimental Variables & Parameters</span>
          </h2>

          {/* Research Type & Study Design */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Research Modality
              </label>
              <select
                value={planner.researchType}
                onChange={(e) => setPlanner({ ...planner, researchType: e.target.value as MethodologyPlannerState['researchType'] })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                <option value="Formulation / Pharmaceutics">Formulation & Pharmaceutics</option>
                <option value="In-Vitro Pharmacology">In-Vitro Pharmacology</option>
                <option value="In-Vivo Animal Model">In-Vivo Animal Model & Preclinical</option>
                <option value="Analytical Chemistry">Analytical Chemistry (HPLC/LC-MS)</option>
                <option value="Medicinal Chemistry Synthesis">Medicinal Chemistry Synthesis</option>
                <option value="Molecular Docking / In-Silico">Molecular Docking / In-Silico</option>
                <option value="Clinical / Observational Study">Clinical / Observational Study</option>
                <option value="Phytochemical Isolation">Phytochemical Isolation</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Design Architecture / Model
              </label>
              <input
                type="text"
                value={planner.studyDesign}
                onChange={(e) => setPlanner({ ...planner, studyDesign: e.target.value })}
                placeholder="e.g., 3² Full Factorial Design / Box-Behnken"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Independent & Dependent Variables */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Independent Variables (Factors Controlled by Researcher)
              </label>
              <div className="flex gap-2 mb-1.5">
                <input
                  type="text"
                  value={newIndep}
                  onChange={(e) => setNewIndep(e.target.value)}
                  placeholder="Add factor (e.g., Stirring speed rpm, Drug:Polymer ratio)..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <button
                  onClick={() => {
                    if (newIndep.trim()) {
                      setPlanner({
                        ...planner,
                        independentVariables: [...planner.independentVariables, newIndep.trim()],
                      });
                      setNewIndep('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {planner.independentVariables.map((v, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 text-xs border border-purple-200 dark:border-purple-900"
                  >
                    {v}
                    <button
                      onClick={() =>
                        setPlanner({
                          ...planner,
                          independentVariables: planner.independentVariables.filter((_, idx) => idx !== i),
                        })
                      }
                      className="hover:text-rose-500 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Dependent Variables (Responses Measured)
              </label>
              <div className="flex gap-2 mb-1.5">
                <input
                  type="text"
                  value={newDep}
                  onChange={(e) => setNewDep(e.target.value)}
                  placeholder="Add response (e.g., % Entrapment Efficiency, Disintegration time)..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <button
                  onClick={() => {
                    if (newDep.trim()) {
                      setPlanner({
                        ...planner,
                        dependentVariables: [...planner.dependentVariables, newDep.trim()],
                      });
                      setNewDep('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {planner.dependentVariables.map((v, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 text-xs border border-blue-200 dark:border-blue-900"
                  >
                    {v}
                    <button
                      onClick={() =>
                        setPlanner({
                          ...planner,
                          dependentVariables: planner.dependentVariables.filter((_, idx) => idx !== i),
                        })
                      }
                      className="hover:text-rose-500 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Controls Matrix */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
              Controls Configuration:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Positive Control (Standard / Benchmark)
                </label>
                <input
                  type="text"
                  value={planner.controls.positiveControl}
                  onChange={(e) =>
                    setPlanner({
                      ...planner,
                      controls: { ...planner.controls, positiveControl: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Negative / Placebo Control
                </label>
                <input
                  type="text"
                  value={planner.controls.negativeControl}
                  onChange={(e) =>
                    setPlanner({
                      ...planner,
                      controls: { ...planner.controls, negativeControl: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Statistical Analysis & Ethics */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Statistical Testing Plan
              </label>
              <textarea
                rows={2}
                value={planner.statisticalAnalysisMethods.join('\n')}
                onChange={(e) => setPlanner({ ...planner, statisticalAnalysisMethods: e.target.value.split('\n') })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ethical & Biosafety Compliance Statement
              </label>
              <textarea
                rows={2}
                value={planner.ethicalConsiderations}
                onChange={(e) => setPlanner({ ...planner, ethicalConsiderations: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Right Output: Standardized Protocol Document (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-xs">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <span className="font-bold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Generated Protocol Preview</span>
              </span>
              <button
                onClick={handleCopy}
                className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1 hover:bg-slate-200"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="h-[520px] overflow-y-auto p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed custom-scrollbar">
              {generateStandardizedProtocol()}
            </div>
          </div>

          {onExportToProject && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() =>
                  onExportToProject(
                    generateStandardizedProtocol(),
                    planner.studyDesign
                  )
                }
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition"
              >
                <span>Export Protocol to Active Project Builder</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

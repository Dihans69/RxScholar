import React, { useState } from 'react';
import { VirtualExperimentRun } from '../../types/equipment3d';
import {
  Play,
  RotateCcw,
  CheckCircle,
  XCircle,
  FileText,
  AlertTriangle,
  Download,
  BookOpen,
  Sliders,
  TrendingUp,
} from 'lucide-react';

interface VirtualPracticalLabProps {
  experiments: VirtualExperimentRun[];
  activeExperimentId?: string;
  onSelectExperiment?: (id: string) => void;
  onPracticalCompleted?: (practicalId: string, apparatusId: string) => void;
}

export const VirtualPracticalLab: React.FC<VirtualPracticalLabProps> = ({
  experiments,
  activeExperimentId,
  onSelectExperiment,
  onPracticalCompleted,
}) => {
  const [selectedExpId, setSelectedExpId] = useState<string>(
    activeExperimentId || experiments[0]?.id || ''
  );

  const currentExp = experiments.find((e) => e.id === selectedExpId) || experiments[0];

  // Parameter values state
  const [paramValues, setParamValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    if (currentExp) {
      currentExp.parameters.forEach((p) => {
        initial[p.id] = p.defaultValue;
      });
    }
    return initial;
  });

  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [isRunning, setIsRunning] = useState(false);

  // When changing experiment, reset params
  const handleExperimentChange = (id: string) => {
    setSelectedExpId(id);
    if (onSelectExperiment) onSelectExperiment(id);
    const target = experiments.find((e) => e.id === id);
    if (target) {
      const initial: Record<string, number> = {};
      target.parameters.forEach((p) => {
        initial[p.id] = p.defaultValue;
      });
      setParamValues(initial);
      setSimulationResult(null);
    }
  };

  const handleParamChange = (paramId: string, val: number) => {
    setParamValues((prev) => ({ ...prev, [paramId]: val }));
  };

  const handleRunSimulation = () => {
    if (!currentExp) return;
    setIsRunning(true);
    setTimeout(() => {
      const result = currentExp.runSimulation(paramValues);
      setSimulationResult(result);
      setIsRunning(false);
      onPracticalCompleted?.(currentExp.id, currentExp.apparatusId);
    }, 350);
  };

  const handleReset = () => {
    if (!currentExp) return;
    const initial: Record<string, number> = {};
    currentExp.parameters.forEach((p) => {
      initial[p.id] = p.defaultValue;
    });
    setParamValues(initial);
    setSimulationResult(null);
  };

  const handleDownloadReport = () => {
    if (!currentExp || !simulationResult) return;
    const reportText = `
========================================================================
RXSCHOLAR VIRTUAL PHARMACEUTICAL PRACTICAL LABORATORY REPORT
========================================================================
PRACTICAL TITLE: ${currentExp.title}
APPARATUS: ${currentExp.apparatusName}
REGULATORY BENCHMARK: ${currentExp.pharmacopoeiaGuideline}
DATE: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}

OBJECTIVE:
${currentExp.objective}

EXPERIMENTAL PARAMETERS CONFIGURED:
${currentExp.parameters.map((p) => `- ${p.name}: ${paramValues[p.id]} ${p.unit}`).join('\n')}

SIMULATED RUN OUTCOME:
Status: ${simulationResult.passFailStatus}
Key Metric: ${simulationResult.metricResult}

SCIENTIFIC ASSESSMENT:
${simulationResult.scientificAssessment}

TECHNICAL FOOTNOTE:
${simulationResult.notes}
========================================================================
`;
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentExp.id}-lab-report.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!currentExp) {
    return <div className="p-6 text-slate-400">No virtual experiments registered.</div>;
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* HEADER & EXPERIMENT SELECTOR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
            <Sliders className="w-4 h-4" />
            <span>Virtual Practical Simulator (In-Silico Pharmacopoeia Testing)</span>
          </div>
          <h2 className="text-xl font-bold text-slate-100">{currentExp.title}</h2>
          <p className="text-xs text-slate-400 mt-0.5">Apparatus: {currentExp.apparatusName}</p>
        </div>

        {/* Experiment quick selector cards + dropdown */}
        <div className="flex items-center gap-2">
          <select
            id="select-experiment-dropdown"
            value={selectedExpId}
            onChange={(e) => handleExperimentChange(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
          >
            {experiments.map((exp) => (
              <option key={exp.id} value={exp.id}>
                {exp.practicalCategory ? `[${exp.practicalCategory}] ` : ''}{exp.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* QUICK MODULE STRIP FOR ALL 10 PRACTICALS */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {experiments.map((exp) => (
          <button
            key={exp.id}
            onClick={() => handleExperimentChange(exp.id)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap border transition-colors ${
              exp.id === currentExp.id
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {exp.title}
          </button>
        ))}
      </div>

      {/* SCIENTIFIC HONESTY & EDUCATIONAL BOUNDARY */}
      <div className="bg-amber-950/25 border border-amber-500/30 rounded-xl px-4 py-2.5 text-[11px] text-amber-200 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          <strong>Educational Simulation Notice:</strong> Mathematical kinetic &amp; pharmacopoeial trend curves are for conceptual training only and do not substitute for institutional lab SOPs or physical GMP testing.
        </span>
      </div>

      {/* REGULATORY NOTICE & OBJECTIVE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-950/60 border border-slate-800/80 p-4 rounded-xl space-y-1.5">
          <span className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Experimental Objective
          </span>
          <p className="text-xs text-slate-300 leading-relaxed">{currentExp.objective}</p>
          {currentExp.steps && currentExp.steps.length > 0 && (
            <ol className="list-decimal list-inside text-[11px] text-slate-400 pt-2 space-y-0.5">
              {currentExp.steps.map((st, idx) => (
                <li key={idx}>{st}</li>
              ))}
            </ol>
          )}
        </div>

        <div className="bg-amber-950/20 border border-amber-800/30 p-4 rounded-xl space-y-1.5">
          <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Official Pharmacopoeia Benchmark
          </span>
          <p className="text-xs text-amber-200/90 leading-relaxed">{currentExp.pharmacopoeiaGuideline}</p>
        </div>
      </div>

      {/* PARAMETERS CONFIGURATION PANEL */}
      <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-400" />
            Configure Critical Process Parameters (CPPs)
          </h3>
          <button
            onClick={handleReset}
            className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {currentExp.parameters.map((param) => {
            const currentVal = paramValues[param.id] ?? param.defaultValue;
            return (
              <div key={param.id} className="bg-slate-900 p-3.5 rounded-xl border border-slate-800/80 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-300 font-medium">{param.name}</span>
                  <span className="font-mono text-sky-400 font-bold bg-sky-950/50 px-2 py-0.5 rounded-md border border-sky-800/40">
                    {currentVal} {param.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={param.min}
                  max={param.max}
                  step={param.step}
                  value={currentVal}
                  onChange={(e) => handleParamChange(param.id, parseFloat(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer h-1.5 bg-slate-700 rounded-lg"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>{param.min} {param.unit}</span>
                  <span>{param.max} {param.unit}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* RUN EXPERIMENT BUTTON */}
        <div className="pt-2 flex justify-end">
          <button
            id="btn-run-virtual-exp"
            onClick={handleRunSimulation}
            disabled={isRunning}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-500 hover:to-teal-500 text-white font-semibold text-xs shadow-lg shadow-sky-600/25 transition-all disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{isRunning ? 'Calculating Mathematical Kinetics...' : 'Execute In-Silico Practical'}</span>
          </button>
        </div>
      </div>

      {/* SIMULATION RESULTS VIEW */}
      {simulationResult && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-5 animate-in fade-in duration-300">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-3">
              {simulationResult.passFailStatus === 'PASS' ? (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
                  <CheckCircle className="w-4 h-4" />
                  <span>COMPLIES (PASS)</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold">
                  <XCircle className="w-4 h-4" />
                  <span>OUT OF SPECIFICATION (FAIL)</span>
                </div>
              )}
              <span className="text-sm font-bold text-slate-200">
                {simulationResult.metricResult}
              </span>
            </div>

            <button
              onClick={handleDownloadReport}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Lab Report</span>
            </button>
          </div>

          {/* SIMULATION CHART */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1 font-semibold text-slate-300">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                Kinetic Profile Curve
              </span>
              <span className="text-[11px] text-slate-500">
                Noyes-Whitney / Compendial Model
              </span>
            </div>

            {/* SVG Visualizer Chart */}
            <div className="h-44 w-full bg-slate-900/90 rounded-xl p-3 border border-slate-800 relative flex items-end">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 400 120">
                {/* Grid lines */}
                <line x1="0" y1="30" x2="400" y2="30" stroke="#334155" strokeDasharray="3 3" />
                <line x1="0" y1="60" x2="400" y2="60" stroke="#334155" strokeDasharray="3 3" />
                <line x1="0" y1="90" x2="400" y2="90" stroke="#334155" strokeDasharray="3 3" />

                {/* 80% compendial threshold line for dissolution */}
                {currentExp.id === 'exp-dissolution-test' && (
                  <g>
                    <line x1="0" y1="24" x2="400" y2="24" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 2" />
                    <text x="310" y="20" fill="#10b981" fontSize="9" fontWeight="bold">
                      Q = 80% Target
                    </text>
                  </g>
                )}

                {/* Data polyline */}
                {simulationResult.chartData && simulationResult.chartData.length > 0 && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="3"
                      points={simulationResult.chartData
                        .map((d: any, idx: number) => {
                          const x = (idx / (simulationResult.chartData.length - 1)) * 380 + 10;
                          const maxVal = currentExp.id === 'exp-hplc-assay' ? 1000 : 100;
                          const y = 110 - (d.value / maxVal) * 100;
                          return `${x},${Math.max(10, Math.min(115, y))}`;
                        })
                        .join(' ')}
                    />
                    {simulationResult.chartData.map((d: any, idx: number) => {
                      const x = (idx / (simulationResult.chartData.length - 1)) * 380 + 10;
                      const maxVal = currentExp.id === 'exp-hplc-assay' ? 1000 : 100;
                      const y = 110 - (d.value / maxVal) * 100;
                      return (
                        <circle
                          key={idx}
                          cx={x}
                          cy={Math.max(10, Math.min(115, y))}
                          r="3.5"
                          fill="#38bdf8"
                          stroke="#0c4a6e"
                          strokeWidth="1.5"
                        />
                      );
                    })}
                  </>
                )}
              </svg>
            </div>

            {/* Data summary table */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-2">
              {simulationResult.chartData.map((pt: any, i: number) => (
                <div key={i} className="bg-slate-900 p-1.5 rounded-lg border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 truncate">{pt.label}</div>
                  <div className="text-xs font-mono font-bold text-sky-400">{pt.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* SCIENTIFIC ASSESSMENT & ROOT CAUSE */}
          <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-sky-400" />
              Pharmacopoeial Evaluation & Scientific Rationale
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {simulationResult.scientificAssessment}
            </p>
            <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-800">
              {simulationResult.notes}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

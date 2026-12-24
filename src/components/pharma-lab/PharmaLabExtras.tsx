import React, { useState } from 'react';
import {
  Activity,
  Bot,
  Calculator,
  ClipboardList,
  FlaskConical,
  Microscope,
  Send,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import {
  CHARACTERIZATION_WORKFLOWS,
  FORMULATION_GUIDES,
  PRACTICAL_EXPERIMENTS_LIBRARY,
} from '../../data/pharmaLabPhase1Data';
import { runPharmaCalculation } from '../../lib/pharmaCalcEngine';
import { PharmaLabService } from '../../services/pharmaLabService';
import type {
  PharmaCalcResult,
  PharmaLabAIResponse,
  PharmaLabAITaskType,
  PharmaLabTopic,
} from '../../types/pharmaLab';

const LazyLegacySST = React.lazy(() =>
  import('./PharmaLabKnowledgeBaseView').then((m) => ({ default: m.PharmaLabKnowledgeBaseView }))
);

// --- Chromatography Lab (Preserves Phase 2 SST anchor) ---
export const ChromatographyLabSection: React.FC<{
  topics: PharmaLabTopic[];
  onOpenTopic: (id: string) => void;
  onOpenCalculator: (id: string) => void;
  onOpenHplcSst?: () => void;
  onOpenChromatogramAnalyzer?: () => void;
  onOpenGcHptlcCenter?: () => void;
}> = ({ topics, onOpenTopic, onOpenCalculator, onOpenHplcSst, onOpenChromatogramAnalyzer, onOpenGcHptlcCenter }) => {
  const [showLegacySST, setShowLegacySST] = useState(false);
  const chromTopics = topics.filter((t) =>
    ['hplc', 'uplc', 'gas-chromatography', 'tlc', 'hptlc'].includes(t.id)
  );
  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider font-semibold text-teal-600 dark:text-teal-400">
            Phase 2 & 3 Active
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            Chromatography Laboratory, Chromatogram Analyzer & HPLC SST
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Explore HPLC, UPLC, GC, TLC, and HPTLC monographs, launch the Phase 3 Chromatogram Analyzer & Peak Integration Engine (CSV/XLSX/TXT/JSON), or evaluate SST compliance in Phase 2.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenChromatogramAnalyzer && (
            <button
              type="button"
              onClick={onOpenChromatogramAnalyzer}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              Open Chromatogram Analyzer →
            </button>
          )}
          {onOpenHplcSst && (
            <button
              type="button"
              onClick={onOpenHplcSst}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              Open HPLC SST Engine →
            </button>
          )}
          {onOpenGcHptlcCenter && (
            <button
              type="button"
              onClick={onOpenGcHptlcCenter}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
            >
              Open Advanced GC & HPTLC Center →
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowLegacySST((s) => !s)}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
          >
            {showLegacySST ? 'Hide Reference Guide' : 'USP <621> Reference Guide'}
          </button>
        </div>
      </div>

      {showLegacySST && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <React.Suspense fallback={<div className="p-6 text-center text-sm text-slate-500">Loading SST workspace...</div>}>
            <LazyLegacySST />
          </React.Suspense>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {chromTopics.map((t) => (
          <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-3">{t.definition}</p>
            </div>
            <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold">
              <button type="button" onClick={() => onOpenTopic(t.id)} className="text-teal-700 dark:text-teal-400 hover:underline">
                Open Monograph
              </button>
              {t.relatedCalculatorIds[0] && (
                <button type="button" onClick={() => onOpenCalculator(t.relatedCalculatorIds[0])} className="text-indigo-700 dark:text-indigo-400 hover:underline">
                  Run Calc
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Drug Characterization ---
export const DrugCharacterizationSection: React.FC<{ onOpenInstrument: (id: string) => void }> = ({ onOpenInstrument }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    {CHARACTERIZATION_WORKFLOWS.map((wf) => (
      <div key={wf.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400">
          <Microscope className="w-4 h-4" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{wf.title}</h3>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{wf.summary}</p>
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {wf.instruments.map((instId) => (
            <button
              key={instId}
              type="button"
              onClick={() => onOpenInstrument(instId)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 hover:border-teal-500"
            >
              {instId.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    ))}
  </div>
);

// --- Formulation Development ---
export const FormulationDevSection: React.FC<{ onOpenCalculator: (id: string) => void }> = ({ onOpenCalculator }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {FORMULATION_GUIDES.map((g) => (
        <div key={g.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="text-[11px] font-mono uppercase font-semibold text-teal-600 dark:text-teal-400">{g.stage}</div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{g.title}</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{g.notes}</p>
        </div>
      ))}
    </div>
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="text-xs text-slate-700 dark:text-slate-300">
        Launch verified formulation calculators directly:
      </div>
      <div className="flex flex-wrap gap-2">
        {[
          ['formulation-percent-comp', '% Composition'],
          ['batch-scaling', 'Batch Scaling'],
          ['yield-and-loss', 'Yield & Loss'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onOpenCalculator(id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <Calculator className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>
    </div>
  </div>
);

// --- Practical Experiments ---
export const PracticalExperimentsSection: React.FC<{
  onOpenCalculator: (id: string) => void;
  onOpenTopic: (id: string) => void;
}> = ({ onOpenCalculator, onOpenTopic }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    {PRACTICAL_EXPERIMENTS_LIBRARY.map((exp) => (
      <div key={exp.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] text-teal-600 dark:text-teal-400">{exp.code} · {exp.category}</div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{exp.title}</h3>
          </div>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {exp.difficulty}
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">{exp.aim}</p>
        <div className="font-mono text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-slate-800 dark:text-slate-200">
          {exp.keyFormula}
        </div>
        <div className="text-[11px] text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          {exp.safetyNote}
        </div>
        <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold">
          <button type="button" onClick={() => onOpenTopic(exp.linkedTopicId)} className="text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1">
            <ClipboardList className="w-3.5 h-3.5" /> Theory & Procedure
          </button>
          <button type="button" onClick={() => onOpenCalculator(exp.linkedCalculatorId)} className="text-indigo-700 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">
            <Calculator className="w-3.5 h-3.5" /> Open Calculator
          </button>
        </div>
      </div>
    ))}
  </div>
);

// --- Research Data Analysis ---
export const ResearchDataAnalysisSection: React.FC = () => {
  const [seriesText, setSeriesText] = useState('99.4, 100.1, 99.8, 100.3, 99.7, 100.0');
  const [result, setResult] = useState<PharmaCalcResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runStats = () => {
    setError(null);
    try {
      setResult(runPharmaCalculation('precision-stats', { values: seriesText, rsdLimit: 2.0 }));
    } catch (err: any) {
      setResult(null);
      setError(err?.message || 'Invalid series.');
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-teal-600" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Quick Research Data Analysis</h2>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Paste comma-, space-, or newline-separated numerical observations to compute Mean, Sample SD, Variance, SE, Min–Max Range, and %RSD using the verified calculation engine.
      </p>
      <textarea
        rows={3}
        value={seriesText}
        onChange={(e) => setSeriesText(e.target.value)}
        className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
      />
      <button
        type="button"
        onClick={runStats}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
      >
        <Activity className="w-4 h-4" /> Analyze Series
      </button>
      {error && <div className="text-xs text-rose-600 dark:text-rose-400">{error}</div>}
      {result && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-lg p-3">
            <div className="text-[11px] text-teal-700 dark:text-teal-300">{result.primaryLabel}</div>
            <div className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
              {result.primaryFormatted}{result.primaryUnit}
            </div>
          </div>
          {result.secondaryMetrics.map((m, i) => (
            <div key={i} className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
              <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">{m.value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// --- AI Pharma Lab Assistant ---
export const PharmaLabAIAssistantSection: React.FC<{ isAuthenticated: boolean; aiEnabled: boolean }> = ({
  isAuthenticated,
  aiEnabled,
}) => {
  const [taskType, setTaskType] = useState<PharmaLabAITaskType>('concept_explanation');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<PharmaLabAIResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    if (!isAuthenticated) {
      setError('Please sign in to use the AI Pharma Lab Assistant.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await PharmaLabService.askAI({ taskType, prompt });
      setResponse(res.response);
    } catch (err: any) {
      setError(err?.message || 'AI request failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!aiEnabled) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-600 dark:text-slate-400">
        The AI Pharma Lab Assistant is currently disabled by administrator settings.
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Bot className="w-5 h-5 text-teal-600" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Pharma Lab Assistant</h2>
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
        <select
          value={taskType}
          onChange={(e) => setTaskType(e.target.value as PharmaLabAITaskType)}
          className="w-full sm:w-72 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
        >
          <option value="concept_explanation">Concept Explanation</option>
          <option value="calculation_walkthrough">Calculation Walkthrough</option>
          <option value="troubleshooting">Analytical Troubleshooting</option>
          <option value="experiment_design">Experiment Design</option>
          <option value="data_interpretation">Data Interpretation</option>
          <option value="instrument_guide">Instrument Guide</option>
        </select>
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask about HPLC tailing troubleshooting, dissolution volume correction, Karl Fischer moisture drift, or Beer-Lambert linearity..."
          className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-60"
        >
          <Send className="w-3.5 h-3.5" />
          {loading ? 'Analyzing...' : 'Ask Assistant'}
        </button>
      </form>
      {error && <div className="text-xs text-rose-600 dark:text-rose-400">{error}</div>}
      {response && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/60">
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Source: {response.source}{response.model ? ` (${response.model})` : ''}
          </div>
          <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {response.answer}
          </div>
          {response.keyPoints.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              {response.keyPoints.map((kp, i) => <li key={i}>{kp}</li>)}
            </ul>
          )}
          <div className="text-[11px] text-amber-700 dark:text-amber-400 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-start gap-1.5">
            <FlaskConical className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            {response.disclaimer}
          </div>
        </div>
      )}
    </div>
  );
};

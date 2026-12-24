import React, { useMemo, useState } from 'react';
import { GraduationCap, Search, Sparkles, Wrench } from 'lucide-react';
import { SST_TROUBLESHOOTING_LIBRARY } from '../../../data/hplcSstSeedData';
import { HplcSstService } from '../../../services/hplcSstService';
import type {
  SSTAIResponse,
  SSTAITaskType,
  SSTAnalysisRecord,
} from '../../../types/hplcSst';

interface Props {
  mode: 'troubleshooting' | 'learning';
  activeAnalysis: SSTAnalysisRecord | null;
  aiEnabled: boolean;
}

const LEARNING_CARDS = [
  {
    title: 'Precision (%RSD) — Sample SD (ddof=1)',
    formula: '%RSD = (SD / x̄) × 100',
    desc: 'Measures injection repeatability across valid standard replicates (typically n=5 or n=6 when required by the approved method). Uses sample standard deviation with denominator n−1.',
  },
  {
    title: 'Resolution (Rs) — Never Mix Widths',
    formula: 'Rs = 2(tR2−tR1)/(W1+W2)  OR  1.18(tR2−tR1)/(W0.5,1+W0.5,2)',
    desc: 'Quantifies peak separation between two adjacent analytes. Baseline tangent width (W) and half-height width (W0.5) must never be mixed in the same calculation.',
  },
  {
    title: 'Theoretical Plate Count (N) & HETP (H)',
    formula: 'N = 16(tR/W)²  OR  5.54(tR/W0.5)²;  H = L/N',
    desc: 'Evaluates column efficiency. Higher N and lower HETP (H, in µm) indicate sharper, better-packed chromatographic bands.',
  },
  {
    title: 'USP Tailing Factor (T)',
    formula: 'T = W0.05 / (2f)',
    desc: 'Measured strictly at 5% of peak height. T = 1.0 denotes a symmetric Gaussian peak; T > 1.0 indicates tailing; T < 1.0 indicates fronting.',
  },
  {
    title: "Retention Factor (k') & Selectivity (α)",
    formula: "k' = (tR−t0)/t0;  α = k'2/k'1",
    desc: 'Requires a measured hold-up time (t0). Do not assume t0 when calculating retention factor or selectivity on real analytical runs.',
  },
  {
    title: 'Signal-to-Noise Ratio (S/N)',
    formula: 'S/N = 2H / h',
    desc: 'Used for trace/impurity detection limits. Only calculated when baseline peak-to-peak noise height (h > 0) is supplied.',
  },
];

export const SstTroubleshootingAndLearning: React.FC<Props> = ({
  mode,
  activeAnalysis,
  aiEnabled,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [aiTask, setAiTask] = useState<SSTAITaskType>('explain_failure');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<SSTAIResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const filteredProblems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SST_TROUBLESHOOTING_LIBRARY.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.problem.toLowerCase().includes(q) ||
        p.symptoms.some((s) => s.toLowerCase().includes(q)) ||
        p.potentialCauses.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const askAI = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const ctx = activeAnalysis
        ? JSON.stringify({
            code: activeAnalysis.analysisCode,
            type: activeAnalysis.analysisType,
            method: `${activeAnalysis.methodId} v${activeAnalysis.methodVersion}`,
            overallStatus: activeAnalysis.evaluation?.overallTechnicalStatus,
            calculations: activeAnalysis.calculations
              .filter((c) => c.available)
              .map((c) => ({ name: c.parameterName, value: c.formattedValue, unit: c.unit, convention: c.convention })),
            warnings: activeAnalysis.evaluation?.warnings || [],
          })
        : undefined;
      const res = await HplcSstService.askAI({ taskType: aiTask, prompt: aiPrompt, context: ctx });
      setAiResult(res);
    } catch (e: any) {
      setAiError(e?.message || 'AI request failed.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {mode === 'troubleshooting' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-teal-600" />
                HPLC SST Troubleshooting Library (16 Problems)
              </h3>
              <p className="text-xs text-slate-500">Structured diagnostic workflows ordered from rapid checks to corrective & preventive actions.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search symptom or cause…"
                  className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {['All', 'Precision', 'Retention', 'Resolution', 'Peak Shape', 'Baseline', 'Pressure', 'Hardware'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredProblems.map((item) => (
              <div key={item.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.problem}</h4>
                  <span className="text-[10px] font-mono uppercase text-teal-700 dark:text-teal-400">{item.category}</span>
                </div>
                <div className="text-[11px] space-y-1.5">
                  <div><strong className="text-slate-700 dark:text-slate-300">Symptoms:</strong> <span className="text-slate-600 dark:text-slate-400">{item.symptoms.join('; ')}</span></div>
                  <div><strong className="text-slate-700 dark:text-slate-300">Likely Causes:</strong> <span className="text-slate-600 dark:text-slate-400">{item.potentialCauses.join('; ')}</span></div>
                  <div><strong className="text-slate-700 dark:text-slate-300">Investigation Sequence:</strong> <span className="text-slate-600 dark:text-slate-400">{item.investigationSequence.join(' → ')}</span></div>
                  <div><strong className="text-slate-700 dark:text-slate-300">Corrective Actions:</strong> <span className="text-slate-600 dark:text-slate-400">{item.correctiveActions.join('; ')}</span></div>
                  <div><strong className="text-slate-700 dark:text-slate-300">Preventive:</strong> <span className="text-slate-600 dark:text-slate-400">{item.preventiveActions.join('; ')}</span></div>
                  <div className="text-[10px] text-slate-400 pt-1">Ref: {item.references.join(' · ')}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-teal-600" />
              SST Learning Center
            </h3>
            <p className="text-xs text-slate-500">Core USP &lt;621&gt; / Ph. Eur. 2.2.46 system suitability formulas and interpretation conventions.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {LEARNING_CARDS.map((card) => (
              <div key={card.title} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">{card.title}</div>
                <div className="font-mono text-[11px] text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 rounded px-2 py-1">{card.formula}</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI HPLC SST Assistant (Shared across Troubleshooting & Learning) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-teal-600" />
              AI HPLC SST Assistant
            </h4>
            <p className="text-[11px] text-slate-500">
              Explains calculations & failures using actual context. Never invents data, limits, or approvals.
            </p>
          </div>
          <select
            value={aiTask}
            onChange={(e) => setAiTask(e.target.value as SSTAITaskType)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            <option value="explain_failure">Explain Failure</option>
            <option value="rsd_calculation">Walk Through %RSD</option>
            <option value="troubleshooting">Troubleshooting Plan</option>
            <option value="missing_parameters">Audit Missing Inputs</option>
            <option value="draft_report">Draft Report Summary</option>
            <option value="simple_explanation">Simple Student Explanation</option>
            <option value="viva_questions">Generate Viva Questions</option>
          </select>
        </div>

        <div className="flex gap-2">
          <input
            disabled={!aiEnabled}
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder={aiEnabled ? 'Ask about tailing factor, high %RSD, or the active analysis…' : 'AI assistant disabled by admin settings.'}
            className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <button
            type="button"
            disabled={!aiEnabled || aiLoading || !aiPrompt.trim()}
            onClick={askAI}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {aiLoading ? 'Thinking…' : 'Ask AI'}
          </button>
        </div>

        {aiError && <div className="text-xs text-rose-600 dark:text-rose-400">{aiError}</div>}

        {aiResult && (
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>Source: {aiResult.source}{aiResult.model ? ` (${aiResult.model})` : ''}</span>
            </div>
            <div className="whitespace-pre-wrap text-slate-800 dark:text-slate-200 leading-relaxed">{aiResult.answer}</div>
            {aiResult.formulasUsed.length > 0 && (
              <div className="font-mono text-[11px] text-teal-700 dark:text-teal-400 pt-1">
                Formulas: {aiResult.formulasUsed.join(' | ')}
              </div>
            )}
            <div className="text-[10px] text-amber-700 dark:text-amber-300 border-t border-slate-200 dark:border-slate-700 pt-2">
              {aiResult.disclaimer}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

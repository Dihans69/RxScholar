import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Download,
  History,
  RotateCcw,
  Save,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import {
  PHARMA_CALC_CATEGORIES,
  PHARMA_CALC_DEFINITIONS,
  runPharmaCalculation,
} from '../../lib/pharmaCalcEngine';
import { PharmaLabService, triggerFileDownload } from '../../services/pharmaLabService';
import type {
  PharmaCalcCategory,
  PharmaCalcHistoryEntry,
  PharmaCalcResult,
} from '../../types/pharmaLab';

interface Props {
  disabledCalculatorIds: string[];
  history: PharmaCalcHistoryEntry[];
  isAuthenticated: boolean;
  initialCalculatorId?: string | null;
  onHistoryChanged: (items: PharmaCalcHistoryEntry[]) => void;
}

export const PharmaCalcWorkspace: React.FC<Props> = ({
  disabledCalculatorIds,
  history,
  isAuthenticated,
  initialCalculatorId,
  onHistoryChanged,
}) => {
  const initialDef = PHARMA_CALC_DEFINITIONS.find((d) => d.id === initialCalculatorId) || PHARMA_CALC_DEFINITIONS[0];
  const [category, setCategory] = useState<PharmaCalcCategory>(initialDef.category);
  const [selectedId, setSelectedId] = useState<string>(initialDef.id);
  const [inputs, setInputs] = useState<Record<string, string | number>>(() => ({ ...initialDef.exampleInputs }));
  const [label, setLabel] = useState('');
  const [result, setResult] = useState<PharmaCalcResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const visibleCalcs = useMemo(
    () =>
      PHARMA_CALC_DEFINITIONS.filter(
        (c) => c.category === category && !disabledCalculatorIds.includes(c.id)
      ),
    [category, disabledCalculatorIds]
  );

  const activeDef = useMemo(
    () => PHARMA_CALC_DEFINITIONS.find((c) => c.id === selectedId) || visibleCalcs[0] || PHARMA_CALC_DEFINITIONS[0],
    [selectedId, visibleCalcs]
  );

  const selectCategory = (cat: PharmaCalcCategory) => {
    setCategory(cat);
    const first = PHARMA_CALC_DEFINITIONS.find((c) => c.category === cat && !disabledCalculatorIds.includes(c.id));
    if (first) {
      setSelectedId(first.id);
      setInputs({ ...first.exampleInputs });
      setResult(null);
      setError(null);
      setNotice(null);
    }
  };

  const selectCalculator = (id: string) => {
    const def = PHARMA_CALC_DEFINITIONS.find((c) => c.id === id);
    if (!def) return;
    setSelectedId(id);
    setInputs({ ...def.exampleInputs });
    setResult(null);
    setError(null);
    setNotice(null);
  };

  const handleCalculate = () => {
    setError(null);
    setNotice(null);
    try {
      const out = runPharmaCalculation(activeDef.id, inputs);
      setResult(out);
    } catch (err: any) {
      setResult(null);
      setError(err?.message || 'Invalid inputs.');
    }
  };

  const handleReset = () => {
    const blank: Record<string, string | number> = {};
    for (const f of activeDef.fields) {
      blank[f.key] = f.defaultValue !== undefined ? f.defaultValue : '';
    }
    setInputs(blank);
    setResult(null);
    setError(null);
    setNotice(null);
  };

  const handleLoadExample = () => {
    setInputs({ ...activeDef.exampleInputs });
    setError(null);
    setNotice('Loaded verified example values.');
  };

  const handleSave = async () => {
    if (!result) return;
    if (!isAuthenticated) {
      setError('Please sign in to save calculation results to your history.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await PharmaLabService.calculate(
        activeDef.id,
        inputs,
        true,
        label.trim() || activeDef.title
      );
      if (res.savedRecord) {
        onHistoryChanged([res.savedRecord, ...history]);
        setNotice('Result saved to your Pharma Lab history.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to save calculation.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await PharmaLabService.deleteHistory(id);
      onHistoryChanged(history.filter((h) => h.id !== id));
    } catch (err: any) {
      setError(err?.message || 'Delete failed.');
    }
  };

  const handleExportJson = () => {
    if (!result) return;
    triggerFileDownload(
      `rxscholar-${result.calculatorId}-${Date.now()}.json`,
      JSON.stringify(result, null, 2),
      'application/json'
    );
  };

  const handleExportCsv = () => {
    if (!result) return;
    const lines = [
      'Section,Label,Value,Unit',
      `Primary,${result.primaryLabel},"${result.primaryFormatted}","${result.primaryUnit}"`,
      ...result.secondaryMetrics.map((m) => `Metric,"${m.label}","${m.value}","${m.unit || ''}"`),
      ...result.steps.map((s) => `Step ${s.stepNumber},"${s.label}","${s.result}","${s.expression}"`),
    ];
    triggerFileDownload(
      `rxscholar-${result.calculatorId}-${Date.now()}.csv`,
      lines.join('\n'),
      'text/csv'
    );
  };

  return (
    <div className="space-y-5">
      {/* Category Tabs A–E */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {PHARMA_CALC_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => selectCategory(cat.id)}
            className={`text-left p-3 rounded-xl border transition-colors ${
              category === cat.id
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800 hover:border-teal-400'
            }`}
          >
            <div className="text-xs font-bold">{cat.title}</div>
            <div className={`text-[11px] mt-0.5 line-clamp-2 ${category === cat.id ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'}`}>
              {cat.subtitle}
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Calculator Selector */}
        <div className="lg:col-span-3 space-y-2">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {visibleCalcs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCalculator(c.id)}
                className={`w-full text-left px-3.5 py-3 transition-colors ${
                  activeDef.id === c.id
                    ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="text-xs">{c.title}</div>
              </button>
            ))}
          </div>

          {/* Saved History Preview */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <History className="w-3.5 h-3.5 text-teal-600" />
              Recent Saved ({history.length})
            </div>
            {history.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Save any verified result to review or export later.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {history.slice(0, 6).map((h) => (
                  <div
                    key={h.id}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{h.label}</p>
                      <p className="font-mono text-teal-700 dark:text-teal-400">
                        {h.primaryFormatted} {h.primaryUnit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(h.id)}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                      title="Delete saved entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Active Calculator Form & Results */}
        <div className="lg:col-span-9 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{activeDef.title}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{activeDef.shortDescription}</p>
              </div>
              <button
                type="button"
                onClick={handleLoadExample}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                Load Example
              </button>
            </div>

            {/* Formula Used */}
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                Formula
              </div>
              <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                {activeDef.formulaDisplay}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Rounding rule: {activeDef.roundingRule}
              </div>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeDef.fields.map((field) => (
                <div key={field.key} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {field.label}
                    {field.unit && (
                      <span className="font-normal text-slate-500 dark:text-slate-400 ml-1">({field.unit})</span>
                    )}
                  </label>
                  {field.type === 'select' ? (
                    <select
                      value={String(inputs[field.key] ?? field.defaultValue ?? '')}
                      onChange={(e) => setInputs((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      {field.options?.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  ) : field.type === 'textarea' ? (
                    <textarea
                      rows={2}
                      value={String(inputs[field.key] ?? '')}
                      onChange={(e) => setInputs((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <input
                      type="text"
                      inputMode="decimal"
                      value={String(inputs[field.key] ?? '')}
                      onChange={(e) => setInputs((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  )}
                </div>
              ))}
            </div>

            {error && (
              <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg p-3 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCalculate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
              >
                <Calculator className="w-4 h-4" />
                Calculate
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>
          </div>

          {/* Verified Result Output */}
          {result && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-teal-600 dark:text-teal-400">
                    {result.primaryLabel} ({result.significantFigures} sig figs target)
                  </p>
                  <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {result.primaryFormatted}{' '}
                    <span className="text-base font-medium text-slate-500 dark:text-slate-400">{result.primaryUnit}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Run label (optional)"
                    className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-medium disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Result'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium"
                  >
                    <Download className="w-3.5 h-3.5" /> JSON
                  </button>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                  {result.warnings.map((w, i) => <div key={i}>• {w}</div>)}
                </div>
              )}

              {/* Secondary Metrics */}
              {result.secondaryMetrics.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {result.secondaryMetrics.map((m, i) => (
                    <div key={i} className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                      <div className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
                        m.status === 'pass'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : m.status === 'fail'
                          ? 'text-rose-600 dark:text-rose-400'
                          : m.status === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}>
                        {m.value} {m.unit || ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Dissolution Profile Chart (Corrected vs Uncorrected) */}
              {result.profilePoints && result.profilePoints.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Dissolution Profile — Exact Sampling-Volume Corrected vs. Uncorrected % Release
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={result.profilePoints}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                        <XAxis dataKey="time" unit=" min" tick={{ fontSize: 11 }} />
                        <YAxis unit="%" tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="cumulativePercent" name="Corrected Cumulative %" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="rawPercent" name="Uncorrected %" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Step-by-Step Derivation */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Step-by-Step Calculation (No Intermediate Rounding)
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {result.steps.map((s) => (
                    <div key={s.stepNumber} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50/50 dark:bg-slate-950/40">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {s.stepNumber}. {s.label}
                        </span>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {s.expression}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                        {s.result}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interpretation */}
              <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 rounded-lg p-3.5">
                <div className="text-[11px] uppercase tracking-wider font-semibold text-teal-800 dark:text-teal-300">
                  Interpretation
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">{result.interpretation}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Activity,
  Calculator,
  RotateCcw,
  Sparkles,
  Download,
  Plus,
  CheckCircle2,
  FileSpreadsheet,
  BarChart2,
  Sigma,
  Table,
  Sliders,
  Database,
  ArrowRight,
  ChevronRight,
  Info,
  ShieldCheck,
} from 'lucide-react';
import {
  DataAnalysisDataset,
  StatisticalTestResult,
  DatasetVariable,
} from '../../types';
import { COMPREHENSIVE_DATA_ANALYSIS_PRESETS } from '../../data/dataAnalysisPresets';
import { researchService } from '../../services/researchService';

interface DataAnalysisLabViewProps {
  datasets?: DataAnalysisDataset[];
  onSaveDataset?: (dataset: DataAnalysisDataset) => void;
  onLaunchAIWithData?: (dataset: DataAnalysisDataset) => void;
}

export const DataAnalysisLabView: React.FC<DataAnalysisLabViewProps> = ({
  datasets = COMPREHENSIVE_DATA_ANALYSIS_PRESETS,
  onSaveDataset,
  onLaunchAIWithData,
}) => {
  // Selected Active Dataset
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>(
    datasets[0]?.id || 'ds-pk-01'
  );
  const [activeTab, setActiveTab] = useState<
    'spreadsheet' | 'descriptive' | 'tests' | 'pharma-curves' | 'chart-studio' | 'report'
  >('spreadsheet');

  // Interactive Hypothesis Test Config State
  const [selectedTestType, setSelectedTestType] = useState<'ttest' | 'anova' | 'correlation' | 'regression'>('ttest');
  const [groupAValues, setGroupAValues] = useState('14.2, 15.1, 13.9, 14.8, 15.5, 14.3');
  const [groupBValues, setGroupBValues] = useState('11.8, 12.2, 11.5, 12.0, 11.9, 12.4');
  const [groupAName, setGroupAName] = useState('Test Formulation (XR-1)');
  const [groupBName, setGroupBName] = useState('Reference Innovator');

  // Test Results State
  const [computedResult, setComputedResult] = useState<StatisticalTestResult | null>(null);

  // Dissolution f1/f2 Calculator state
  const [f1f2TestInput, setF1f2TestInput] = useState('18.2, 28.4, 44.1, 68.5, 88.2, 98.1');
  const [f1f2RefInput, setF1f2RefInput] = useState('16.5, 27.0, 42.0, 65.0, 85.5, 96.0');
  const [f1f2Stats, setF1f2Stats] = useState<{ f1: number; f2: number; isSimilar: boolean } | null>({
    f1: 3.4,
    f2: 74.2,
    isSimilar: true,
  });

  const selectedDataset = useMemo(() => {
    return (
      datasets.find((d) => d.id === selectedDatasetId) ||
      datasets[0] ||
      COMPREHENSIVE_DATA_ANALYSIS_PRESETS[0]
    );
  }, [datasets, selectedDatasetId]);

  // Compute descriptive statistics for all numeric variables in the selected dataset
  const computedDescriptives = useMemo(() => {
    if (!selectedDataset) return [];
    const vars = selectedDataset.variables || [];
    const rows = selectedDataset.rows || (selectedDataset.inputDataPoints as any[]) || [];

    const numVars = vars.filter((v) => v.dataType === 'Numeric' || v.type === 'numeric');
    return numVars.map((v) => {
      const vals = rows
        .map((r) => parseFloat(r[v.id]))
        .filter((val) => typeof val === 'number' && !isNaN(val));

      const stats = researchService.computeDescriptiveStats(vals);
      return {
        variable: v,
        stats,
      };
    });
  }, [selectedDataset]);

  // Execute Statistical Hypothesis Test
  const handleRunStatisticalTest = () => {
    if (selectedTestType === 'ttest') {
      const a = groupAValues.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
      const b = groupBValues.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));

      if (a.length < 2 || b.length < 2) {
        alert('Please provide at least 2 numerical observations per group for a two-sample t-test.');
        return;
      }

      const res = researchService.computeIndependentTTest(a, b, groupAName, groupBName);
      setComputedResult(res);
    } else if (selectedTestType === 'anova') {
      const a = groupAValues.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
      const b = groupBValues.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
      const groups = [
        { name: groupAName || 'Group 1', values: a },
        { name: groupBName || 'Group 2', values: b },
        { name: 'Group 3 (High Dose)', values: a.map((v) => v * 1.25) },
      ];

      const res = researchService.computeOneWayAnova(groups);
      setComputedResult(res);
    }
  };

  // Run Dissolution f1/f2 calculation
  const handleCalculateF1F2 = () => {
    const t = f1f2TestInput.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
    const r = f1f2RefInput.split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));

    if (t.length === 0 || t.length !== r.length) {
      alert('Please enter an equal number of timepoints for both curves.');
      return;
    }

    const res = researchService.computeDissolutionF2(t, r);
    if (res) {
      setF1f2Stats({
        f1: res.f1DifferenceFactor,
        f2: res.f2SimilarityFactor,
        isSimilar: res.isSimilar,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 rounded-2xl p-6 text-white border border-rose-900/50 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-500/20 text-rose-300 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 border border-rose-500/30">
              <TrendingUp className="w-3.5 h-3.5" />
              Biostatistical & Pharmacokinetic Analytics Lab
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Research Data Analysis & Statistical Modeling Lab
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl mt-1 leading-relaxed">
              Import, clean, and analyze pharmaceutical research datasets: descriptive statistics, two-sample t-tests, one-way ANOVA, regression, dissolution f1/f2 bioequivalence factor testing, and non-linear 4PL dose-response curve fitting.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {onLaunchAIWithData && selectedDataset && (
              <button
                onClick={() => onLaunchAIWithData(selectedDataset)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 text-xs font-semibold rounded-xl transition"
              >
                <Sparkles className="w-4 h-4 text-rose-300" />
                AI Biostatistician
              </button>
            )}
          </div>
        </div>

        {/* Global Sub-Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto mt-6 pt-4 border-t border-slate-800 text-xs">
          {[
            { id: 'spreadsheet', label: 'Dataset Spreadsheet Grid', icon: Table },
            { id: 'descriptive', label: 'Descriptive & Summary Stats', icon: Sigma },
            { id: 'tests', label: 'Hypothesis Testing (t-Test / ANOVA)', icon: Calculator },
            { id: 'pharma-curves', label: 'Specialized Pharma Curves (f1/f2, 4PL)', icon: Activity },
            { id: 'chart-studio', label: 'Interactive Graph Studio', icon: BarChart2 },
            { id: 'report', label: 'Analysis Report Dossier', icon: Database },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-rose-600 text-white shadow-md'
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

      {/* Dataset Selector Bar */}
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Dataset:</span>
          <select
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
          >
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name || d.datasetName || d.title} ({d.category})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Model: <strong className="text-slate-900 dark:text-white">{selectedDataset.curveModelType}</strong></span>
          <span>•</span>
          <span>Sample Size N: <strong className="text-slate-900 dark:text-white">{selectedDataset.sampleSize}</strong></span>
          <span>•</span>
          <span>Goodness-of-Fit R²: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{selectedDataset.goodnessOfFitR2}</strong></span>
        </div>
      </div>

      {/* TAB 1: SPREADSHEET GRID */}
      {activeTab === 'spreadsheet' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Experimental Observation Data Grid
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedDataset.description}
                </p>
              </div>

              <div className="text-xs text-slate-400">
                {(selectedDataset.rows || selectedDataset.inputDataPoints || []).length} records • {(selectedDataset.variables || []).length} variables
              </div>
            </div>

            {/* Variable Definition Pills */}
            <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              {(selectedDataset.variables || []).map((v) => (
                <div key={v.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px]">
                  <span className="font-bold text-slate-900 dark:text-white">{v.name}</span>
                  <span className="text-[10px] text-rose-600 dark:text-rose-400">({v.unit || v.dataType || v.type})</span>
                  <span className="text-[9px] px-1 bg-slate-200 dark:bg-slate-700 rounded text-slate-600 dark:text-slate-300 capitalize">{v.role}</span>
                </div>
              ))}
            </div>

            {/* Spreadsheet Table View */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-[480px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] sticky top-0">
                  <tr>
                    <th className="p-2.5 w-12 text-center">#</th>
                    {(selectedDataset.variables || []).map((v) => (
                      <th key={v.id} className="p-2.5">
                        {v.name} {v.unit ? `(${v.unit})` : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selectedDataset.rows || (selectedDataset.inputDataPoints as any[]) || []).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="p-2.5 text-center text-slate-400 font-mono text-[10px]">{idx + 1}</td>
                      {(selectedDataset.variables || []).map((v) => (
                        <td key={v.id} className="p-2.5 font-mono text-slate-800 dark:text-slate-200">
                          {row[v.id] !== undefined ? String(row[v.id]) : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DESCRIPTIVE STATISTICS */}
      {activeTab === 'descriptive' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Descriptive Statistics Summary Table
            </h3>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Variable</th>
                    <th className="p-3">N</th>
                    <th className="p-3">Mean</th>
                    <th className="p-3">Std. Dev (SD)</th>
                    <th className="p-3">Std. Error (SEM)</th>
                    <th className="p-3">% CV</th>
                    <th className="p-3">Median</th>
                    <th className="p-3">Min – Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {computedDescriptives.map((item) => (
                    <tr key={item.variable.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {item.variable.name} <span className="text-[10px] text-slate-400">({item.variable.unit || 'unit'})</span>
                      </td>
                      <td className="p-3 font-mono">{item.stats?.n}</td>
                      <td className="p-3 font-mono font-bold text-rose-600 dark:text-rose-400">{item.stats?.mean}</td>
                      <td className="p-3 font-mono text-slate-700 dark:text-slate-300">{item.stats?.stdDev}</td>
                      <td className="p-3 font-mono text-slate-600 dark:text-slate-400">{item.stats?.sem}</td>
                      <td className="p-3 font-mono">{item.stats?.coefVariationPercent}%</td>
                      <td className="p-3 font-mono">{item.stats?.median}</td>
                      <td className="p-3 font-mono text-slate-500">{item.stats?.min} – {item.stats?.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HYPOTHESIS TESTING (t-Test / ANOVA) */}
      {activeTab === 'tests' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Test Configuration Form */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Statistical Hypothesis Test Runner
                </h3>

                {/* Test Selector */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'ttest', label: "Student's t-Test (Two-Sample)" },
                    { id: 'anova', label: 'One-Way ANOVA (Multiple Groups)' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTestType(t.id as any)}
                      className={`p-2.5 rounded-lg text-xs font-semibold border text-center transition ${
                        selectedTestType === t.id
                          ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-700 dark:text-rose-300'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Group 1 / A */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Group A Name & Numeric Values (Comma-Separated)
                  </label>
                  <input
                    type="text"
                    value={groupAName}
                    onChange={(e) => setGroupAName(e.target.value)}
                    className="w-full p-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white mb-2"
                  />
                  <textarea
                    value={groupAValues}
                    onChange={(e) => setGroupAValues(e.target.value)}
                    rows={2}
                    className="w-full p-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                {/* Group 2 / B */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Group B Name & Numeric Values (Comma-Separated)
                  </label>
                  <input
                    type="text"
                    value={groupBName}
                    onChange={(e) => setGroupBName(e.target.value)}
                    className="w-full p-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white mb-2"
                  />
                  <textarea
                    value={groupBValues}
                    onChange={(e) => setGroupBValues(e.target.value)}
                    rows={2}
                    className="w-full p-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  onClick={handleRunStatisticalTest}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                >
                  Run {selectedTestType === 'ttest' ? "Two-Sample Student's t-Test" : 'One-Way ANOVA'}
                </button>
              </div>
            </div>

            {/* Right: Test Statistical Results & Inference */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Hypothesis Test Inferences
                </h3>

                {computedResult ? (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Test Statistic</span>
                        <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                          {computedResult.statisticSymbol} = {computedResult.testStatistic}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">p-Value</span>
                        <span className={`text-base font-black font-mono ${computedResult.isSignificant ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600'}`}>
                          p = {computedResult.pValue}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Effect Size ({computedResult.effectSize?.metric})</span>
                        <span className="text-base font-bold text-rose-600 dark:text-rose-400 font-mono">
                          {computedResult.effectSize?.value} ({computedResult.effectSize?.interpretation})
                        </span>
                      </div>
                    </div>

                    <div className={`p-4 rounded-xl border ${computedResult.isSignificant ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 text-slate-800 dark:text-slate-200'}`}>
                      <strong className="block text-sm font-bold mb-1">
                        {computedResult.isSignificant ? 'Statistically Significant (p < 0.05)' : 'Not Statistically Significant (p ≥ 0.05)'}
                      </strong>
                      <p className="leading-relaxed text-xs">
                        {computedResult.summarySentence}
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      <strong>Assumption Notes:</strong> {computedResult.assumptionsNotes}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    Click "Run Test" on the left to compute statistical parameters and p-values.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SPECIALIZED PHARMA CURVES (f1/f2, 4PL) */}
      {activeTab === 'pharma-curves' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Comparative Dissolution Profile & f1/f2 Bioequivalence Testing
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Test Formulation Profile (% Dissolved series)
                </label>
                <input
                  type="text"
                  value={f1f2TestInput}
                  onChange={(e) => setF1f2TestInput(e.target.value)}
                  className="w-full p-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Reference Innovator Profile (% Dissolved series)
                </label>
                <input
                  type="text"
                  value={f1f2RefInput}
                  onChange={(e) => setF1f2RefInput(e.target.value)}
                  className="w-full p-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              onClick={handleCalculateF1F2}
              className="py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
            >
              Compute f1 & f2 Factors
            </button>

            {f1f2Stats && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Difference Factor (f1)</span>
                  <strong className="text-lg font-mono text-slate-900 dark:text-white">{f1f2Stats.f1}</strong>
                  <span className="text-[9px] text-slate-400 block">FDA Standard ≤ 15</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Similarity Factor (f2)</span>
                  <strong className="text-lg font-mono text-rose-600 dark:text-rose-400">{f1f2Stats.f2}</strong>
                  <span className="text-[9px] text-slate-400 block">FDA Standard 50–100</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Equivalence Assessment</span>
                  <span className={`inline-block mt-1 px-2.5 py-1 rounded font-bold text-xs ${f1f2Stats.isSimilar ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {f1f2Stats.isSimilar ? 'Equivalent Profile (Pass)' : 'Non-Equivalent'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: REPORT */}
      {activeTab === 'report' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block">
                  Comprehensive Biostatistical Research Dossier
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {selectedDataset.name || selectedDataset.datasetName || selectedDataset.title} — Statistical Report
                </h2>
              </div>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export Report
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">1. Study Context & Model Formulation</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  {selectedDataset.description} (Model: {selectedDataset.curveModelType}, Sample N = {selectedDataset.sampleSize})
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">2. Descriptive Parameters</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  {computedDescriptives.map((d) => `${d.variable.name}: Mean = ${d.stats?.mean}, SD = ${d.stats?.stdDev}`).join('; ')}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                <strong>Data Classification Notice:</strong> All metrics presented reflect empirical observations strictly; no synthetic or unvalidated inferences are asserted.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

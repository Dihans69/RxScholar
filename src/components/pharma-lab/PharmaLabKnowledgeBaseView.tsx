import React, { useState, useMemo } from 'react';
import { LabInstrumentProfile } from '../../types';
import { LAB_INSTRUMENTS_DATABASE } from '../../data/pharmaLabData';
import {
  FlaskConical,
  Search,
  BookOpen,
  Settings,
  Layers,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Calculator,
  Activity,
  ShieldAlert,
  Sliders,
  Filter,
  Sparkles,
  RefreshCw,
  X,
  Gauge,
} from 'lucide-react';

type LabTab = 'instruments-kb' | 'sst-calculator' | 'safety-glp';

export const PharmaLabKnowledgeBaseView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LabTab>('instruments-kb');
  const [selectedInstrumentId, setSelectedInstrumentId] = useState<string>(
    LAB_INSTRUMENTS_DATABASE[0]?.id || 'hplc'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Selected Instrument
  const currentInstrument = useMemo(() => {
    return (
      LAB_INSTRUMENTS_DATABASE.find((inst) => inst.id === selectedInstrumentId) ||
      LAB_INSTRUMENTS_DATABASE[0]
    );
  }, [selectedInstrumentId]);

  // Filtered Instruments
  const filteredInstruments = useMemo(() => {
    return LAB_INSTRUMENTS_DATABASE.filter((inst) => {
      if (categoryFilter !== 'all' && inst.category !== categoryFilter) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const mName = inst.name.toLowerCase().includes(q);
        const mAbbr = inst.abbreviation.toLowerCase().includes(q);
        const mPrinciple = inst.principle.toLowerCase().includes(q);
        const mApp = inst.applications.some((a) => a.toLowerCase().includes(q));
        if (!mName && !mAbbr && !mPrinciple && !mApp) return false;
      }
      return true;
    });
  }, [categoryFilter, searchQuery]);

  // --- Interactive SST Calculator State ---
  // Resolution Calculator
  const [tr1, setTr1] = useState<number>(4.2);
  const [tr2, setTr2] = useState<number>(5.8);
  const [w1, setW1] = useState<number>(0.6);
  const [w2, setW2] = useState<number>(0.8);

  // Theoretical Plates Calculator
  const [plateTr, setPlateTr] = useState<number>(5.8);
  const [plateW05, setPlateW05] = useState<number>(0.18); // Width at half height

  // Tailing Factor Calculator
  const [w005, setW005] = useState<number>(0.42); // Total width at 5% height
  const [fDist, setFDist] = useState<number>(0.19); // Distance from peak front to midpoint at 5% height

  const sstCalculations = useMemo(() => {
    // Resolution Rs = 2*(tR2 - tR1) / (W1 + W2)
    const rs = (w1 + w2) > 0 ? (2 * (tr2 - tr1)) / (w1 + w2) : 0;
    const rsPass = rs >= 1.5;

    // Theoretical Plates N = 5.545 * (tR / W0.5)^2
    const n = plateW05 > 0 ? 5.545 * Math.pow(plateTr / plateW05, 2) : 0;
    const nPass = n >= 2000;

    // Tailing Factor T = W0.05 / (2 * f)
    const t = fDist > 0 ? w005 / (2 * fDist) : 0;
    const tPass = t >= 0.8 && t <= 1.5;

    return {
      resolution: Number(rs.toFixed(2)),
      resolutionPass: rsPass,
      plates: Math.round(n),
      platesPass: nPass,
      tailing: Number(t.toFixed(2)),
      tailingPass: tPass,
    };
  }, [tr1, tr2, w1, w2, plateTr, plateW05, w005, fDist]);

  return (
    <div className="space-y-6">
      {/* Educational & GLP Disclaimer */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex items-start gap-3.5 text-slate-300 text-xs sm:text-sm">
        <FlaskConical className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-white">Pharmaceutical Laboratory Knowledge Base: </span>
          Authoritative compendial reference for pharmaceutical analytical instrumentation (HPLC, UV-Vis, FTIR, Dissolution, Friability, pH Meter), system suitability criteria (USP &lt;621&gt;), method validation parameters (ICH Q2R2), sample preparation, and troubleshooting.
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-400">
              <FlaskConical className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Pharmaceutical Laboratory Knowledge Base
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Analytical Instrumentation, Operating Concepts, System Suitability Testing (SST), and Troubleshooting Matrices.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('instruments-kb')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'instruments-kb'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          Instruments Knowledge Base ({LAB_INSTRUMENTS_DATABASE.length})
        </button>

        <button
          onClick={() => setActiveTab('sst-calculator')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'sst-calculator'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <Calculator className="w-4 h-4 text-cyan-400" />
          Interactive SST & Compendial Calculator (USP &lt;621&gt;)
        </button>

        <button
          onClick={() => setActiveTab('safety-glp')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'safety-glp'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          Lab Safety & GLP Guidelines
        </button>
      </div>

      {/* ========================================================
          TAB 1: INSTRUMENTS KNOWLEDGE BASE
      ======================================================== */}
      {activeTab === 'instruments-kb' && (
        <div className="space-y-6">
          {/* Search & Category Filter */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across HPLC, UV-Vis, FTIR, Dissolution, Friability, pH Meter, SST, Troubleshooting..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-purple-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
              <span className="text-xs text-slate-400 font-medium mr-1">Category:</span>
              {['all', 'Chromatography', 'Spectroscopy', 'Physical & Compendial Testing', 'General Analytical'].map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                      categoryFilter === cat
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat === 'all' ? 'All Instruments' : cat}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Master Detail Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Instrument List (5 cols) */}
            <div className="lg:col-span-5 space-y-3 max-h-[750px] overflow-y-auto pr-1 custom-scrollbar">
              {filteredInstruments.map((inst) => {
                const isSelected = selectedInstrumentId === inst.id;
                return (
                  <div
                    key={inst.id}
                    onClick={() => setSelectedInstrumentId(inst.id)}
                    className={`p-3.5 rounded-xl border transition cursor-pointer text-left ${
                      isSelected
                        ? 'bg-purple-950/40 border-purple-500 shadow-md shadow-purple-950/50'
                        : 'bg-slate-900/70 border-slate-800 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-sm text-white">{inst.name}</span>
                      <span className="text-[10px] bg-purple-950/50 text-purple-300 px-2 py-0.5 rounded border border-purple-800/40 font-mono">
                        {inst.abbreviation}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {inst.principle}
                    </p>

                    <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="text-slate-400">{inst.category}</span>
                      <span className="text-purple-400 font-semibold flex items-center gap-0.5">
                        Instrument Dossier <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Instrument Detail View (7 cols) */}
            <div className="lg:col-span-7">
              {currentInstrument ? (
                <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-6 shadow-xl sticky top-4 max-h-[850px] overflow-y-auto custom-scrollbar">
                  {/* Header */}
                  <div className="border-b border-slate-800 pb-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-purple-400 bg-purple-950/60 px-2.5 py-0.5 rounded-full border border-purple-800/60">
                        {currentInstrument.category}
                      </span>
                      <span className="text-xs font-mono font-bold text-white bg-slate-800 px-2.5 py-0.5 rounded">
                        {currentInstrument.abbreviation}
                      </span>
                    </div>

                    <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {currentInstrument.name}
                    </h2>
                  </div>

                  {/* Principle */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      Fundamental Scientific Principle
                    </div>
                    <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {currentInstrument.principle}
                    </div>
                  </div>

                  {/* Working Concept */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                      <Sliders className="w-4 h-4" />
                      Working Concept & Operation
                    </div>
                    <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {currentInstrument.workingConcept}
                    </div>
                  </div>

                  {/* Components */}
                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Wrench className="w-4 h-4" />
                      Key Instrument Components & Specifications
                    </div>
                    <div className="space-y-2">
                      {currentInstrument.instrumentComponents.map((comp, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1 text-xs"
                        >
                          <div className="font-bold text-white flex items-center justify-between">
                            <span>{comp.name}</span>
                          </div>
                          <p className="text-slate-300">{comp.function}</p>
                          <div className="text-[11px] text-cyan-300 font-mono pt-1">
                            Specs: {comp.keySpecifications}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Applications */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Pharmaceutical QC / QA & Research Applications
                    </div>
                    <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                      {currentInstrument.applications.map((app, idx) => (
                        <li key={idx}>{app}</li>
                      ))}
                    </ul>
                  </div>

                  {/* System Suitability Parameters (SST) */}
                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Gauge className="w-4 h-4" />
                      System Suitability Testing (SST) & Compendial Acceptance Criteria
                    </div>
                    <div className="space-y-2">
                      {currentInstrument.importantParametersAndSST.map((sst, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between font-bold text-white">
                            <span>{sst.parameter}</span>
                            <span className="text-amber-300 font-mono text-[11px] bg-amber-950/40 px-2 py-0.5 rounded">
                              {sst.compendialStandardOrLimit}
                            </span>
                          </div>
                          <div className="text-slate-400 font-mono text-[11px]">
                            {sst.formulaOrCriteria}
                          </div>
                          <p className="text-slate-300 pt-0.5">{sst.clinicalSignificance}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sample Considerations */}
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs">
                    <div className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
                      Sample Preparation & Handling Guidelines
                    </div>
                    <p className="text-slate-300">
                      <strong>Preparation:</strong> {currentInstrument.sampleConsiderations.preparation}
                    </p>
                    <p className="text-slate-300">
                      <strong>Solvents / Diluents:</strong>{' '}
                      {currentInstrument.sampleConsiderations.solvents.join(', ')}
                    </p>
                    <p className="text-slate-300">
                      <strong>Filtration:</strong> {currentInstrument.sampleConsiderations.filtration}
                    </p>
                  </div>

                  {/* Troubleshooting Matrix */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Common Laboratory Errors & Troubleshooting
                    </div>
                    <div className="space-y-2">
                      {currentInstrument.commonErrorsAndTroubleshooting.map((err, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-rose-950/20 border border-rose-800/40 rounded-lg space-y-1 text-xs"
                        >
                          <div className="font-bold text-rose-300">{err.symptom}</div>
                          <div className="text-slate-300">
                            <strong>Probable Cause:</strong> {err.probableCause}
                          </div>
                          <div className="text-emerald-300">
                            <strong>Corrective Action:</strong> {err.correctiveAction}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Maintenance & Compendial References */}
                  <div className="border-t border-slate-800 pt-4 space-y-2 text-xs">
                    <div className="font-bold text-slate-400 uppercase tracking-wider">
                      Compendial Chapters & Standards
                    </div>
                    <div className="space-y-1">
                      {currentInstrument.references.map((ref, idx) => (
                        <div
                          key={idx}
                          className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-300"
                        >
                          <strong>{ref.pharmacopoeiaOrGuideline} {ref.chapterNumber}:</strong>{' '}
                          {ref.title}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: INTERACTIVE SST CALCULATOR (USP <621>)
      ======================================================== */}
      {activeTab === 'sst-calculator' && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <Calculator className="w-5 h-5 text-cyan-400" />
              Chromatographic System Suitability Testing (SST) Calculator (USP &lt;621&gt;)
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Calculate Column Theoretical Plates ($N$), Chromatographic Resolution ($R_s$), and Peak Tailing Factor ($T$) with instant pass/fail validation against pharmacopoeial thresholds.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              {/* 1. Resolution Calculator */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-400">
                    1. Chromatographic Resolution ($R_s$)
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Peak 1 Retention Time tR1 (min):
                    </label>
                    <input
                      type="number"
                      value={tr1}
                      onChange={(e) => setTr1(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Peak 2 Retention Time tR2 (min):
                    </label>
                    <input
                      type="number"
                      value={tr2}
                      onChange={(e) => setTr2(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Peak 1 Baseline Width $W_1$ (min):
                    </label>
                    <input
                      type="number"
                      value={w1}
                      onChange={(e) => setW1(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Peak 2 Baseline Width $W_2$ (min):
                    </label>
                    <input
                      type="number"
                      value={w2}
                      onChange={(e) => setW2(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Resolution $R_s$:</span>
                    <span className="text-base font-bold text-white font-mono">
                      {sstCalculations.resolution}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-[11px] font-bold ${
                      sstCalculations.resolutionPass ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {sstCalculations.resolutionPass
                      ? '✓ PASS (Rs ≥ 1.5 baseline separation)'
                      : '✗ FAIL (Rs < 1.5 peak overlap)'}
                  </div>
                </div>
              </div>

              {/* 2. Theoretical Plates Calculator */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-purple-400">
                    2. Column Efficiency ($N$ Plates)
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Analyte Retention Time $t_R$ (min):
                    </label>
                    <input
                      type="number"
                      value={plateTr}
                      onChange={(e) => setPlateTr(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Peak Width at Half-Height $W_{0.5}$ (min):
                    </label>
                    <input
                      type="number"
                      value={plateW05}
                      onChange={(e) => setPlateW05(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Plates ($N$):</span>
                    <span className="text-base font-bold text-white font-mono">
                      {sstCalculations.plates}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-[11px] font-bold ${
                      sstCalculations.platesPass ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {sstCalculations.platesPass
                      ? '✓ PASS (N ≥ 2000 plates/column)'
                      : '✗ FAIL (N < 2000 poor efficiency)'}
                  </div>
                </div>
              </div>

              {/* 3. Peak Tailing Factor Calculator */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    3. Peak Tailing Factor ($T$)
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Total Peak Width at 5% Height $W_{0.05}$ (min):
                    </label>
                    <input
                      type="number"
                      value={w005}
                      onChange={(e) => setW005(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">
                      Front Half-Width at 5% Height $f$ (min):
                    </label>
                    <input
                      type="number"
                      value={fDist}
                      onChange={(e) => setFDist(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Tailing Factor ($T$):</span>
                    <span className="text-base font-bold text-white font-mono">
                      {sstCalculations.tailing}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-[11px] font-bold ${
                      sstCalculations.tailingPass ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {sstCalculations.tailingPass
                      ? '✓ PASS (0.8 ≤ T ≤ 1.5 symmetrical)'
                      : '✗ FAIL (T outside limits)'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: LAB SAFETY & GLP GUIDELINES
      ======================================================== */}
      {activeTab === 'safety-glp' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="text-base font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                Laboratory Chemical Safety & Solvent Handling
              </div>
              <div className="space-y-2 text-xs text-slate-300">
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Fume Hood Mandate:</strong> Prepare all volatile, toxic, or flammable mobile phases (Acetonitrile, Methanol, Chloroform, Hexane) exclusively inside certified ducted fume hoods.
                </div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Chemical Waste Segregation:</strong> Never mix halogenated organic waste (DCM, Chloroform) with non-halogenated solvents. Maintain active charcoal vapor traps on HPLC effluent carboys.
                </div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Pressurized Glassware Safety:</strong> When de-aerating dissolution media or HPLC buffers under vacuum, inspect borosilicate filtration flasks for star-cracks to prevent implosion.
                </div>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-purple-400" />
                ALCOA+ Data Integrity in Analytical Laboratories
              </div>
              <div className="space-y-2 text-xs text-slate-300">
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-purple-400">Attributable:</strong> Every spectrum, integration peak baseline manual adjustment, and balance weight must be tied to a unique user login.
                </div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-purple-400">Contemporaneous:</strong> Record weights and analytical observations in real-time. Transcription from scrap paper is a critical data integrity violation.
                </div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-purple-400">Original & Accurate:</strong> Never overwrite or delete raw chromatographic .DAT/.RAW data files. All audit trails must remain permanently activated.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

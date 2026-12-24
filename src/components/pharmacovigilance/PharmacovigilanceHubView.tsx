import React, { useState, useMemo } from 'react';
import {
  ADREntry,
  ADRCaseStudy,
  SignalDetectionMetric,
  ADRRegulatoryWarning,
  MedDraSoc,
  RawlinsThompsonClassification,
} from '../../types';
import {
  ADR_DATABASE,
  ADR_EDUCATIONAL_CASES,
  SIGNAL_DETECTION_METRICS,
  REGULATORY_SAFETY_ALERTS,
} from '../../data/pharmacovigilanceData';
import {
  ShieldAlert,
  AlertTriangle,
  Search,
  Filter,
  FileSpreadsheet,
  Activity,
  Award,
  BookOpen,
  Send,
  Dna,
  Calculator,
  Layers,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Info,
  Sparkles,
  PlusCircle,
  Clock,
  FileCheck,
  Building,
  Scale,
  RefreshCw,
  X,
  BarChart3,
} from 'lucide-react';
import { ClinicalAnalyticsDashboard } from './ClinicalAnalyticsDashboard';

type PvTab =
  | 'adr-database'
  | 'safety-alerts'
  | 'clinical-analytics'
  | 'case-workspace'
  | 'signal-detection'
  | 'workflow-reporting'
  | 'education-reference';

export const PharmacovigilanceHubView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PvTab>('adr-database');

  // --- ADR Database Filters ---
  const [adrSearch, setAdrSearch] = useState('');
  const [socFilter, setSocFilter] = useState<string>('all');
  const [rawlsFilter, setRawlsFilter] = useState<string>('all');
  const [selectedAdr, setSelectedAdr] = useState<ADREntry | null>(ADR_DATABASE[0] || null);

  // --- Case Studies State ---
  const [caseList, setCaseList] = useState<ADRCaseStudy[]>(ADR_EDUCATIONAL_CASES);
  const [selectedCase, setSelectedCase] = useState<ADRCaseStudy | null>(
    ADR_EDUCATIONAL_CASES[0] || null
  );
  const [isCreatingCase, setIsCreatingCase] = useState(false);

  // Interactive Naranjo Scoring inside Case Study
  const [naranjoAnswers, setNaranjoAnswers] = useState<{ [q: number]: number }>({
    1: 1,
    2: 2,
    3: 1,
    4: 0,
    5: 2,
    6: 0,
    7: 0,
    8: 0,
    9: 1,
    10: 1,
  });

  // Calculate Naranjo Score
  const currentNaranjoTotal = useMemo(() => {
    return (Object.values(naranjoAnswers) as number[]).reduce((sum, val) => sum + val, 0);
  }, [naranjoAnswers]);

  const currentNaranjoProbability = useMemo(() => {
    if (currentNaranjoTotal >= 9) return 'Definite (≥9)';
    if (currentNaranjoTotal >= 5) return 'Probable (5-8)';
    if (currentNaranjoTotal >= 1) return 'Possible (1-4)';
    return 'Doubtful (≤0)';
  }, [currentNaranjoTotal]);

  // --- Interactive Signal Detection Calculator State ---
  const [calcA, setCalcA] = useState<number>(412); // Drug + Event
  const [calcB, setCalcB] = useState<number>(18200); // Drug + Other Events
  const [calcC, setCalcC] = useState<number>(125); // Other Drugs + Event
  const [calcD, setCalcD] = useState<number>(385000); // Other Drugs + Other Events

  const signalCalculations = useMemo(() => {
    const a = calcA;
    const b = calcB;
    const c = calcC;
    const d = calcD;

    const prrNumerator = a / (a + b);
    const prrDenominator = c / (c + d);
    const prr = prrDenominator > 0 ? prrNumerator / prrDenominator : 0;

    const rorNumerator = a / b;
    const rorDenominator = c / d;
    const ror = rorDenominator > 0 ? rorNumerator / rorDenominator : 0;

    // Chi-Square with Yates Correction
    const n = a + b + c + d;
    const chiNum = n * Math.pow(Math.max(0, Math.abs(a * d - b * c) - n / 2), 2);
    const chiDenom = (a + b) * (c + d) * (a + c) * (b + d);
    const chiSquare = chiDenom > 0 ? chiNum / chiDenom : 0;

    const isSignal = prr >= 2.0 && chiSquare >= 4.0 && a >= 3;

    return {
      prr: Number(prr.toFixed(2)),
      ror: Number(ror.toFixed(2)),
      chiSquare: Number(chiSquare.toFixed(2)),
      isSignal,
      status: isSignal
        ? 'Signal Detected (PRR ≥ 2.0, Chi² ≥ 4.0, N ≥ 3)'
        : 'No Disproportionality Signal (Below Threshold)',
    };
  }, [calcA, calcB, calcC, calcD]);

  // Filtered ADRs
  const filteredADRs = useMemo(() => {
    return ADR_DATABASE.filter((item) => {
      if (socFilter !== 'all' && item.medDraSoc !== socFilter) return false;
      if (rawlsFilter !== 'all' && item.rawlsThompsonType !== rawlsFilter) return false;
      if (adrSearch.trim() !== '') {
        const q = adrSearch.toLowerCase();
        const mDrug = item.drugGenericName.toLowerCase().includes(q);
        const mReaction = item.reactionName.toLowerCase().includes(q);
        const mSoc = item.medDraSoc.toLowerCase().includes(q);
        const mTags = item.tags.some((t) => t.toLowerCase().includes(q));
        const mGene = item.pharmacogenomicBiomarkers?.some(
          (g) => g.gene.toLowerCase().includes(q) || g.allele.toLowerCase().includes(q)
        );
        if (!mDrug && !mReaction && !mSoc && !mTags && !mGene) return false;
      }
      return true;
    });
  }, [adrSearch, socFilter, rawlsFilter]);

  // Naranjo Questions Metadata
  const NARANJO_QUESTIONS = [
    {
      id: 1,
      q: '1. Are there previous conclusive reports on this reaction?',
      opts: [
        { label: 'Yes (+1)', val: 1 },
        { label: 'No (0)', val: 0 },
        { label: 'Do not know / Not done (0)', val: 0 },
      ],
    },
    {
      id: 2,
      q: '2. Did the adverse event appear after the suspected drug was administered?',
      opts: [
        { label: 'Yes (+2)', val: 2 },
        { label: 'No (-1)', val: -1 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 3,
      q: '3. Did the adverse reaction improve when the drug was discontinued or a specific antagonist was administered? (Dechallenge)',
      opts: [
        { label: 'Yes (+1)', val: 1 },
        { label: 'No (0)', val: 0 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 4,
      q: '4. Did the adverse reaction reappear when the drug was re-administered? (Rechallenge)',
      opts: [
        { label: 'Yes (+2)', val: 2 },
        { label: 'No (-1)', val: -1 },
        { label: 'Do not know / Not done (0)', val: 0 },
      ],
    },
    {
      id: 5,
      q: '5. Are there alternative causes (other than the drug) that on their own could have caused the reaction?',
      opts: [
        { label: 'Yes (-1)', val: -1 },
        { label: 'No (+2)', val: 2 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 6,
      q: '6. Did the reaction appear when a placebo was given?',
      opts: [
        { label: 'Yes (-1)', val: -1 },
        { label: 'No (+1)', val: 1 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 7,
      q: '7. Was the drug detected in the blood (or other fluids) in concentrations known to be toxic?',
      opts: [
        { label: 'Yes (+1)', val: 1 },
        { label: 'No (0)', val: 0 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 8,
      q: '8. Was the reaction more severe when the dose was increased, or less severe when the dose was decreased?',
      opts: [
        { label: 'Yes (+1)', val: 1 },
        { label: 'No (0)', val: 0 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 9,
      q: '9. Did the patient have a similar reaction to the same or similar drugs in any previous exposure?',
      opts: [
        { label: 'Yes (+1)', val: 1 },
        { label: 'No (0)', val: 0 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
    {
      id: 10,
      q: '10. Was the adverse event confirmed by any objective evidence (e.g. laboratory tests, biopsy, ECG)?',
      opts: [
        { label: 'Yes (+1)', val: 1 },
        { label: 'No (0)', val: 0 },
        { label: 'Do not know (0)', val: 0 },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Educational & Clinical Safety Disclaimer Banner */}
      <div className="bg-rose-950/40 border border-rose-800/60 rounded-xl p-4 flex items-start gap-3.5 text-rose-200/90 text-xs sm:text-sm">
        <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-rose-300">
            Educational Pharmacovigilance & Safety Research Hub:{' '}
          </span>
          This center is dedicated to academic training in adverse drug reaction (ADR) detection, causality assessment algorithms (Naranjo, WHO-UMC), pharmacogenomic risk stratification, and statistical signal detection (PRR/ROR). All case studies are anonymized educational models. For real-world suspected adverse events, submit formal reports directly to your national regulatory portal (e.g. FDA MedWatch, EMA EudraVigilance, WHO-UMC, PvPI).
        </div>
      </div>

      {/* Main Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-rose-600/20 border border-rose-500/30 text-rose-400">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Pharmacovigilance Center
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ADR Intelligence, Pharmacogenomic Biomarkers, Regulatory Safety Alerts, Naranjo Causality Assessment, and Disproportionality Signal Detection.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('adr-database')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'adr-database'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          ADR Database ({ADR_DATABASE.length})
        </button>

        <button
          onClick={() => setActiveTab('safety-alerts')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'safety-alerts'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          Safety Alerts & Boxed Warnings ({REGULATORY_SAFETY_ALERTS.length})
        </button>

        <button
          onClick={() => setActiveTab('clinical-analytics')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'clinical-analytics'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-emerald-400" />
          Clinical Analytics (Recharts)
        </button>

        <button
          onClick={() => setActiveTab('case-workspace')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'case-workspace'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          ADR Case-Study Workspace & Causality
        </button>

        <button
          onClick={() => setActiveTab('signal-detection')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'signal-detection'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <Calculator className="w-4 h-4 text-cyan-400" />
          Signal-Detection (PRR / ROR)
        </button>

        <button
          onClick={() => setActiveTab('workflow-reporting')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'workflow-reporting'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <Send className="w-4 h-4 text-emerald-400" />
          5-Step Workflow & Simulated Reporting
        </button>

        <button
          onClick={() => setActiveTab('education-reference')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'education-reference'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4 text-purple-400" />
          PV Science & Guidelines
        </button>
      </div>

      {/* ========================================================
          TAB 1: ADR INFORMATION DATABASE
      ======================================================== */}
      {activeTab === 'adr-database' && (
        <div className="space-y-6">
          {/* Search & Filter Toolbar */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={adrSearch}
                onChange={(e) => setAdrSearch(e.target.value)}
                placeholder="Search by drug name, adverse reaction, MedDRA SOC, or pharmacogenomic allele (e.g. HLA-B*5701, HLA-B*1502)..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500"
              />
              {adrSearch && (
                <button
                  onClick={() => setAdrSearch('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-medium">MedDRA System Organ Class:</span>
                <select
                  value={socFilter}
                  onChange={(e) => setSocFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-md px-2.5 py-1 focus:outline-hidden focus:border-rose-500"
                >
                  <option value="all">All SOC Classes</option>
                  <option value="Immune system disorders">Immune system disorders</option>
                  <option value="Skin and subcutaneous tissue disorders">Skin and subcutaneous tissue disorders</option>
                  <option value="Respiratory, thoracic and mediastinal disorders">Respiratory disorders</option>
                  <option value="Blood and lymphatic system disorders">Blood / Hematologic disorders</option>
                  <option value="Musculoskeletal and connective tissue disorders">Musculoskeletal disorders</option>
                  <option value="Cardiac disorders">Cardiac disorders</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-medium">Rawls-Thompson Classification:</span>
                <select
                  value={rawlsFilter}
                  onChange={(e) => setRawlsFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-md px-2.5 py-1 focus:outline-hidden focus:border-rose-500"
                >
                  <option value="all">All Types (A - F)</option>
                  <option value="Type A (Augmented)">Type A (Augmented - Dose-dependent)</option>
                  <option value="Type B (Bizarre/Idiosyncratic)">Type B (Bizarre - Idiosyncratic / Immune)</option>
                  <option value="Type C (Chronic)">Type C (Chronic - Dose & Time dependent)</option>
                  <option value="Type D (Delayed)">Type D (Delayed - Teratogen / Carcinogen)</option>
                  <option value="Type E (End of treatment)">Type E (End of treatment - Withdrawal)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Master Detail Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left ADR List */}
            <div className="lg:col-span-5 space-y-3 max-h-[750px] overflow-y-auto pr-1 custom-scrollbar">
              <div className="text-xs font-bold uppercase text-slate-400 tracking-wider flex items-center justify-between px-1">
                <span>Documented ADR Profiles ({filteredADRs.length})</span>
              </div>

              {filteredADRs.map((adr) => {
                const isSelected = selectedAdr?.id === adr.id;
                return (
                  <div
                    key={adr.id}
                    onClick={() => setSelectedAdr(adr)}
                    className={`p-3.5 rounded-xl border transition cursor-pointer text-left ${
                      isSelected
                        ? 'bg-rose-950/40 border-rose-500 shadow-md shadow-rose-950/50'
                        : 'bg-slate-900/70 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-bold text-sm text-white">{adr.drugGenericName}</span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded font-bold ${
                          adr.severity.includes('Life-Threatening')
                            ? 'bg-rose-950 text-rose-300 border border-rose-800'
                            : 'bg-amber-950 text-amber-300 border border-amber-800'
                        }`}
                      >
                        {adr.severity}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-rose-300 mb-1">
                      {adr.reactionName}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-2">
                      <span className="text-[10px] bg-slate-950 px-2 py-0.5 rounded text-slate-400 border border-slate-800">
                        {adr.rawlsThompsonType.split(' ')[0]} {adr.rawlsThompsonType.split(' ')[1]}
                      </span>
                      <span className="text-[10px] bg-purple-950/40 px-2 py-0.5 rounded text-purple-300 border border-purple-800/40">
                        {adr.medDraSoc}
                      </span>
                      {adr.pharmacogenomicBiomarkers && adr.pharmacogenomicBiomarkers.length > 0 && (
                        <span className="text-[10px] bg-cyan-950/50 text-cyan-300 px-2 py-0.5 rounded border border-cyan-800/50 font-mono flex items-center gap-1">
                          <Dna className="w-3 h-3" />
                          {adr.pharmacogenomicBiomarkers[0].allele}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-400 line-clamp-2">{adr.clinicalManifestations}</p>
                  </div>
                );
              })}
            </div>

            {/* Right ADR Detail View */}
            <div className="lg:col-span-7">
              {selectedAdr ? (
                <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-6 shadow-xl sticky top-4">
                  {/* Header */}
                  <div className="border-b border-slate-800 pb-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-rose-400 bg-rose-950/60 px-2.5 py-0.5 rounded-full border border-rose-800/60">
                          {selectedAdr.rawlsThompsonType}
                        </span>
                        <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                          {selectedAdr.frequency}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-rose-400">
                        Onset: {selectedAdr.onsetTiming}
                      </span>
                    </div>

                    <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {selectedAdr.drugGenericName} —{' '}
                      <span className="text-rose-300">{selectedAdr.reactionName}</span>
                    </h2>

                    <div className="text-xs text-slate-400">
                      <strong>Class:</strong> {selectedAdr.drugClass} •{' '}
                      <strong>MedDRA SOC:</strong> {selectedAdr.medDraSoc} ({selectedAdr.medDraPt})
                    </div>
                  </div>

                  {/* Pharmacogenomics Biomarker Callout (if present) */}
                  {selectedAdr.pharmacogenomicBiomarkers &&
                    selectedAdr.pharmacogenomicBiomarkers.length > 0 && (
                      <div className="bg-cyan-950/30 border border-cyan-800/60 rounded-xl p-4 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                          <Dna className="w-4 h-4" />
                          Pharmacogenomic Biomarker & Genetic Risk Factor
                        </div>
                        {selectedAdr.pharmacogenomicBiomarkers.map((bio, idx) => (
                          <div key={idx} className="space-y-1 text-xs">
                            <div className="font-mono text-cyan-200 font-bold">
                              Gene: {bio.gene} | Allele: {bio.allele}
                            </div>
                            <p className="text-slate-300 leading-relaxed">{bio.riskDescription}</p>
                            <div className="text-cyan-300 font-semibold mt-1">
                              Testing Recommendation: {bio.testingRecommendation}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Clinical Manifestations */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Clinical Presentation & Manifestations
                    </div>
                    <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {selectedAdr.clinicalManifestations}
                    </div>
                  </div>

                  {/* Risk Factors */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Predisposing Risk Factors
                    </div>
                    <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                      {selectedAdr.riskFactors.map((rf, idx) => (
                        <li key={idx}>{rf}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Prevention & Emergency Treatment */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Prevention & Mitigation
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedAdr.preventionAndMitigation}
                      </p>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" /> Treatment & Antidotes
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedAdr.treatmentAndAntidotes}
                      </p>
                    </div>
                  </div>

                  {/* Regulatory Boxed Warnings */}
                  {selectedAdr.regulatoryWarnings && selectedAdr.regulatoryWarnings.length > 0 && (
                    <div className="border-t border-slate-800 pt-4 space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                        <Building className="w-4 h-4" />
                        Official Regulatory Warning ({selectedAdr.regulatoryWarnings[0].agency})
                      </div>
                      <div className="bg-rose-950/20 border border-rose-800/40 rounded-lg p-3 text-xs text-rose-200">
                        <strong>{selectedAdr.regulatoryWarnings[0].warningType} ({selectedAdr.regulatoryWarnings[0].date}):</strong>{' '}
                        {selectedAdr.regulatoryWarnings[0].summary}
                      </div>
                    </div>
                  )}

                  {/* References */}
                  {selectedAdr.references && selectedAdr.references.length > 0 && (
                    <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        Reference: <strong>{selectedAdr.references[0]?.title}</strong> ({selectedAdr.references[0]?.source})
                      </span>
                      <span className="font-mono text-rose-400">
                        {selectedAdr.references[0]?.pmidOrDoi}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: SAFETY ALERTS & BOXED WARNINGS
      ======================================================== */}
      {activeTab === 'safety-alerts' && (
        <div className="space-y-4">
          <div className="text-sm font-semibold text-slate-300">
            Active Regulatory Safety Alerts, Dear Healthcare Professional Communications (DHPC), and Boxed Warnings
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {REGULATORY_SAFETY_ALERTS.map((alert) => (
              <div
                key={alert.id}
                className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3 hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-rose-950 text-rose-300 border border-rose-800">
                      {alert.warningType}
                    </span>
                    <span className="text-xs font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                      {alert.agency}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{alert.date}</span>
                </div>

                <h3 className="text-base font-bold text-white">{alert.drugName}</h3>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {alert.summary}
                </p>

                {alert.url && (
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Official Regulatory Agency Communication</span>
                    <a
                      href={alert.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-rose-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      Regulatory Portal <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB: CLINICAL ANALYTICS (RECHARTS)
      ======================================================== */}
      {activeTab === 'clinical-analytics' && (
        <ClinicalAnalyticsDashboard />
      )}

      {/* ========================================================
          TAB 3: ADR CASE-STUDY WORKSPACE & CAUSALITY SCORING
      ======================================================== */}
      {activeTab === 'case-workspace' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/80 border border-slate-800 rounded-xl p-4">
            <div>
              <div className="text-sm font-bold text-white">ADR Case-Study & Assessment Workspace</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Work through educational case files using standardized international algorithms (Naranjo Algorithm, WHO-UMC Probability, Hartwig Severity, Schumock Preventability).
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Selected Case:</span>
              <select
                value={selectedCase?.id}
                onChange={(e) => {
                  const c = caseList.find((item) => item.id === e.target.value);
                  if (c) setSelectedCase(c);
                }}
                className="bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-hidden focus:border-rose-500"
              >
                {caseList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.caseTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedCase && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Case Summary (5 cols) */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="border-b border-slate-800 pb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                      Anonymized Clinical Case
                    </span>
                    <h3 className="text-base font-bold text-white mt-1">{selectedCase.caseTitle}</h3>
                  </div>

                  {/* Patient Profile */}
                  <div className="space-y-1.5 text-xs">
                    <div className="font-bold text-slate-300 uppercase tracking-wider text-[11px]">
                      Patient Demographics & Medical History
                    </div>
                    <div className="text-slate-400">
                      Age/Sex: <strong className="text-white">{selectedCase.anonymizedPatient.ageGroup}, {selectedCase.anonymizedPatient.sex}</strong>
                    </div>
                    <div className="text-slate-400">
                      History: <span className="text-slate-300">{selectedCase.anonymizedPatient.medicalHistory.join('; ')}</span>
                    </div>
                  </div>

                  {/* Suspected Drug */}
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1 text-xs">
                    <div className="font-bold text-rose-400">Suspected Agent:</div>
                    <div className="text-white font-semibold">{selectedCase.suspectedDrug.name} ({selectedCase.suspectedDrug.dose})</div>
                    <div className="text-slate-400">
                      Indication: {selectedCase.suspectedDrug.indication} | Dates: {selectedCase.suspectedDrug.startDate} to {selectedCase.suspectedDrug.stopDate || 'Ongoing'}
                    </div>
                  </div>

                  {/* Adverse Event Details */}
                  <div className="space-y-1.5 text-xs">
                    <div className="font-bold text-amber-400">Reaction & Laboratory Workup:</div>
                    <p className="text-slate-300 leading-relaxed">{selectedCase.adverseEvent.reaction}</p>
                    <div className="p-2.5 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-400 font-mono">
                      {selectedCase.adverseEvent.laboratoryFindings}
                    </div>
                  </div>

                  {/* Causality Summaries */}
                  <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">WHO-UMC Causality</div>
                      <div className="font-bold text-blue-300 mt-0.5">{selectedCase.whoUmcAssessment.causality}</div>
                    </div>
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">Schumock Preventability</div>
                      <div className="font-bold text-emerald-300 mt-0.5">{selectedCase.schumockPreventability.classification}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Naranjo Algorithm Scoring Engine (7 cols) */}
              <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-base font-bold text-white flex items-center gap-2">
                      <Calculator className="w-5 h-5 text-rose-400" />
                      Interactive Naranjo Adverse Drug Reaction Probability Scale
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Standard 10-question validated algorithm to assess causality probability.
                    </p>
                  </div>

                  {/* Live Total Badge */}
                  <div className="text-right">
                    <div className="text-xs text-slate-400 font-medium">Score Total</div>
                    <div className="text-xl font-bold text-rose-400">
                      {currentNaranjoTotal}{' '}
                      <span className="text-xs text-slate-300 font-normal">
                        ({currentNaranjoProbability})
                      </span>
                    </div>
                  </div>
                </div>

                {/* 10 Questions Matrix */}
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 custom-scrollbar">
                  {NARANJO_QUESTIONS.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs"
                    >
                      <div className="font-semibold text-slate-200">{item.q}</div>
                      <div className="flex flex-wrap gap-2">
                        {item.opts.map((opt, oIdx) => {
                          const isSelected = naranjoAnswers[item.id] === opt.val;
                          return (
                            <button
                              key={oIdx}
                              onClick={() =>
                                setNaranjoAnswers((prev) => ({ ...prev, [item.id]: opt.val }))
                              }
                              className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                                isSelected
                                  ? 'bg-rose-600 text-white font-bold'
                                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border border-slate-800'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Interpretation Legend */}
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                  <div>
                    <strong>Scale Interpretation: </strong>
                    <span className="text-emerald-400">≥9 = Definite</span> |{' '}
                    <span className="text-blue-400">5-8 = Probable</span> |{' '}
                    <span className="text-amber-400">1-4 = Possible</span> |{' '}
                    <span className="text-slate-400">0 = Doubtful</span>
                  </div>
                  <button
                    onClick={() =>
                      setNaranjoAnswers({
                        1: 0,
                        2: 0,
                        3: 0,
                        4: 0,
                        5: 0,
                        6: 0,
                        7: 0,
                        8: 0,
                        9: 0,
                        10: 0,
                      })
                    }
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Reset Answers
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 4: SIGNAL DETECTION RESEARCH LAB (2x2 DISPROPORTIONALITY)
      ======================================================== */}
      {activeTab === 'signal-detection' && (
        <div className="space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <Calculator className="w-5 h-5 text-cyan-400" />
              Pharmacovigilance Disproportionality Signal Calculator (2×2 Contingency Matrix)
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Disproportionality analysis compares the proportion of a specific adverse event reported for a drug against the background proportion in spontaneous reporting databases (FDA FAERS, WHO VigiBase, EudraVigilance). A signal is generated when <strong>PRR ≥ 2.0</strong>, <strong>Chi-Square ≥ 4.0</strong>, and <strong>N ≥ 3 cases</strong>.
            </p>

            {/* Interactive 2x2 Input Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Enter Contingency Report Counts (2x2 Matrix)
                </div>

                <div className="grid grid-cols-2 gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div>
                    <label className="block text-[11px] font-semibold text-cyan-300 mb-1">
                      (a) Suspected Drug + Specific Event
                    </label>
                    <input
                      type="number"
                      value={calcA}
                      onChange={(e) => setCalcA(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      (b) Suspected Drug + Other Events
                    </label>
                    <input
                      type="number"
                      value={calcB}
                      onChange={(e) => setCalcB(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      (c) All Other Drugs + Specific Event
                    </label>
                    <input
                      type="number"
                      value={calcC}
                      onChange={(e) => setCalcC(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      (d) All Other Drugs + Other Events
                    </label>
                    <input
                      type="number"
                      value={calcD}
                      onChange={(e) => setCalcD(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Calculated Metrics */}
              <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Calculated Statistical Metrics
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 bg-slate-900 rounded-lg border border-slate-800">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">PRR Ratio</div>
                      <div className="text-lg font-bold text-cyan-400 mt-0.5">{signalCalculations.prr}</div>
                      <div className="text-[10px] text-slate-500">Threshold ≥ 2.0</div>
                    </div>
                    <div className="p-3 bg-slate-900 rounded-lg border border-slate-800">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">ROR Odds Ratio</div>
                      <div className="text-lg font-bold text-blue-400 mt-0.5">{signalCalculations.ror}</div>
                      <div className="text-[10px] text-slate-500">Logistic base</div>
                    </div>
                    <div className="p-3 bg-slate-900 rounded-lg border border-slate-800">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">Chi-Square (χ²)</div>
                      <div className="text-lg font-bold text-purple-400 mt-0.5">{signalCalculations.chiSquare}</div>
                      <div className="text-[10px] text-slate-500">Threshold ≥ 4.0</div>
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                    signalCalculations.isSignal
                      ? 'bg-rose-950/60 text-rose-300 border-rose-800'
                      : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  {signalCalculations.isSignal ? (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  {signalCalculations.status}
                </div>
              </div>
            </div>
          </div>

          {/* Real-world Active Surveillance Signals */}
          <div className="space-y-3">
            <div className="text-sm font-bold text-white">Active Pharmacovigilance Surveillance Signals</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SIGNAL_DETECTION_METRICS.map((sig) => (
                <div
                  key={sig.id}
                  className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-800/50">
                      {sig.surveillanceAgency}
                    </span>
                    <span className="text-xs font-bold text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded">
                      {sig.investigationStatus}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-white">{sig.drugName}</h4>
                    <div className="text-xs text-rose-300 font-semibold mt-0.5">{sig.adverseEvent}</div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-800">
                    <div>
                      <span className="text-slate-500">PRR:</span> <strong>{sig.prr}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">ROR:</span> <strong>{sig.ror}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Chi²:</span> <strong>{sig.chiSquare}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 5: 5-STEP PV WORKFLOW & OFFICIAL REPORTING PORTALS
      ======================================================== */}
      {activeTab === 'workflow-reporting' && (
        <div className="space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="text-base font-bold text-white">
              The 5-Step Pharmacovigilance Workflow (Detection to Reporting)
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Standardized international operating workflow from first clinical observation to health authority regulatory submission.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                  1
                </div>
                <div className="text-xs font-bold text-white">ADR Detection</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Identify unexpected adverse events, lab abnormalities, or treatment failures in spontaneous or clinical trial settings.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                  2
                </div>
                <div className="text-xs font-bold text-white">Assessment</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Perform Naranjo/WHO causality scoring, Hartwig severity grading, and Schumock preventability analysis.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                  3
                </div>
                <div className="text-xs font-bold text-white">Documentation</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Code reaction with standard MedDRA SOC/PT terms and log four minimum valid case criteria (Patient, Reporter, Suspect Drug, Event).
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                  4
                </div>
                <div className="text-xs font-bold text-white">Signal Evaluation</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Execute disproportionality metrics (PRR, ROR, BCPNN) across aggregated pharmacovigilance safety databases.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                  5
                </div>
                <div className="text-xs font-bold text-white">Formal Reporting</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Submit expedited reports within 15 calendar days for serious/fatal events or Periodic Safety Update Reports (PSUR/PBRER).
                </p>
              </div>
            </div>
          </div>

          {/* Official Portals Directory */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Building className="w-4 h-4 text-emerald-400" />
              Official National & Global Pharmacovigilance Portals
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <a
                href="https://www.accessdata.fda.gov/scripts/medwatch/"
                target="_blank"
                rel="noreferrer"
                className="p-3.5 bg-slate-950 hover:bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between text-xs transition"
              >
                <div>
                  <div className="font-bold text-white">FDA MedWatch</div>
                  <div className="text-[11px] text-slate-400">United States (Form 3500)</div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-500" />
              </a>

              <a
                href="https://www.ema.europa.eu/en/human-regulatory-overview/post-authorisation/pharmacovigilance-overview"
                target="_blank"
                rel="noreferrer"
                className="p-3.5 bg-slate-950 hover:bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between text-xs transition"
              >
                <div>
                  <div className="font-bold text-white">EMA EudraVigilance</div>
                  <div className="text-[11px] text-slate-400">European Union</div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-500" />
              </a>

              <a
                href="https://who-umc.org/"
                target="_blank"
                rel="noreferrer"
                className="p-3.5 bg-slate-950 hover:bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between text-xs transition"
              >
                <div>
                  <div className="font-bold text-white">WHO-UMC VigiBase</div>
                  <div className="text-[11px] text-slate-400">Uppsala Monitoring Centre</div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-500" />
              </a>

              <a
                href="https://ipc.gov.in/mandates/pvpi.html"
                target="_blank"
                rel="noreferrer"
                className="p-3.5 bg-slate-950 hover:bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between text-xs transition"
              >
                <div>
                  <div className="font-bold text-white">PvPI (IPC)</div>
                  <div className="text-[11px] text-slate-400">Pharmacovigilance Programme of India</div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-500" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 6: EDUCATION & PV REFERENCE
      ======================================================== */}
      {activeTab === 'education-reference' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Rawls-Thompson Classification */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-purple-400" />
                Rawls-Thompson ADR Classification System (Types A–F)
              </div>
              <div className="space-y-2 text-xs">
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Type A (Augmented):</strong> Dose-dependent, predictable from pharmacology (e.g. Hypoglycemia with Insulin, Bleeding with Warfarin). High incidence, low mortality.
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Type B (Bizarre / Idiosyncratic):</strong> Dose-independent, unpredictable, immune or pharmacogenomic (e.g. SJS/TEN with Carbamazepine, Anaphylaxis with Penicillin). Low incidence, high mortality.
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Type C (Chronic / Chemical):</strong> Dose- and time-dependent with long-term exposure (e.g. Amiodarone pulmonary fibrosis, Adrenal suppression with Corticosteroids).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Type D (Delayed):</strong> Becomes apparent long after drug administration (e.g. Teratogenesis with Thalidomide/Retinoids, secondary neoplasms with Alkylating agents).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Type E (End-of-use / Withdrawal):</strong> Occurs upon abrupt cessation of chronic therapy (e.g. Clonidine rebound hypertension, Opioid withdrawal).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-white">Type F (Failure of therapy):</strong> Inefficacy, often due to subtherapeutic dosage, drug interactions, counteractive herbal products, or counterfeit medicines.
                </div>
              </div>
            </div>

            {/* MedDRA Terminology Hierarchy */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="text-base font-bold text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-400" />
                MedDRA Terminology Structure (5 Levels)
              </div>
              <div className="space-y-2 text-xs">
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-blue-400">1. System Organ Class (SOC):</strong> 27 broad anatomical or physiological categories (e.g. Cardiac disorders, Immune system disorders).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-blue-400">2. High Level Group Term (HLGT):</strong> Sub-classification grouping related diseases (e.g. Allergic conditions).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-blue-400">3. High Level Term (HLT):</strong> Specific diagnostic group (e.g. Anaphylactic responses).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-blue-400">4. Preferred Term (PT):</strong> Single medical concept used for standard PV signal detection (e.g. Anaphylactic shock).
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
                  <strong className="text-blue-400">5. Lowest Level Term (LLT):</strong> Exact clinical verbatim expression (e.g. Anaphylaxis to amoxicillin).
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

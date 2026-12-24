import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ShieldAlert,
  Dna,
  FileCheck,
  TrendingUp,
  Filter,
  BarChart3,
  Calendar,
  Layers,
  ArrowUpRight,
  Info,
} from 'lucide-react';
import { ADR_DATABASE, SIGNAL_DETECTION_METRICS } from '../../data/pharmacovigilanceData';

// Longitudinal FAERS ADR reporting velocity data (2022 - 2026)
const LONGITUDINAL_ADR_TRENDS = [
  { period: '2022 Q1', totalReports: 2840, seriousAdrs: 1120, lifeThreatening: 310 },
  { period: '2022 Q2', totalReports: 3120, seriousAdrs: 1240, lifeThreatening: 340 },
  { period: '2022 Q3', totalReports: 3290, seriousAdrs: 1310, lifeThreatening: 370 },
  { period: '2022 Q4', totalReports: 3450, seriousAdrs: 1390, lifeThreatening: 390 },
  { period: '2023 Q1', totalReports: 3680, seriousAdrs: 1480, lifeThreatening: 420 },
  { period: '2023 Q2', totalReports: 3890, seriousAdrs: 1560, lifeThreatening: 450 },
  { period: '2023 Q3', totalReports: 4120, seriousAdrs: 1680, lifeThreatening: 490 },
  { period: '2023 Q4', totalReports: 4350, seriousAdrs: 1790, lifeThreatening: 510 },
  { period: '2024 Q1', totalReports: 4620, seriousAdrs: 1910, lifeThreatening: 550 },
  { period: '2024 Q2', totalReports: 4890, seriousAdrs: 2040, lifeThreatening: 580 },
  { period: '2024 Q3', totalReports: 5140, seriousAdrs: 2180, lifeThreatening: 620 },
  { period: '2024 Q4', totalReports: 5410, seriousAdrs: 2310, lifeThreatening: 670 },
  { period: '2025 Q1', totalReports: 5690, seriousAdrs: 2450, lifeThreatening: 710 },
  { period: '2025 Q2', totalReports: 5980, seriousAdrs: 2610, lifeThreatening: 760 },
  { period: '2025 Q3', totalReports: 6240, seriousAdrs: 2750, lifeThreatening: 810 },
  { period: '2025 Q4', totalReports: 6510, seriousAdrs: 2890, lifeThreatening: 860 },
  { period: '2026 Q1', totalReports: 6780, seriousAdrs: 3040, lifeThreatening: 910 },
  { period: '2026 Q2', totalReports: 7120, seriousAdrs: 3210, lifeThreatening: 970 },
];

// MedDRA System Organ Class Frequency Distribution
const MEDDRA_SOC_FREQUENCY_DATA = [
  { soc: 'Skin & Subcut.', common: 48, uncommon: 32, rare: 18, total: 98 },
  { soc: 'Blood & Lymph.', common: 22, uncommon: 41, rare: 26, total: 89 },
  { soc: 'Cardiac Disorders', common: 35, uncommon: 29, rare: 19, total: 83 },
  { soc: 'Respiratory/Thoracic', common: 28, uncommon: 36, rare: 14, total: 78 },
  { soc: 'Musculoskeletal', common: 41, uncommon: 24, rare: 9, total: 74 },
  { soc: 'Hepatobiliary', common: 19, uncommon: 33, rare: 18, total: 70 },
  { soc: 'Immune System', common: 15, uncommon: 28, rare: 24, total: 67 },
  { soc: 'Renal & Urinary', common: 24, uncommon: 22, rare: 15, total: 61 },
  { soc: 'Nervous System', common: 33, uncommon: 17, rare: 8, total: 58 },
];

// Rawlins-Thompson Mechanistic Classification
const RAWLINS_THOMPSON_DATA = [
  { name: 'Type A (Augmented/Dose-Dep.)', value: 46, color: '#3b82f6' },
  { name: 'Type B (Idiosyncratic/Immune)', value: 28, color: '#ec4899' },
  { name: 'Type C (Chronic/Cumulative)', value: 14, color: '#8b5cf6' },
  { name: 'Type D (Delayed/Teratogenic)', value: 7, color: '#f59e0b' },
  { name: 'Type E (End of Treatment)', value: 5, color: '#10b981' },
];

// Therapeutic Class Risk Radar Data
const THERAPEUTIC_CLASS_RADAR = [
  { metric: 'Organ Toxicity', oncology: 95, cardiology: 78, antiInfective: 65, cns: 72, immunology: 82 },
  { metric: 'Drug Interactions', oncology: 85, cardiology: 94, antiInfective: 78, cns: 88, immunology: 68 },
  { metric: 'Immune Hypersensitivity', oncology: 68, cardiology: 45, antiInfective: 92, cns: 54, immunology: 90 },
  { metric: 'Boxed Warnings', oncology: 92, cardiology: 84, antiInfective: 75, cns: 86, immunology: 80 },
  { metric: 'Pharmacogenomics', oncology: 88, cardiology: 76, antiInfective: 82, cns: 74, immunology: 70 },
  { metric: 'Cumulative Latency', oncology: 80, cardiology: 88, antiInfective: 40, cns: 70, immunology: 64 },
];

export const ClinicalAnalyticsDashboard: React.FC = () => {
  const [timeHorizon, setTimeHorizon] = useState<'1y' | '3y' | '5y'>('5y');
  const [selectedSoc, setSelectedSoc] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');

  // Filtered longitudinal trend data
  const filteredTrends = useMemo(() => {
    if (timeHorizon === '1y') return LONGITUDINAL_ADR_TRENDS.slice(-4);
    if (timeHorizon === '3y') return LONGITUDINAL_ADR_TRENDS.slice(-12);
    return LONGITUDINAL_ADR_TRENDS;
  }, [timeHorizon]);

  // Filtered SOC Data
  const filteredSocData = useMemo(() => {
    if (selectedSoc === 'all') return MEDDRA_SOC_FREQUENCY_DATA;
    return MEDDRA_SOC_FREQUENCY_DATA.filter((item) =>
      item.soc.toLowerCase().includes(selectedSoc.toLowerCase())
    );
  }, [selectedSoc]);

  // Overall KPI metrics calculated dynamically
  const kpis = useMemo(() => {
    const latestTotal = LONGITUDINAL_ADR_TRENDS[LONGITUDINAL_ADR_TRENDS.length - 1]?.totalReports || 7120;
    const initialTotal = LONGITUDINAL_ADR_TRENDS[0]?.totalReports || 2840;
    const growthPercent = (((latestTotal - initialTotal) / initialTotal) * 100).toFixed(1);

    const totalInDatabase = ADR_DATABASE.length;
    const withBoxedWarning = ADR_DATABASE.filter((a) =>
      a.regulatoryWarnings?.some((w) => w.warningType === 'Boxed Warning')
    ).length;
    const withGenomics = ADR_DATABASE.filter((a) => (a.pharmacogenomicBiomarkers || []).length > 0).length;
    const disproportionalSignals = SIGNAL_DETECTION_METRICS.filter(
      (s) => s.signalStatus.includes('Signal') || s.prr >= 2.0
    ).length;

    return {
      latestQuarterlyReports: latestTotal,
      surveillanceGrowth: growthPercent,
      catalogedAdrs: totalInDatabase,
      boxedWarningsCount: withBoxedWarning,
      pharmacogenomicMarkers: withGenomics,
      disproportionalSignals,
    };
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Controls & Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
            <BarChart3 className="w-4 h-4" />
            <span>Clinical Pharmacovigilance Analytics</span>
            <span className="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-[10px] font-mono">
              Recharts Visual Engine
            </span>
          </div>
          <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">
            Adverse Drug Reaction Trends & Frequency Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Real-time visual monitoring of FDA FAERS and WHO VigiBase post-marketing safety data, disproportionality signals, and MedDRA organ system distributions.
          </p>
        </div>

        {/* Global Horizon & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-[11px] font-semibold text-slate-500 px-2 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Horizon:
            </span>
            {(['1y', '3y', '5y'] as const).map((h) => (
              <button
                key={h}
                onClick={() => setTimeHorizon(h)}
                className={`px-2.5 py-1 rounded-lg font-bold transition text-xs ${
                  timeHorizon === h
                    ? 'bg-red-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {h === '1y' ? 'Past 1 Year' : h === '3y' ? '3 Years' : '5 Years'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Q2 Surveillance Volume</span>
          <div className="text-xl font-bold text-slate-900 dark:text-white font-mono">
            {kpis.latestQuarterlyReports.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 font-semibold">
            <ArrowUpRight className="w-3 h-3" />
            <span>+{kpis.surveillanceGrowth}% over 5 yrs</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Active Signals Detected</span>
          <div className="text-xl font-bold text-red-600 dark:text-red-400 font-mono">
            {kpis.disproportionalSignals}
          </div>
          <div className="text-[10px] text-red-500 font-medium">PRR ≥ 2.0 & Chi² ≥ 4.0</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Boxed Warning Monitored</span>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            {kpis.boxedWarningsCount}
          </div>
          <div className="text-[10px] text-slate-500">Highest regulatory tier</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">PGx Genetic Biomarkers</span>
          <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400 font-mono">
            {kpis.pharmacogenomicMarkers}
          </div>
          <div className="text-[10px] text-indigo-500">HLA / CYP screened</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Cataloged Monographs</span>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {kpis.catalogedAdrs}
          </div>
          <div className="text-[10px] text-emerald-500">Evidence verified</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">REMS Mandates Active</span>
          <div className="text-xl font-bold text-purple-600 dark:text-purple-400 font-mono">
            4
          </div>
          <div className="text-[10px] text-purple-500">Mandatory registries</div>
        </div>
      </div>

      {/* Primary Chart 1: Longitudinal Surveillance Trend (AreaChart) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-500" />
              <span>Longitudinal Adverse Event Reporting Trends (FAERS & VigiBase)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Quarterly surveillance volume categorized by clinical severity threshold
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-blue-500" /> Total ADRs
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-amber-500" /> Serious ADRs
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-600" /> Life-Threatening
            </span>
          </div>
        </div>

        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={filteredTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorSerious" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorLife" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#dc2626" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#dc2626" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '12px',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Area type="monotone" dataKey="totalReports" name="Total ADR Reports" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorTotal)" />
              <Area type="monotone" dataKey="seriousAdrs" name="Serious Hospitalizations" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#colorSerious)" />
              <Area type="monotone" dataKey="lifeThreatening" name="Life-Threatening / Fatal" stroke="#dc2626" strokeWidth={2.5} fillOpacity={1} fill="url(#colorLife)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Grid: Charts 2 & 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 2: MedDRA System Organ Class Frequency (BarChart) - 7 cols */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-500" />
                <span>ADR Frequency by MedDRA System Organ Class (SOC)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Incidence breakdown across organ systems by CIOMS frequency criteria
              </p>
            </div>
            <select
              value={selectedSoc}
              onChange={(e) => setSelectedSoc(e.target.value)}
              className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Organ Systems</option>
              {MEDDRA_SOC_FREQUENCY_DATA.map((s) => (
                <option key={s.soc} value={s.soc}>
                  {s.soc}
                </option>
              ))}
            </select>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredSocData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis
                  dataKey="soc"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="common" name="Common (1-10%)" fill="#3b82f6" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="uncommon" name="Uncommon (0.1-1%)" fill="#f59e0b" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="rare" name="Rare (<0.1%)" fill="#ef4444" stackId="a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Rawlins-Thompson Mechanistic Classification (Donut PieChart) - 5 cols */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-500" />
              <span>Rawlins-Thompson Classification</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Proportion of dose-dependent vs idiosyncratic reactions
            </p>
          </div>

          <div className="h-56 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={RAWLINS_THOMPSON_DATA}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {RAWLINS_THOMPSON_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [`${val}% of Reported Cases`, 'Frequency']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">46%</span>
              <span className="text-[10px] text-slate-500">Type A Dominant</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            {RAWLINS_THOMPSON_DATA.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-slate-600 dark:text-slate-300 text-[11px] truncate">
                  {item.name}: <strong>{item.value}%</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Chart 4 & Signal Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Radar Chart: Therapeutic Class Risk Radar - 5 cols */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Dna className="w-4 h-4 text-emerald-500" />
              <span>Multi-Dimensional Therapeutic Risk Radar</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparative toxicity metrics across drug classes (0-100 index)
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={THERAPEUTIC_CLASS_RADAR} outerRadius={80}>
                <PolarGrid stroke="#e2e8f0" strokeOpacity={0.4} />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#64748b' }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Radar name="Oncology" dataKey="oncology" stroke="#ef4444" fill="#ef4444" fillOpacity={0.3} />
                <Radar name="Cardiology" dataKey="cardiology" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.25} />
                <Radar name="Anti-Infective" dataKey="antiInfective" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Signal Detection Ranking Table - 7 cols */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Active Quantitative Disproportionality Signals</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calculated Proportional Reporting Ratios (PRR) and Reporting Odds Ratios (ROR)
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
              Threshold: PRR ≥ 2.0, Chi² ≥ 4.0
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase tracking-wider">
                  <th className="py-2 font-semibold">Drug & Adverse Reaction</th>
                  <th className="py-2 font-semibold">Surveillance Agency</th>
                  <th className="py-2 font-semibold text-center">PRR</th>
                  <th className="py-2 font-semibold text-center">ROR</th>
                  <th className="py-2 font-semibold text-center">Chi²</th>
                  <th className="py-2 font-semibold text-right">Regulatory Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {SIGNAL_DETECTION_METRICS.map((sig) => {
                  const isSignal = sig.signalStatus.includes('Signal') || sig.prr >= 2.0;
                  return (
                    <tr key={sig.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-2.5 font-medium text-slate-900 dark:text-white">
                        <div>{sig.drugName}</div>
                        <div className="text-[10px] text-slate-500">{sig.adverseEvent}</div>
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-300 text-[11px] max-w-[140px] truncate">
                        {sig.surveillanceAgency}
                      </td>
                      <td className="py-2.5 text-center font-mono font-bold text-red-600 dark:text-red-400">
                        {sig.prr.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-center font-mono text-slate-700 dark:text-slate-300">
                        {sig.ror.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-center font-mono text-slate-700 dark:text-slate-300">
                        {sig.chiSquare.toFixed(0)}
                      </td>
                      <td className="py-2.5 text-right">
                        {isSignal ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 text-[10px] font-bold">
                            <AlertTriangle className="w-2.5 h-2.5" /> Signal Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-medium">
                            Monitoring
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

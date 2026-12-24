import React from 'react';
import { ShieldAlert, AlertTriangle, ShieldCheck, CheckCircle2, Zap, Activity } from 'lucide-react';
import { DDIAnalysisResult } from '../../types';

interface DDIPolypharmacyRiskMeterProps {
  analysis: DDIAnalysisResult;
}

export const DDIPolypharmacyRiskMeter: React.FC<DDIPolypharmacyRiskMeterProps> = ({ analysis }) => {
  const {
    polypharmacyRiskScore,
    polypharmacyRiskLevel,
    riskInterpretation,
    contraindicatedCount,
    majorCount,
    moderateCount,
    minorCount,
    totalInteractions,
    totalMedicines,
    cached,
    cacheHit,
    analysisTimeMs,
  } = analysis;

  const getTierColor = () => {
    switch (polypharmacyRiskLevel) {
      case 'Critical':
        return {
          bg: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300',
          badge: 'bg-rose-600 text-white',
          gauge: 'from-rose-500 to-red-600',
          icon: ShieldAlert,
        };
      case 'High':
        return {
          bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300',
          badge: 'bg-amber-600 text-white',
          gauge: 'from-amber-500 to-orange-600',
          icon: AlertTriangle,
        };
      case 'Moderate':
        return {
          bg: 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300',
          badge: 'bg-blue-600 text-white',
          gauge: 'from-blue-500 to-indigo-600',
          icon: Activity,
        };
      default:
        return {
          bg: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300',
          badge: 'bg-emerald-600 text-white',
          gauge: 'from-emerald-500 to-teal-600',
          icon: ShieldCheck,
        };
    }
  };

  const tier = getTierColor();
  const Icon = tier.icon;

  return (
    <div
      id="ddi-risk-meter-container"
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-xs"
    >
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        {/* Left: Score Gauge & Risk Badge */}
        <div className="flex items-center gap-5">
          {/* Radial / Numerical Metric */}
          <div className="relative flex items-center justify-center shrink-0">
            <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center border-2 border-slate-200 dark:border-slate-700 shadow-inner">
              <span className="text-3xl font-extrabold tracking-tight font-mono text-slate-900 dark:text-slate-50">
                {polypharmacyRiskScore}
              </span>
              <span className="text-[10px] uppercase font-bold text-slate-400">/ 100 Risk</span>
            </div>
            {polypharmacyRiskLevel === 'Critical' && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-600"></span>
              </span>
            )}
          </div>

          {/* Risk Level & Clinical Meaning */}
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold ${tier.badge}`}>
                <Icon className="w-3.5 h-3.5" />
                {polypharmacyRiskLevel} Risk Regimen
              </span>

              {/* Server Cache Telemetry Pill */}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <Zap className="w-3 h-3 text-amber-500" />
                {cached || cacheHit ? (
                  <span>⚡ Server Cache HIT ({analysisTimeMs}ms)</span>
                ) : (
                  <span>🔄 Server Computed ({analysisTimeMs}ms)</span>
                )}
              </span>
            </div>

            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {riskInterpretation}
            </p>
          </div>
        </div>

        {/* Right: Severity Breakdown Counts */}
        <div className="w-full lg:w-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-2.5 rounded-xl text-center">
            <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 block">
              Contraindicated
            </span>
            <span className="text-lg font-mono font-extrabold text-rose-700 dark:text-rose-300">
              {contraindicatedCount}
            </span>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-2.5 rounded-xl text-center">
            <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 block">
              Major Severity
            </span>
            <span className="text-lg font-mono font-extrabold text-amber-700 dark:text-amber-300">
              {majorCount}
            </span>
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-2.5 rounded-xl text-center">
            <span className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400 block">
              Moderate
            </span>
            <span className="text-lg font-mono font-extrabold text-blue-700 dark:text-blue-300">
              {moderateCount}
            </span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl text-center">
            <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
              Minor / None
            </span>
            <span className="text-lg font-mono font-extrabold text-slate-700 dark:text-slate-300">
              {minorCount}
            </span>
          </div>
        </div>
      </div>

      {/* Progress Bar Gauge */}
      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
          Composite Burden
        </span>
        <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${tier.gauge} transition-all duration-500`}
            style={{ width: `${Math.max(polypharmacyRiskScore, 4)}%` }}
          />
        </div>
        <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0">
          {totalInteractions} Interaction{totalInteractions !== 1 ? 's' : ''} across {totalMedicines} Drug{totalMedicines !== 1 ? 's' : ''}
        </span>
      </div>
    </div>
  );
};

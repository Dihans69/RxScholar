import React from 'react';
import { DDIAnalysisResult, DDICypMatrixItem } from '../../types';
import { FlaskConical, AlertCircle, ShieldAlert, ArrowRight } from 'lucide-react';

interface DDICypCompetitionMatrixProps {
  analysis: DDIAnalysisResult;
}

export const DDICypCompetitionMatrix: React.FC<DDICypCompetitionMatrixProps> = ({ analysis }) => {
  const cypList = analysis.cypMatrix;

  return (
    <div
      id="ddi-cyp-matrix-container"
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-xs space-y-4"
    >
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-emerald-600" />
          Cytochrome P450 (CYP) Enzymatic Competition Matrix
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Evaluates phase-I hepatic metabolic pathway conflicts, substrate accumulation risks, and prodrug bioactivation blocks.
        </p>
      </div>

      {cypList.length === 0 ? (
        <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
          No significant CYP enzyme substrate/inhibitor overlap detected in this regimen.
        </div>
      ) : (
        <div className="space-y-3">
          {cypList.map((item, idx) => {
            const hasConflict = item.inhibitors.length > 0 && item.substrates.length > 0;
            return (
              <div
                key={idx}
                className={`p-4 rounded-xl border transition ${
                  hasConflict
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/80'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md font-mono font-bold text-xs bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      {item.enzyme}
                    </span>
                    {hasConflict && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-600 text-white">
                        <AlertCircle className="w-3 h-3" />
                        Inhibitor + Substrate Conflict
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mb-2">
                  {/* Inhibitors */}
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-rose-500 block mb-1">
                      Potent / Moderate Inhibitor(s)
                    </span>
                    {item.inhibitors.length > 0 ? (
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        {item.inhibitors.join(', ')}
                      </span>
                    ) : (
                      <span className="text-slate-400">None in active regimen</span>
                    )}
                  </div>

                  {/* Substrates */}
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-blue-500 block mb-1">
                      Metabolized Substrate(s)
                    </span>
                    {item.substrates.length > 0 ? (
                      <span className="font-semibold text-blue-700 dark:text-blue-300">
                        {item.substrates.join(', ')}
                      </span>
                    ) : (
                      <span className="text-slate-400">None in active regimen</span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  {item.riskSummary}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

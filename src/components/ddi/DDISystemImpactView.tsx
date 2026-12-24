import React from 'react';
import { DDIAnalysisResult, DDISystemImpact, DDIInteractionSeverity } from '../../types';
import {
  Heart,
  FlaskConical,
  Activity,
  Droplet,
  Brain,
  Layers,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

interface DDISystemImpactViewProps {
  analysis: DDIAnalysisResult;
}

export const DDISystemImpactView: React.FC<DDISystemImpactViewProps> = ({ analysis }) => {
  const impacts = analysis.systemImpacts;

  const getSystemIcon = (system: string) => {
    switch (system) {
      case 'Cardiovascular & QT':
        return Heart;
      case 'Hepatic & CYP Enzymes':
        return FlaskConical;
      case 'Renal & Electrolytes':
        return Activity;
      case 'Hematologic & Bleeding':
        return Droplet;
      case 'Central Nervous System':
        return Brain;
      default:
        return Layers;
    }
  };

  const getSeverityBadge = (severity: DDIInteractionSeverity) => {
    switch (severity) {
      case 'Contraindicated':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800';
      case 'Major':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border-orange-300 dark:border-orange-800';
      case 'Moderate':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-800';
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200';
    }
  };

  return (
    <div
      id="ddi-system-impacts-container"
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-xs space-y-4"
    >
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-600" />
          Organ & Pharmacological System Breakdown
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Targeted organ vulnerabilities and systemic physiological stress points.
        </p>
      </div>

      {impacts.length === 0 ? (
        <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
          No organ system toxicities or major competitive clearances flagged.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {impacts.map((imp, idx) => {
            const Icon = getSystemIcon(imp.system);
            return (
              <div
                key={idx}
                className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-600 shadow-2xs">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {imp.system}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getSeverityBadge(
                      imp.maxSeverity
                    )}`}
                  >
                    {imp.maxSeverity} ({imp.alertCount} alert{imp.alertCount > 1 ? 's' : ''})
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {imp.clinicalSummary}
                </p>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Involved Drugs:
                  </span>
                  {imp.involvedMedicines.map((medName, mIdx) => (
                    <span
                      key={mIdx}
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      {medName}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

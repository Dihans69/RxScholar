import React, { useState } from 'react';
import { DDIInteractionPair, DDIInteractionSeverity } from '../../types';
import {
  ShieldAlert,
  AlertTriangle,
  Activity,
  Clock,
  Award,
  ChevronDown,
  ChevronUp,
  Stethoscope,
  BookOpen,
  ArrowRight,
} from 'lucide-react';

interface DDIInteractionDetailCardProps {
  interaction: DDIInteractionPair;
  defaultExpanded?: boolean;
}

export const DDIInteractionDetailCard: React.FC<DDIInteractionDetailCardProps> = ({
  interaction,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const getSeverityBadge = (severity: DDIInteractionSeverity) => {
    switch (severity) {
      case 'Contraindicated':
        return {
          bg: 'bg-rose-100 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300',
          badge: 'bg-rose-600 text-white',
          border: 'border-l-4 border-l-rose-600',
          icon: ShieldAlert,
        };
      case 'Major':
        return {
          bg: 'bg-orange-100 dark:bg-orange-950/60 border-orange-300 dark:border-orange-800 text-orange-800 dark:text-orange-300',
          badge: 'bg-orange-600 text-white',
          border: 'border-l-4 border-l-orange-600',
          icon: AlertTriangle,
        };
      case 'Moderate':
        return {
          bg: 'bg-blue-100 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-300',
          badge: 'bg-blue-600 text-white',
          border: 'border-l-4 border-l-blue-600',
          icon: Activity,
        };
      default:
        return {
          bg: 'bg-slate-100 dark:bg-slate-800 border-slate-200 text-slate-700 dark:text-slate-300',
          badge: 'bg-slate-600 text-white',
          border: 'border-l-4 border-l-slate-400',
          icon: Activity,
        };
    }
  };

  const style = getSeverityBadge(interaction.severity);
  const Icon = style.icon;

  return (
    <div
      id={`ddi-card-${interaction.id}`}
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden transition-all duration-200 ${style.border}`}
    >
      {/* Header Bar */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="p-4 md:p-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`p-2 rounded-xl shrink-0 ${style.bg}`}>
            <Icon className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${style.badge}`}>
                {interaction.severity}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {interaction.category}
              </span>
              {interaction.cypInvolved && interaction.cypInvolved.length > 0 && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {interaction.cypInvolved.join(', ')}
                </span>
              )}
            </div>

            <h4 className="text-sm md:text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2 flex-wrap">
              <span>{interaction.medicineA.name}</span>
              <span className="text-slate-400 font-normal">+</span>
              <span>{interaction.medicineB.name}</span>
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            title={expanded ? 'Collapse' : 'Expand'}
          >
            {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Primary Clinical Summary (Always Visible) */}
      <div className="px-4 md:px-5 pb-4 pt-0">
        <p className="text-xs md:text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
          {interaction.clinicalConsequence}
        </p>
      </div>

      {/* Expanded Clinical Sections */}
      {expanded && (
        <div className="px-4 md:px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-4 bg-slate-50/40 dark:bg-slate-950/20 text-xs">
          {/* Pharmacologic Mechanism */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
              Biochemical / Pharmacokinetic Mechanism
            </span>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              {interaction.mechanism}
            </p>
          </div>

          {/* Pharmacist Clinical Recommendation */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Stethoscope className="w-3.5 h-3.5" />
              Pharmacist & Clinical Management Strategy
            </span>
            <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 rounded-xl text-emerald-900 dark:text-emerald-200 font-medium leading-relaxed">
              {interaction.managementRecommendation}
            </div>
          </div>

          {/* Metadata Footer: Onset & Evidence */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span><strong>Onset Timing:</strong> {interaction.onset}</span>
            </div>

            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Award className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span><strong>Evidence:</strong> {interaction.evidenceLevel}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

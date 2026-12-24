import React from 'react';
import { EvidenceClassification } from '../../types';
import { CheckCircle2, BookOpen, Cpu, Lightbulb, FlaskConical, AlertTriangle } from 'lucide-react';

interface EvidenceBadgeProps {
  type?: EvidenceClassification | string;
  level?: EvidenceClassification | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const EvidenceClassificationBadge: React.FC<EvidenceBadgeProps> = ({
  type,
  level,
  size = 'md',
  showIcon = true,
}) => {
  const effectiveType = type ?? level ?? 'Unverified Information';
  const getBadgeConfig = () => {
    switch (effectiveType) {
      case 'Published Evidence':
      case 'Randomized Controlled Trial':
      case 'Meta-Analysis':
        return {
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
          icon: BookOpen,
          label: 'Published Evidence',
        };
      case 'Experimental Result':
      case 'Preclinical Study':
        return {
          bg: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
          icon: FlaskConical,
          label: 'Experimental Result',
        };
      case 'Computational Prediction':
      case 'In Silico Hypothesis':
        return {
          bg: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
          icon: Cpu,
          label: 'Computational Prediction',
        };
      case 'Research Hypothesis':
      case 'Hypothesis':
        return {
          bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
          icon: Lightbulb,
          label: 'Research Hypothesis',
        };
      case 'Educational Information':
        return {
          bg: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
          icon: CheckCircle2,
          label: 'Educational Info',
        };
      case 'Unverified Information':
      default:
        return {
          bg: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
          icon: AlertTriangle,
          label: effectiveType || 'Unverified Information',
        };
    }
  };

  const config = getBadgeConfig();
  const Icon = config.icon;

  const sizeClasses = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3 py-1.5 gap-2 font-medium',
  }[size];

  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium ${config.bg} ${sizeClasses}`}
      title={`Classification: ${config.label}`}
    >
      {showIcon && <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />}
      <span>{config.label}</span>
    </span>
  );
};

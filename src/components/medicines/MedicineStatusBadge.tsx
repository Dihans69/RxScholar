import React from 'react';
import { Lock, FileText, ShoppingBag, Store, ShieldAlert, Sparkles } from 'lucide-react';

export type PrescriptionStatusType =
  | 'Rx Only'
  | 'OTC'
  | 'Controlled Substance'
  | 'Behind-the-Counter'
  | string;

interface MedicineStatusBadgeProps {
  status: PrescriptionStatusType;
  schedule?: string; // e.g. "C-II", "Schedule II", "Schedule IV"
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  showSchedule?: boolean;
  variant?: 'badge' | 'pill' | 'subtle' | 'outline';
  className?: string;
  id?: string;
}

export const getStatusConfig = (status: PrescriptionStatusType) => {
  const normalized = (status || '').toLowerCase().trim();

  if (normalized.includes('controlled') || normalized.includes('schedule') || normalized.includes('c-ii') || normalized.includes('c-iv')) {
    return {
      type: 'controlled' as const,
      label: 'Controlled Substance',
      shortLabel: 'Controlled (C-II/IV)',
      code: 'C-II',
      icon: Lock,
      badgeClass:
        'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-950/80 dark:text-purple-200 dark:border-purple-800/80',
      pillClass: 'bg-purple-600 text-white border-purple-700',
      dotColor: 'bg-purple-500',
      description: 'DEA Schedule Controlled Substance — Requires secure storage & official tamper-resistant prescription.',
    };
  }

  if (normalized.includes('otc') || normalized.includes('over-the-counter') || normalized.includes('non-rx')) {
    return {
      type: 'otc' as const,
      label: 'Over-the-Counter (OTC)',
      shortLabel: 'OTC',
      code: 'OTC',
      icon: ShoppingBag,
      badgeClass:
        'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-800/80',
      pillClass: 'bg-emerald-600 text-white border-emerald-700',
      dotColor: 'bg-emerald-500',
      description: 'Over-the-Counter (OTC) — Available without a medical prescription for self-care.',
    };
  }

  if (normalized.includes('behind') || normalized.includes('btc') || normalized.includes('pharmacy only')) {
    return {
      type: 'btc' as const,
      label: 'Behind-the-Counter (BTC)',
      shortLabel: 'BTC / Pharmacy Only',
      code: 'BTC',
      icon: Store,
      badgeClass:
        'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-800/80',
      pillClass: 'bg-amber-600 text-white border-amber-700',
      dotColor: 'bg-amber-500',
      description: 'Behind-the-Counter (BTC) — Dispensed under pharmacist supervision without prescription with ID log.',
    };
  }

  // Default to Prescription Only (Rx)
  return {
    type: 'rx' as const,
    label: 'Prescription Only (Rx Only)',
    shortLabel: 'Rx Only',
    code: 'Rx',
    icon: FileText,
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-800/80',
    pillClass: 'bg-rose-600 text-white border-rose-700',
    dotColor: 'bg-rose-500',
    description: 'Prescription Only (Rx) — Requires a licensed healthcare practitioner prescription to dispense.',
  };
};

export const MedicineStatusBadge: React.FC<MedicineStatusBadgeProps> = ({
  status,
  schedule,
  size = 'sm',
  showIcon = true,
  showSchedule = true,
  variant = 'badge',
  className = '',
  id,
}) => {
  const config = getStatusConfig(status);
  const IconComponent = config.icon;

  const sizeClasses = {
    xs: 'text-[10px] px-1.5 py-0.5 gap-1 font-bold',
    sm: 'text-[11px] px-2 py-0.5 gap-1.5 font-bold',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-bold',
    lg: 'text-sm px-3.5 py-1.5 gap-2 font-bold',
  };

  const iconSizes = {
    xs: 'w-2.5 h-2.5',
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  };

  const displayedLabel = size === 'xs' ? config.shortLabel : config.shortLabel;

  return (
    <span
      id={id}
      title={config.description}
      className={`inline-flex items-center rounded-md border tracking-wider uppercase transition-colors shadow-2xs select-none ${
        sizeClasses[size]
      } ${
        variant === 'pill'
          ? config.pillClass
          : config.badgeClass
      } ${className}`}
    >
      {showIcon && <IconComponent className={`${iconSizes[size]} shrink-0`} />}
      <span>{displayedLabel}</span>

      {showSchedule && schedule && (
        <span className="ml-0.5 px-1 py-0.2 rounded bg-black/10 dark:bg-white/10 text-[9px] font-mono font-extrabold lowercase tracking-normal">
          {schedule}
        </span>
      )}
    </span>
  );
};

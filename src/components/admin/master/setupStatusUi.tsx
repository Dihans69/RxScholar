/**
 * Shared visual status badges and labels for Setup Wizard, Health Centre, and Propagation Monitor.
 */
import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  ExternalLink,
  Rocket,
  Hammer,
  Clock,
  MinusCircle,
  ShieldCheck,
} from 'lucide-react';
import type { DeploymentStatus, SetupItemStatus } from '../../../types/setupWizard';

export const SETUP_STATUS_META: Record<
  SetupItemStatus,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  verified: {
    label: 'Verified',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    icon: CheckCircle2,
  },
  configured: {
    label: 'Configured',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    icon: ShieldCheck,
  },
  needs_credential: {
    label: 'Needs Credential',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    icon: KeyRound,
  },
  needs_attention: {
    label: 'Needs Attention',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    icon: AlertTriangle,
  },
  external_action_required: {
    label: 'External Action',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
    icon: ExternalLink,
  },
  deployment_required: {
    label: 'Deployment Required',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
    icon: Rocket,
  },
  build_required: {
    label: 'Build Required',
    badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/35',
    icon: Hammer,
  },
  optional: {
    label: 'Optional',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
    icon: Clock,
  },
  not_applicable: {
    label: 'Not Applicable',
    badgeClass: 'bg-slate-900 text-slate-500 border-slate-800',
    icon: MinusCircle,
  },
};

export const SetupStatusBadge: React.FC<{ status: SetupItemStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const meta = SETUP_STATUS_META[status] || SETUP_STATUS_META.optional;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      } ${meta.badgeClass}`}
    >
      <Icon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      {meta.label}
    </span>
  );
};

export const DEPLOYMENT_STATUS_META: Record<DeploymentStatus, { label: string; cls: string }> = {
  draft: { label: 'Draft', cls: 'bg-slate-800 text-slate-300 border-slate-700' },
  validation_pending: { label: 'Validation Pending', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  invalid: { label: 'Invalid', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  ready_to_publish: { label: 'Ready to Publish', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  publishing: { label: 'Publishing', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  published: { label: 'Published', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  applied: { label: 'Applied', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  propagating: { label: 'Propagating', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  verified: { label: 'Verified Live', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  partially_applied: { label: 'Partially Applied', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  failed: { label: 'Failed', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  requires_external_action: { label: 'External Action', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  requires_redeployment: { label: 'Redeployment Required', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  requires_build: { label: 'Build Required', cls: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' },
  rolled_back: { label: 'Rolled Back', cls: 'bg-amber-500/15 text-amber-200 border-amber-500/30' },
};

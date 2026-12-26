import React from 'react';
import { AlertCircle, CheckCircle2, Cpu, Database, FlaskConical, Sparkles } from 'lucide-react';
import type { DiscoveryJobRecord, DiscoveryToolStatus, EvidenceCategory } from '../../types/discoveryAi';

export const EvidenceBadge: React.FC<{ category: EvidenceCategory }> = ({ category }) => {
  const styles: Record<EvidenceCategory, { label: string; cls: string; icon: React.ReactNode }> = {
    ai_suggestion: {
      label: 'AI-Generated Suggestion',
      cls: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800',
      icon: <Sparkles className="h-3 w-3" />,
    },
    retrieved_evidence: {
      label: 'Retrieved Evidence',
      cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
      icon: <Database className="h-3 w-3" />,
    },
    computational_prediction: {
      label: 'Computational Prediction',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
      icon: <Cpu className="h-3 w-3" />,
    },
    experimental_finding: {
      label: 'Experimental Data',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
      icon: <FlaskConical className="h-3 w-3" />,
    },
  };
  const cfg = styles[category] || styles.ai_suggestion;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.cls}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
};

export const ComputeProviderBanner: React.FC<{
  tool?: DiscoveryToolStatus;
  warning?: string;
}> = ({ tool, warning }) => {
  if (!tool) return null;
  if (tool.configured) {
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 p-3.5 flex items-start gap-2.5 text-xs">
        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-emerald-900 dark:text-emerald-200">
            {tool.name} Connected ({tool.tools.join(', ')})
          </p>
          <p className="text-emerald-700 dark:text-emerald-300 mt-0.5">
            Backend HTTPS compute worker configured. Jobs execute asynchronously on the server.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs">
      <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
      <div className="space-y-1">
        <p className="font-semibold text-amber-900 dark:text-amber-200">
          Compute Provider Not Configured — {tool.name} ({tool.tools.join(', ')})
        </p>
        <p className="text-amber-800 dark:text-amber-300">
          {warning || 'Configure a supported provider in Admin Panel → API & AI Integrations. Submitting a job records an honest configuration_required status without generating simulated results.'}
        </p>
        <p className="text-[11px] text-amber-700/90 dark:text-amber-300/80">{tool.setupInstructions}</p>
      </div>
    </div>
  );
};

export const JobStatusPill: React.FC<{ status: DiscoveryJobRecord['status'] }> = ({ status }) => {
  const map: Record<DiscoveryJobRecord['status'], string> = {
    queued: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300',
    running: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300',
    failed: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300',
    cancelled: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400',
    paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300',
    configuration_required: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${map[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Rocket,
  Eye,
  X,
  CheckCircle2,
  Server,
  Database,
  Shield,
  Globe,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { masterAdminClient } from '../../../services/masterAdminClient';
import type { SetupScanReport } from '../../../types/setupWizard';
import { SetupStatusBadge } from './setupStatusUi';

interface SetupWelcomeBannerProps {
  onStartSetup: () => void;
  onViewOverview: () => void;
}

/**
 * Non-blocking First-Time Master Admin Welcome Card & persistent Project Setup Health strip.
 * Reads real project detection data from GET /api/master-admin/setup/scan.
 */
export const SetupWelcomeBanner: React.FC<SetupWelcomeBannerProps> = ({
  onStartSetup,
  onViewOverview,
}) => {
  const [report, setReport] = useState<SetupScanReport | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    masterAdminClient
      .runSetupScan()
      .then((r) => {
        if (active) {
          setReport(r);
          setDismissed(Boolean(r.initialSetupState.welcomeDismissed && r.initialSetupState.initialSetupCompleted));
        }
      })
      .catch(() => {
        // Non-fatal: keep existing Admin Overview fully functional
      });
    return () => {
      active = false;
    };
  }, []);

  if (!report) return null;

  const arch = report.architecture;

  const handleDismiss = async () => {
    setDismissed(true);
    try {
      await masterAdminClient.updateSetupState({ welcomeDismissed: true });
    } catch {
      // ignore
    }
  };

  // Compact health strip once initial setup is completed (or welcome dismissed)
  if (report.initialSetupState.initialSetupCompleted || dismissed) {
    return (
      <div className="mb-5 rounded-xl bg-slate-900 border border-slate-700/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-white inline-flex items-center gap-1.5 mr-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Project Setup Health ({report.overallCompletionPct}%)
          </span>
          {report.healthTiles.slice(0, 6).map((tile) => (
            <button
              key={tile.key}
              type="button"
              onClick={onViewOverview}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-600 text-[10px] text-slate-300 cursor-pointer"
            >
              <span className="font-semibold">{tile.label}:</span>
              <SetupStatusBadge status={tile.status} compact />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onViewOverview}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold cursor-pointer"
        >
          Open Setup &amp; Health Centre
        </button>
      </div>
    );
  }

  // Full First-Time Setup Welcome Screen (non-blocking)
  return (
    <div className="mb-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 border border-emerald-500/35 p-5 shadow-xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
            Initial Project Setup Centre
          </div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            Welcome to your Master Admin Control Center
          </h2>
          <p className="text-xs text-slate-300">
            <strong>{arch.projectName}</strong> · {arch.projectType} · Environment:{' '}
            <span className="uppercase font-mono text-amber-300">{arch.environment}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          title="Minimize welcome card"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Detected Architecture Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
          <div className="text-slate-400 flex items-center gap-1.5 font-semibold">
            <Server className="w-3.5 h-3.5 text-sky-400" /> Backend &amp; Hosting
          </div>
          <div className="text-slate-100 font-medium truncate">{arch.hostingProvider}</div>
          <div className="text-slate-500 text-[10px] truncate">{arch.backendProvider}</div>
        </div>
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
          <div className="text-slate-400 flex items-center gap-1.5 font-semibold">
            <Database className="w-3.5 h-3.5 text-emerald-400" /> Database
          </div>
          <div className="text-slate-100 font-medium truncate">{arch.databaseProvider}</div>
          <div className="text-slate-500 text-[10px] truncate">{arch.integrationsSummary.total} integrations catalogued</div>
        </div>
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
          <div className="text-slate-400 flex items-center gap-1.5 font-semibold">
            <Shield className="w-3.5 h-3.5 text-indigo-400" /> Authentication
          </div>
          <div className="text-slate-100 font-medium truncate">{arch.authProvider}</div>
          <div className="text-slate-500 text-[10px] truncate">
            {arch.hasFirebaseFunctions ? `${arch.firebaseSummary.cloudFunctionsCount} Cloud Functions in source` : 'Server Auth'}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
          <div className="text-slate-400 flex items-center gap-1.5 font-semibold">
            <Globe className="w-3.5 h-3.5 text-amber-400" /> Completion
          </div>
          <div className="text-emerald-300 font-extrabold text-base">{report.overallCompletionPct}% Ready</div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${report.overallCompletionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stack Tags + Task Counters */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-semibold">
            Required: {report.requiredCompleted}/{report.requiredTotal}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-sky-300 font-semibold">
            Recommended: {report.recommendedCompleted}/{report.recommendedTotal}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400">
            Optional: {report.optionalTotal}
          </span>
          {report.needsCredentialCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold inline-flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> {report.needsCredentialCount} missing credential(s)
            </span>
          )}
          {report.deploymentRequiredCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-semibold">
              {report.deploymentRequiredCount} deployment action(s)
            </span>
          )}
          {report.buildRequiredCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300 font-semibold">
              {report.buildRequiredCount} build required
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onViewOverview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold cursor-pointer transition"
          >
            <Eye className="w-3.5 h-3.5" />
            VIEW SETUP OVERVIEW
          </button>
          <button
            type="button"
            onClick={onStartSetup}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer shadow-lg shadow-emerald-950/50 transition"
          >
            <Rocket className="w-3.5 h-3.5" />
            START INITIAL SETUP
          </button>
        </div>
      </div>

      {/* Detected Tech Stack */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80 text-[10px] text-slate-400">
        <Layers className="w-3 h-3 text-slate-500" />
        <span className="font-semibold text-slate-300">Detected stack:</span>
        {arch.stackTags.map((tag) => (
          <span key={tag} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
};

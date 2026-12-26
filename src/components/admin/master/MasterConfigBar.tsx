import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, RotateCcw, UploadCloud, ShieldCheck, Loader2, FileSearch, X } from 'lucide-react';
import { masterAdminClient, type MasterAdminStatePayload } from '../../../services/masterAdminClient';
import type { ConfigDiffPreview } from '../../../types/setupWizard';

interface MasterConfigBarProps {
  state: MasterAdminStatePayload;
  busy: boolean;
  onValidate: () => Promise<{ valid: boolean; errors: string[]; warnings: string[] }>;
  onPublish: (summary: string) => Promise<void>;
  onDiscard: () => Promise<void>;
  onJumpToVersions: () => void;
}

export const MasterConfigBar: React.FC<MasterConfigBarProps> = ({
  state,
  busy,
  onValidate,
  onPublish,
  onDiscard,
  onJumpToVersions,
}) => {
  const [summary, setSummary] = useState('');
  const [showPublishBox, setShowPublishBox] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  } | null>(null);
  const [diffPreview, setDiffPreview] = useState<ConfigDiffPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const handleValidateClick = async () => {
    const res = await onValidate();
    setValidationResult(res);
  };

  const handlePreviewClick = async () => {
    if (diffPreview) {
      setDiffPreview(null);
      return;
    }
    setLoadingPreview(true);
    try {
      const preview = await masterAdminClient.getDiffPreview();
      setDiffPreview(preview);
    } catch {
      setDiffPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handlePublishSubmit = async () => {
    const note = summary.trim() || `Published updates to ${state.changedSections.join(', ') || 'configuration'}`;
    await onPublish(note);
    setSummary('');
    setShowPublishBox(false);
    setValidationResult(null);
  };

  return (
    <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3.5 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Live v{state.versionNumber}
          </span>
          {state.hasUnpublishedChanges ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              Unpublished Draft ({state.changedSections.length} section{state.changedSections.length === 1 ? '' : 's'})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Draft matches live
            </span>
          )}
          {state.changedSections.map((sec) => (
            <span
              key={sec}
              className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-amber-200"
            >
              {sec}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onJumpToVersions}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            History ({state.versionsCount})
          </button>
          <button
            type="button"
            disabled={busy || loadingPreview}
            onClick={handlePreviewClick}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-500/30 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {loadingPreview ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSearch className="w-3.5 h-3.5" />}
            Preview Diff
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleValidateClick}
            className="px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            Validate
          </button>
          {state.hasUnpublishedChanges && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onDiscard}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-200 border border-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Discard
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowPublishBox((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 shadow-sm"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                Publish Changes
              </button>
            </>
          )}
        </div>
      </div>

      {showPublishBox && state.hasUnpublishedChanges && (
        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Release summary (e.g., Updated theme colors and enabled custom page)"
            className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-hidden focus:border-emerald-500"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handlePublishSubmit}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Confirm & Publish Live
          </button>
        </div>
      )}

      {validationResult && (
        <div
          className={`p-2.5 rounded-lg border text-xs space-y-1 ${
            validationResult.valid
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="font-bold">
            {validationResult.valid ? 'Validation passed — safe to publish.' : 'Validation blocked publish:'}
          </div>
          {validationResult.errors.map((err, i) => (
            <div key={i} className="text-[11px]">• {err}</div>
          ))}
          {validationResult.warnings.map((w, i) => (
            <div key={i} className="text-[11px] text-amber-300">⚠ {w}</div>
          ))}
        </div>
      )}

      {diffPreview && (
        <div className="p-3 rounded-lg bg-slate-950 border border-indigo-500/35 text-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-indigo-200 flex flex-wrap items-center gap-2">
              <span>Configuration Preview (Base v{diffPreview.baseVersion} · {diffPreview.totalChanges} change{diffPreview.totalChanges === 1 ? '' : 's'})</span>
              {diffPreview.highImpact && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[10px] uppercase">
                  High Impact
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDiffPreview(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {diffPreview.affectedModules.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="text-slate-400 font-semibold">Affected modules:</span>
              {diffPreview.affectedModules.map((m) => (
                <span key={m} className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200">
                  {m}
                </span>
              ))}
            </div>
          )}

          {diffPreview.compatibilityWarnings.map((w, i) => (
            <div key={i} className="text-[11px] text-amber-300">⚠ {w}</div>
          ))}
          {diffPreview.securityImplications.map((w, i) => (
            <div key={i} className="text-[11px] text-rose-300">🛡 {w}</div>
          ))}

          {diffPreview.diffs.length === 0 ? (
            <div className="text-[11px] text-emerald-300">No pending differences — draft matches live v{diffPreview.baseVersion}.</div>
          ) : (
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {diffPreview.diffs.map((d, idx) => (
                <div key={idx} className="p-2 rounded bg-slate-900 border border-slate-800 font-mono text-[10px] space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-amber-200 font-bold">{d.path}</span>
                    <span className="text-slate-500 uppercase">{d.changeType} · {d.impact}</span>
                  </div>
                  <div className="text-rose-300 break-all">- {d.currentValue}</div>
                  <div className="text-emerald-300 break-all">+ {d.proposedValue}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

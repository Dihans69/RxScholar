import React, { useCallback, useEffect, useState } from 'react';
import {
  Loader2,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  BookOpen,
  Play,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  FileSearch,
} from 'lucide-react';
import { masterAdminClient } from '../../../services/masterAdminClient';
import type { AppIdentityConfig } from '../../../types/masterAdmin';
import type {
  ConfigDiffPreview,
  SetupCheckItem,
  SetupScanReport,
} from '../../../types/setupWizard';
import { SetupStatusBadge } from './setupStatusUi';

interface FirstTimeSetupWizardProps {
  identity: AppIdentityConfig;
  busy: boolean;
  onSaveIdentity: (next: AppIdentityConfig) => Promise<void>;
  onPublishDraft: (summary: string) => Promise<void>;
  onJumpToMasterSection: (section: string) => void;
  onJumpToAdminTab?: (tabId: string) => void;
}

export const FirstTimeSetupWizard: React.FC<FirstTimeSetupWizardProps> = ({
  identity,
  busy,
  onSaveIdentity,
  onPublishDraft,
  onJumpToMasterSection,
  onJumpToAdminTab,
}) => {
  const [report, setReport] = useState<SetupScanReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStage, setActiveStage] = useState<number>(1);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [expandedGuides, setExpandedGuides] = useState<Record<string, boolean>>({});
  const [diffPreview, setDiffPreview] = useState<ConfigDiffPreview | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'warn'; msg: string } | null>(null);

  // Stage 1 inline editable identity draft
  const [idForm, setIdForm] = useState<AppIdentityConfig>(identity);
  const [activeEnv, setActiveEnv] = useState<'development' | 'staging' | 'production'>('development');

  useEffect(() => {
    setIdForm(identity);
  }, [identity]);

  const loadScan = useCallback(async () => {
    setLoading(true);
    try {
      const data = await masterAdminClient.runSetupScan();
      setReport(data);
      setActiveEnv(data.initialSetupState.activeEnvironment || data.architecture.environment);
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Scan failed.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScan();
  }, [loadScan]);

  const handleRunTest = async (testKey: string) => {
    setTestingKey(testKey);
    setFeedback(null);
    try {
      const res = await masterAdminClient.runDiagnosticTest(testKey);
      setFeedback({
        type: res.status === 'pass' ? 'ok' : res.status === 'fail' ? 'err' : 'warn',
        msg: `[${testKey}] ${res.message} (${res.latencyMs} ms)`,
      });
      await loadScan();
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Diagnostic failed.' });
    } finally {
      setTestingKey(null);
    }
  };

  const handleRunAllTests = async () => {
    setRunningAll(true);
    setFeedback(null);
    try {
      const { results, report: updated } = await masterAdminClient.runAllDiagnostics();
      setReport(updated);
      const passed = results.filter((r) => r.status === 'pass').length;
      const failed = results.filter((r) => r.status === 'fail').length;
      setFeedback({
        type: failed > 0 ? 'warn' : 'ok',
        msg: `System tests finished: ${passed}/${results.length} passed${failed > 0 ? `, ${failed} failed` : ''}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Diagnostics failed.' });
    } finally {
      setRunningAll(false);
    }
  };

  const handleSaveStage1 = async () => {
    setFeedback(null);
    try {
      await onSaveIdentity(idForm);
      await masterAdminClient.updateSetupState({
        activeEnvironment: activeEnv,
        reviewedStages: Array.from(new Set([...(report?.initialSetupState.reviewedStages || []), 1])),
      });
      await loadScan();
      setFeedback({ type: 'ok', msg: 'Project identity saved to draft & active environment updated.' });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed to save Stage 1.' });
    }
  };

  const handleMarkReviewed = async (stageNum: number) => {
    const next = Array.from(new Set([...(report?.initialSetupState.reviewedStages || []), stageNum]));
    try {
      await masterAdminClient.updateSetupState({ reviewedStages: next });
      await loadScan();
    } catch {
      // ignore
    }
  };

  const handlePreviewAll = async () => {
    setFeedback(null);
    try {
      const preview = await masterAdminClient.getDiffPreview();
      setDiffPreview(preview);
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Preview failed.' });
    }
  };

  const handleValidateAll = async () => {
    setFeedback(null);
    try {
      const val = await masterAdminClient.validateDraft();
      setFeedback({
        type: val.valid ? 'ok' : 'err',
        msg: val.valid
          ? `Configuration valid${val.warnings.length ? ` (${val.warnings.length} warning(s))` : ' — ready to publish'}.`
          : `Validation errors: ${val.errors.join(' · ')}`,
      });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Validation failed.' });
    }
  };

  const handleApplyApproved = async () => {
    setFeedback(null);
    try {
      await onPublishDraft('Applied approved configuration from First-Time Setup Wizard');
      await loadScan();
      setDiffPreview(null);
      setFeedback({ type: 'ok', msg: 'Approved draft configuration published live and propagating to connected clients.' });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Publish failed.' });
    }
  };

  const handleCompleteSetup = async (allowWithWarnings = false) => {
    setFeedback(null);
    try {
      const { report: nextReport } = await masterAdminClient.completeInitialSetup(allowWithWarnings);
      setReport(nextReport);
      setFeedback({ type: 'ok', msg: 'Initial Setup marked complete! You can revisit Setup & Health Centre anytime.' });
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Cannot complete setup yet.' });
    }
  };

  const handleReopenSetup = async () => {
    try {
      await masterAdminClient.reopenInitialSetup();
      await loadScan();
      setFeedback({ type: 'ok', msg: 'Setup Wizard reopened.' });
    } catch {
      // ignore
    }
  };

  if (loading && !report) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
        <span className="text-xs font-medium">Scanning project architecture, Firebase rules, env vars &amp; integrations...</span>
      </div>
    );
  }

  if (!report) return null;

  const currentStage = report.stages.find((s) => s.stageNumber === activeStage) || report.stages[0];

  const renderCheckCard = (check: SetupCheckItem) => {
    const guideOpen = Boolean(expandedGuides[check.id]);
    return (
      <div
        key={check.id}
        className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 flex-1 min-w-[220px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white">{check.title}</span>
              <SetupStatusBadge status={check.status} compact />
              <span className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold bg-slate-800 text-slate-400 border border-slate-700">
                {check.priority}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{check.summary}</p>
            {check.missingItems.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {check.missingItems.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded bg-amber-950/50 border border-amber-500/30 text-[10px] text-amber-200 font-mono"
                  >
                    Missing: {m}
                  </span>
                ))}
              </div>
            )}
            {check.lastTestMessage && (
              <div className="text-[11px] text-sky-300 pt-1">
                Last check ({check.lastTestedAt ? new Date(check.lastTestedAt).toLocaleTimeString() : '—'}):{' '}
                {check.lastTestMessage}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {check.testable && check.testKey && (
              <button
                type="button"
                disabled={testingKey === check.testKey}
                onClick={() => handleRunTest(check.testKey!)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-200 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {testingKey === check.testKey ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Play className="w-3 h-3" />
                )}
                Test Connection
              </button>
            )}
            {check.masterSectionTarget && (
              <button
                type="button"
                onClick={() => onJumpToMasterSection(check.masterSectionTarget!)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                Configure <ArrowRight className="w-3 h-3" />
              </button>
            )}
            {check.adminTabTarget && onJumpToAdminTab && (
              <button
                type="button"
                onClick={() => onJumpToAdminTab(check.adminTabTarget!)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                Open Tab <ArrowRight className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpandedGuides((prev) => ({ ...prev, [check.id]: !prev[check.id] }))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-semibold cursor-pointer"
            >
              <BookOpen className="w-3 h-3 text-amber-400" />
              Guide
              {guideOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {/* Smart Setup Guide Generator Panel */}
        {guideOpen && (
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
            <div className="space-y-1.5">
              <div><strong className="text-slate-200">What needs config:</strong> <span className="text-slate-400">{check.guide.whatNeedsConfig}</span></div>
              <div><strong className="text-slate-200">Why needed:</strong> <span className="text-slate-400">{check.guide.whyNeeded}</span></div>
              <div><strong className="text-slate-200">Dependent features:</strong> <span className="text-emerald-300">{check.guide.dependentFeatures.join(', ') || 'None'}</span></div>
              <div><strong className="text-slate-200">Where to obtain:</strong> <span className="text-slate-400">{check.guide.whereToObtain}</span></div>
              <div><strong className="text-slate-200">Where to enter:</strong> <span className="text-sky-300">{check.guide.whereToEnter}</span></div>
            </div>
            <div className="space-y-1.5">
              <div>
                <strong className="text-slate-200">How to configure:</strong>
                <ol className="list-decimal list-inside text-slate-400 space-y-0.5 mt-0.5">
                  {check.guide.howToConfigure.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
              <div><strong className="text-slate-200">How to test:</strong> <span className="text-slate-400">{check.guide.howToTest}</span></div>
              <div><strong className="text-slate-200">Expected outcome:</strong> <span className="text-emerald-300">{check.guide.expectedOutcome}</span></div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-amber-300">
                  Deploy/Build: {check.guide.buildOrDeployRequired.replace(/_/g, ' ')}
                </span>
                {check.guide.docsUrl && (
                  <a
                    href={check.guide.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 underline"
                  >
                    Official Docs <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="rounded-xl bg-slate-900 border border-slate-700/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-white">
              First-Time Master Admin Setup Wizard — {report.overallCompletionPct}% Ready
            </span>
            {report.initialSetupState.initialSetupCompleted && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold">
                Completed {report.initialSetupState.completedAt ? new Date(report.initialSetupState.completedAt).toLocaleDateString() : ''}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Required: {report.requiredCompleted}/{report.requiredTotal} · Recommended: {report.recommendedCompleted}/{report.recommendedTotal} · External Actions: {report.externalActionCount} · Missing Credentials: {report.needsCredentialCount}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={loadScan}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Rescan Project
          </button>
          <button
            type="button"
            disabled={runningAll}
            onClick={handleRunAllTests}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {runningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            Run All Tests
          </button>
          {report.initialSetupState.initialSetupCompleted && (
            <button
              type="button"
              onClick={handleReopenSetup}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 font-semibold cursor-pointer"
            >
              Reopen Welcome
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-200'
              : feedback.type === 'err'
              ? 'bg-rose-950/45 border-rose-500/40 text-rose-200'
              : 'bg-amber-950/45 border-amber-500/40 text-amber-200'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* 14-Stage Stepper + Body */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-1 max-h-[680px] overflow-y-auto">
          {report.stages.map((s) => {
            const active = s.stageNumber === activeStage;
            const reviewed = report.initialSetupState.reviewedStages.includes(s.stageNumber);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setActiveStage(s.stageNumber)}
                className={`w-full text-left px-3 py-2 rounded-lg border transition cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-white'
                    : 'bg-transparent border-transparent hover:bg-slate-800 text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">
                    {s.stageNumber}. {s.shortTitle}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {s.applicable ? `${s.completionPct}%` : 'N/A'} {reviewed ? '· Reviewed' : ''}
                  </div>
                </div>
                <SetupStatusBadge status={s.status} compact />
              </button>
            );
          })}
        </div>

        {/* Active Stage Panel */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-400">
                Stage {currentStage.stageNumber} of 14
              </div>
              <h3 className="text-lg font-extrabold text-white">{currentStage.title}</h3>
              <p className="text-xs text-slate-400">{currentStage.description}</p>
            </div>
            <SetupStatusBadge status={currentStage.status} />
          </div>

          {/* Stage 1 Inline Editable Form */}
          {currentStage.stageNumber === 1 && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Auto-Detected Project Details (Editable)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400 font-semibold">Application Display Name</span>
                  <input
                    type="text"
                    value={idForm.appDisplayName}
                    onChange={(e) => setIdForm({ ...idForm, appDisplayName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 font-semibold">Website Name</span>
                  <input
                    type="text"
                    value={idForm.websiteName}
                    onChange={(e) => setIdForm({ ...idForm, websiteName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 font-semibold">Organization / Owner</span>
                  <input
                    type="text"
                    value={idForm.organizationName}
                    onChange={(e) => setIdForm({ ...idForm, organizationName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 font-semibold">Support Email</span>
                  <input
                    type="email"
                    value={idForm.supportEmail}
                    onChange={(e) => setIdForm({ ...idForm, supportEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 font-semibold">Official Website URL</span>
                  <input
                    type="url"
                    value={idForm.websiteUrl}
                    onChange={(e) => setIdForm({ ...idForm, websiteUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 font-semibold">Active Environment</span>
                  <select
                    value={activeEnv}
                    onChange={(e) => setActiveEnv(e.target.value as 'development' | 'staging' | 'production')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                  >
                    <option value="development">Development</option>
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                  </select>
                </label>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveStage1}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Save Stage 1 to Draft
              </button>
            </div>
          )}

          {/* Stage 14 Final Review */}
          {currentStage.stageNumber === 14 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {report.healthTiles.map((tile) => (
                  <button
                    key={tile.key}
                    type="button"
                    onClick={() => setActiveStage(tile.stageNumber)}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-600 text-left space-y-1 cursor-pointer"
                  >
                    <div className="text-[11px] font-bold text-white">{tile.label}</div>
                    <SetupStatusBadge status={tile.status} compact />
                    <div className="text-[10px] text-slate-500 truncate">{tile.detail}</div>
                  </button>
                ))}
              </div>

              {report.readinessChecks.blockers.length > 0 && (
                <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/40 space-y-1.5 text-xs text-rose-200">
                  <div className="font-bold">Required Setup Blockers ({report.readinessChecks.blockers.length}):</div>
                  {report.readinessChecks.blockers.map((b, idx) => (
                    <div key={idx}>• {b}</div>
                  ))}
                </div>
              )}

              {report.readinessChecks.warnings.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/35 space-y-1 text-xs text-amber-200">
                  <div className="font-bold">Recommended Items Pending ({report.readinessChecks.warnings.length}):</div>
                  {report.readinessChecks.warnings.map((w, idx) => (
                    <div key={idx} className="text-[11px]">• {w}</div>
                  ))}
                </div>
              )}

              {/* The 5 Requested Final Review Actions */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handlePreviewAll}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
                >
                  <FileSearch className="w-3.5 h-3.5 text-sky-400" />
                  PREVIEW ALL CONFIGURATIONS
                </button>
                <button
                  type="button"
                  onClick={handleValidateAll}
                  className="px-3 py-2 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/35 text-sky-200 text-xs font-bold cursor-pointer"
                >
                  VALIDATE ALL CONFIGURATIONS
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApplyApproved}
                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  APPLY APPROVED CONFIGURATIONS
                </button>
                <button
                  type="button"
                  disabled={runningAll}
                  onClick={handleRunAllTests}
                  className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {runningAll ? 'Running Tests...' : 'RUN SYSTEM TESTS'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCompleteSetup(!report.readinessChecks.canCompleteInitialSetup)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  COMPLETE INITIAL SETUP
                </button>
              </div>

              {diffPreview && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-700 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      Configuration Preview (Base v{diffPreview.baseVersion} · {diffPreview.totalChanges} field diff(s))
                    </span>
                    <button
                      type="button"
                      onClick={() => setDiffPreview(null)}
                      className="text-slate-400 hover:text-white text-[11px] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {diffPreview.totalChanges === 0 ? (
                    <div className="text-emerald-300 text-[11px]">No unpublished draft differences — live config matches draft.</div>
                  ) : (
                    <div className="space-y-1 max-h-60 overflow-y-auto">
                      {diffPreview.diffs.map((d, i) => (
                        <div key={i} className="p-2 rounded bg-slate-900 border border-slate-800 font-mono text-[10px] space-y-0.5">
                          <div className="text-amber-300 font-bold">{d.path} ({d.changeType})</div>
                          <div className="text-rose-300">- {d.currentValue}</div>
                          <div className="text-emerald-300">+ {d.proposedValue}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {currentStage.checks.map(renderCheckCard)}
            </div>
          )}

          {/* Stage Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              disabled={activeStage <= 1}
              onClick={() => setActiveStage((n) => Math.max(1, n - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous Stage
            </button>
            <div className="flex items-center gap-2">
              {activeStage < 14 && (
                <button
                  type="button"
                  onClick={() => handleMarkReviewed(activeStage)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  Mark Stage Reviewed
                </button>
              )}
              <button
                type="button"
                disabled={activeStage >= 14}
                onClick={() => setActiveStage((n) => Math.min(14, n + 1))}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Next Stage <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

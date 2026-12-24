import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Play,
  RefreshCw,
  Save,
} from 'lucide-react';
import { KnowledgeIntelligenceClient } from '../../../services/knowledgeIntelligenceClient';
import type {
  AiBudgetConfig,
  AiUsageTracker,
} from '../../../types/researchIntelligence';

interface AiBudgetGovernancePanelProps {
  onNotify?: (msg: string) => void;
}

export const AiBudgetGovernancePanel: React.FC<AiBudgetGovernancePanelProps> = ({
  onNotify,
}) => {
  const [budget, setBudget] = useState<AiBudgetConfig | null>(null);
  const [usage, setUsage] = useState<AiUsageTracker | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBudget = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await KnowledgeIntelligenceClient.getBudget();
      setBudget(res.budgetConfig);
      setUsage(res.usageTracker);
      setGeminiConfigured(res.geminiConfigured);
    } catch (err: any) {
      setError(err?.message || 'Failed to load AI budget configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBudget();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budget) return;
    setSaving(true);
    setError(null);
    try {
      const res = await KnowledgeIntelligenceClient.updateBudget(budget);
      setBudget(res.budgetConfig);
      setUsage(res.usageTracker);
      onNotify?.('AI token caps and cost governance limits saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save budget settings');
    } finally {
      setSaving(false);
    }
  };

  const handleResumePipeline = async () => {
    setError(null);
    try {
      const updated = await KnowledgeIntelligenceClient.resetBudgetPause();
      setUsage(updated);
      onNotify?.('AI pipeline budget pause cleared.');
    } catch (err: any) {
      setError(err?.message || 'Failed to clear budget pause');
    }
  };

  if (loading || !budget || !usage) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
        Loading AI model cost tracking and budget caps...
      </div>
    );
  }

  const dailyPct = budget.dailyUsdBudget > 0 ? Math.min(100, Math.round((usage.dailyEstimatedCostUsd / budget.dailyUsdBudget) * 100)) : 0;
  const monthlyPct = budget.monthlyUsdBudget > 0 ? Math.min(100, Math.round((usage.monthlyEstimatedCostUsd / budget.monthlyUsdBudget) * 100)) : 0;

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {/* Honest Server Key & Circuit Breaker Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          {geminiConfigured ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          )}
          <span className="text-slate-700">
            Active Server Models: <strong className="font-mono">gemini-4-hydrogen</strong> (reasoning) &{' '}
            <strong className="font-mono">gemini-3.1-flash-lite</strong> (classification) ·{' '}
            <span>{geminiConfigured ? 'GEMINI_API_KEY detected in server environment.' : 'GEMINI_API_KEY missing in server environment.'}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {usage.budgetPaused && (
            <button
              type="button"
              onClick={handleResumePipeline}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>Resume AI Pipeline</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadBudget}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Usage Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Daily Spend ({usage.dateKey})
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            ${usage.dailyEstimatedCostUsd.toFixed(4)}{' '}
            <span className="text-xs font-normal text-slate-500">/ ${budget.dailyUsdBudget.toFixed(2)}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full ${dailyPct >= 90 ? 'bg-rose-600' : 'bg-emerald-600'}`}
              style={{ width: `${dailyPct}%` }}
            />
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500">
            {usage.dailyInputTokens.toLocaleString()} in · {usage.dailyOutputTokens.toLocaleString()} out tokens
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Monthly Spend ({usage.monthKey})
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            ${usage.monthlyEstimatedCostUsd.toFixed(4)}{' '}
            <span className="text-xs font-normal text-slate-500">/ ${budget.monthlyUsdBudget.toFixed(2)}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full ${monthlyPct >= 90 ? 'bg-rose-600' : 'bg-indigo-600'}`}
              style={{ width: `${monthlyPct}%` }}
            />
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500">
            {usage.monthlyRequests} calls · {usage.monthlyInputTokens.toLocaleString()} in · {usage.monthlyOutputTokens.toLocaleString()} out
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Reliability & Throttle Telemetry
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {usage.dailySummariesGenerated}{' '}
            <span className="text-xs font-normal text-slate-500">/ {budget.maxAiSummariesPerDay} AI summaries today</span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-600 space-y-0.5">
            <div>Papers indexed today: {usage.dailyPapersIndexed} / {budget.maxPapersPerDay}</div>
            <div>Failures: {usage.failedCalls} · Retries: {usage.retriedCalls} · 429 Limits: {usage.rateLimitHits}</div>
          </div>
        </div>
      </div>

      {/* Editable Governance Caps */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-emerald-600" />
          Cost Limits & Concurrency Controls
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Daily USD Budget</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={budget.dailyUsdBudget}
              onChange={(e) => setBudget({ ...budget, dailyUsdBudget: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Monthly USD Budget</label>
            <input
              type="number"
              step="1"
              min="1"
              value={budget.monthlyUsdBudget}
              onChange={(e) => setBudget({ ...budget, monthlyUsdBudget: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Max Papers / Day</label>
            <input
              type="number"
              min="1"
              value={budget.maxPapersPerDay}
              onChange={(e) => setBudget({ ...budget, maxPapersPerDay: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Max AI Summaries / Day</label>
            <input
              type="number"
              min="1"
              value={budget.maxAiSummariesPerDay}
              onChange={(e) => setBudget({ ...budget, maxAiSummariesPerDay: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Max Weekly Expansions</label>
            <input
              type="number"
              min="1"
              value={budget.maxTopicExpansionsPerWeek}
              onChange={(e) => setBudget({ ...budget, maxTopicExpansionsPerWeek: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Discovery Batch Size</label>
            <input
              type="number"
              min="1"
              max="25"
              value={budget.maxBatchSize}
              onChange={(e) => setBudget({ ...budget, maxBatchSize: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Max Concurrency</label>
            <input
              type="number"
              min="1"
              max="5"
              value={budget.maxConcurrency}
              onChange={(e) => setBudget({ ...budget, maxConcurrency: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>
          <label className="flex items-center gap-2 pt-5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={budget.autoPauseOnBudgetExhausted}
              onChange={(e) => setBudget({ ...budget, autoPauseOnBudgetExhausted: e.target.checked })}
              className="w-4 h-4 text-emerald-600 rounded border-slate-300"
            />
            <span className="font-semibold text-slate-700">Auto-pause on cap exhaustion</span>
          </label>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Budget & Throttle Caps'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

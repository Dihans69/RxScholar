import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  DollarSign,
  ShieldAlert,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { aiPhase3Client } from '../../../services/aiPhase3Client';
import type { AIConfigurationDoc, AIUsageSummaryMetrics } from '../../../types/firebasePhase1';

interface UsageAndCostManagerProps {
  onStatusMessage?: (msg: string) => void;
}

export const UsageAndCostManager: React.FC<UsageAndCostManagerProps> = ({ onStatusMessage }) => {
  const [summary, setSummary] = useState<AIUsageSummaryMetrics | null>(null);
  const [quotas, setQuotas] = useState<AIConfigurationDoc['quotas'] | null>(null);
  const [config, setConfig] = useState<AIConfigurationDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usageRes, cfg] = await Promise.all([
        aiPhase3Client.getUsageSummary(150),
        aiPhase3Client.getConfiguration(),
      ]);
      setSummary(usageRes.summary);
      setQuotas(usageRes.quotas);
      setConfig(cfg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI usage & cost data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveQuotas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotas || !config) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await aiPhase3Client.updateConfiguration({
        quotas,
        models: config.models,
      });
      setConfig(updated);
      setQuotas(updated.quotas);
      const msg = 'AI usage quotas and token pricing rates updated.';
      setBanner(msg);
      onStatusMessage?.(msg);
      setTimeout(() => setBanner(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quota configuration.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !summary || !quotas || !config) {
    return (
      <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 text-sm flex items-center gap-3">
        <RefreshCw className="w-4 h-4 animate-spin text-teal-400" />
        <span>Loading AI usage telemetry and budget controls...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">AI Usage, Quotas & Cost Analytics</h2>
          <p className="text-xs text-slate-400">
            Track real backend token consumption, model fallback frequency, estimated spend, and hard daily/monthly quota caps.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {banner && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/70 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-700/70 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-teal-400" />
            <span>Requests (Today / Total)</span>
          </div>
          <div className="text-xl font-bold font-mono text-white">
            {summary.dailyRequests} / {summary.totalRequests}
          </div>
          <div className="text-[11px] text-slate-400">
            {summary.successfulRequests} OK · {summary.failedRequests} failed · {summary.fallbackRequests} fallback
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400">Daily Tokens Used</div>
          <div className="text-xl font-bold font-mono text-white">
            {summary.dailyTokens.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400">
            Budget: {quotas.dailyTokenBudget.toLocaleString()} tokens
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-amber-400" />
            <span>Estimated Spend</span>
          </div>
          <div className="text-xl font-bold font-mono text-white">
            ${summary.totalEstimatedCostUsd.toFixed(4)}
          </div>
          <div className="text-[11px] text-slate-400">
            Total tokens: {summary.totalTokens.toLocaleString()}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400">Average Latency</div>
          <div className="text-xl font-bold font-mono text-white">
            {summary.avgLatencyMs.toLocaleString()} ms
          </div>
          <div className="text-[11px] text-slate-400">
            Monthly requests: {summary.monthlyRequests.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Quota Controls & Per-Model Token Rates */}
      <form onSubmit={handleSaveQuotas} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Hard Usage Quotas & Token Budget Enforcement</span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Quotas & Rates</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Daily Requests</span>
            <input
              type="number"
              min="1"
              value={quotas.dailyRequestLimit}
              onChange={(e) => setQuotas({ ...quotas, dailyRequestLimit: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Monthly Requests</span>
            <input
              type="number"
              min="1"
              value={quotas.monthlyRequestLimit}
              onChange={(e) => setQuotas({ ...quotas, monthlyRequestLimit: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Daily Token Cap</span>
            <input
              type="number"
              min="1000"
              step="10000"
              value={quotas.dailyTokenBudget}
              onChange={(e) => setQuotas({ ...quotas, dailyTokenBudget: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Monthly Token Cap</span>
            <input
              type="number"
              min="10000"
              step="100000"
              value={quotas.monthlyTokenBudget}
              onChange={(e) => setQuotas({ ...quotas, monthlyTokenBudget: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Per-User Daily Cap</span>
            <input
              type="number"
              min="1"
              value={quotas.perUserDailyLimit}
              onChange={(e) => setQuotas({ ...quotas, perUserDailyLimit: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={quotas.blockOnBudgetExceeded}
            onChange={(e) => setQuotas({ ...quotas, blockOnBudgetExceeded: e.target.checked })}
          />
          <span>Enforce hard block when any daily, monthly, or per-user limit is exceeded</span>
        </label>

        {/* Editable Per-Model Pricing */}
        <div className="border-t border-slate-800 pt-4 space-y-2">
          <div className="text-xs font-semibold text-slate-300">Configured Cost Rates ($ USD per 1M Tokens)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Model</th>
                  <th className="py-2 px-3 font-medium">Input $/1M</th>
                  <th className="py-2 pl-3 font-medium">Output $/1M</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {config.models.map((m, idx) => (
                  <tr key={m.modelId}>
                    <td className="py-2 pr-3 font-mono text-slate-200">{m.modelId}</td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.005"
                        min="0"
                        value={m.inputCostPerMillionUsd}
                        onChange={(e) => {
                          const next = config.models.slice();
                          next[idx] = { ...m, inputCostPerMillionUsd: Number(e.target.value) };
                          setConfig({ ...config, models: next });
                        }}
                        className="w-28 px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-white"
                      />
                    </td>
                    <td className="py-2 pl-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={m.outputCostPerMillionUsd}
                        onChange={(e) => {
                          const next = config.models.slice();
                          next[idx] = { ...m, outputCostPerMillionUsd: Number(e.target.value) };
                          setConfig({ ...config, models: next });
                        }}
                        className="w-28 px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-white"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </form>

      {/* Breakdown by Model & Feature */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 tabular-nums">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Usage by Model</h3>
          {summary.byModel.length === 0 ? (
            <p className="text-xs text-slate-500">No model executions recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 font-medium">Model</th>
                  <th className="py-2 text-right font-medium">Reqs</th>
                  <th className="py-2 text-right font-medium">Tokens</th>
                  <th className="py-2 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {summary.byModel.map((row) => (
                  <tr key={row.model}>
                    <td className="py-2 font-mono text-slate-200">{row.model}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{row.requests}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{row.tokens.toLocaleString()}</td>
                    <td className="py-2 text-right font-mono text-teal-300">${row.costUsd.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Usage by Feature</h3>
          {summary.byFeature.length === 0 ? (
            <p className="text-xs text-slate-500">No feature telemetry recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 font-medium">Feature</th>
                  <th className="py-2 text-right font-medium">Reqs</th>
                  <th className="py-2 text-right font-medium">Tokens</th>
                  <th className="py-2 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {summary.byFeature.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-2 text-slate-200">{row.feature.replace(/_/g, ' ')}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{row.requests}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{row.tokens.toLocaleString()}</td>
                    <td className="py-2 text-right font-mono text-teal-300">${row.costUsd.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Recent Audit Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 tabular-nums">
        <h3 className="text-sm font-bold text-white">Recent AI Execution Log</h3>
        {summary.recentLogs.length === 0 ? (
          <p className="text-xs text-slate-500">Executions will appear here once AI features run.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Time</th>
                  <th className="py-2 px-3 font-medium">Feature</th>
                  <th className="py-2 px-3 font-medium">Model Executed</th>
                  <th className="py-2 px-3 text-right font-medium">Tokens</th>
                  <th className="py-2 px-3 text-right font-medium">Latency</th>
                  <th className="py-2 pl-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {summary.recentLogs.slice(0, 25).map((log) => (
                  <tr key={log.logId}>
                    <td className="py-2 pr-3 font-mono text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 text-slate-200">{String(log.featureKey).replace(/_/g, ' ')}</td>
                    <td className="py-2 px-3 font-mono text-slate-300">
                      {log.executedModel}
                      {log.fallbackUsed ? ' (fallback)' : ''}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-300">
                      {log.totalTokens.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-400">{log.latencyMs}ms</td>
                    <td className="py-2 pl-3 text-right">
                      <span className={log.success ? 'text-emerald-400' : 'text-rose-400'}>
                        {log.success ? 'Success' : log.errorCode || 'Failed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

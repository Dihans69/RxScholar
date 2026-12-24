import React, { useEffect, useState } from 'react';
import {
  Activity,
  Clock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  Square,
} from 'lucide-react';
import { KnowledgeIntelligenceClient } from '../../../services/knowledgeIntelligenceClient';
import type {
  PipelinePolicyConfig,
  ResearchJobRecord,
  ScheduleTaskConfig,
  SourceRegistryRecord,
} from '../../../types/researchIntelligence';

interface AutomationControlsPanelProps {
  onNotify?: (msg: string) => void;
}

export const AutomationControlsPanel: React.FC<AutomationControlsPanelProps> = ({ onNotify }) => {
  const [jobs, setJobs] = useState<ResearchJobRecord[]>([]);
  const [sources, setSources] = useState<SourceRegistryRecord[]>([]);
  const [schedules, setSchedules] = useState<ScheduleTaskConfig[]>([]);
  const [policies, setPolicies] = useState<PipelinePolicyConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [testingSourceId, setTestingSourceId] = useState<string | null>(null);
  const [runningScheduleId, setRunningScheduleId] = useState<string | null>(null);
  const [controllingJobId, setControllingJobId] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [j, s, sch, pol] = await Promise.all([
        KnowledgeIntelligenceClient.getV2Jobs(),
        KnowledgeIntelligenceClient.getSources(),
        KnowledgeIntelligenceClient.getSchedules(),
        KnowledgeIntelligenceClient.getPolicies(),
      ]);
      setJobs(j);
      setSources(s);
      setSchedules(sch);
      setPolicies(pol);
    } catch (err: any) {
      setError(err?.message || 'Failed to load automation controls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleControlJob = async (jobId: string, action: 'pause' | 'stop' | 'resume' | 'retry') => {
    setControllingJobId(jobId);
    try {
      const updated = await KnowledgeIntelligenceClient.controlJob(jobId, action);
      setJobs((prev) => prev.map((j) => (j.jobId === jobId ? updated : j)));
      onNotify?.(`Job ${jobId} updated (${action} -> ${updated.status}).`);
    } catch (err: any) {
      setError(err?.message || 'Job control failed');
    } finally {
      setControllingJobId(null);
    }
  };

  const handleToggleSource = async (src: SourceRegistryRecord) => {
    try {
      const updated = await KnowledgeIntelligenceClient.updateSource(src.sourceId, {
        enabled: !src.enabled,
      });
      setSources((prev) => prev.map((s) => (s.sourceId === src.sourceId ? updated : s)));
      onNotify?.(`${src.sourceName} ${updated.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setError(err?.message || 'Source update failed');
    }
  };

  const handleTestSource = async (sourceId: string) => {
    setTestingSourceId(sourceId);
    try {
      const res = await KnowledgeIntelligenceClient.testSource(sourceId);
      onNotify?.(
        res.ok
          ? `Source ${sourceId} responded HTTP ${res.status} in ${res.latencyMs}ms.`
          : `Source ${sourceId} failed (${res.error || res.status}).`
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Source health test failed');
    } finally {
      setTestingSourceId(null);
    }
  };

  const handleToggleSchedule = async (sch: ScheduleTaskConfig) => {
    try {
      const updated = await KnowledgeIntelligenceClient.updateSchedule(sch.scheduleId, {
        enabled: !sch.enabled,
      });
      setSchedules((prev) => prev.map((item) => (item.scheduleId === sch.scheduleId ? updated : item)));
      onNotify?.(`Schedule "${sch.name}" ${updated.enabled ? 'enabled' : 'paused'}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update schedule');
    }
  };

  const handleRunScheduleNow = async (scheduleId: string) => {
    setRunningScheduleId(scheduleId);
    try {
      await KnowledgeIntelligenceClient.runScheduleNow(scheduleId);
      await loadAll();
      onNotify?.(`Scheduled workflow "${scheduleId}" executed.`);
    } catch (err: any) {
      setError(err?.message || 'Schedule execution failed');
    } finally {
      setRunningScheduleId(null);
    }
  };

  const handlePolicyToggle = async (key: keyof PipelinePolicyConfig, value: any) => {
    if (!policies) return;
    try {
      const updated = await KnowledgeIntelligenceClient.updatePolicies({ [key]: value });
      setPolicies(updated);
      onNotify?.('Pipeline automation policy saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save policy');
    }
  };

  if (loading && jobs.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
        Loading automation jobs, scheduler, and source registry...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {/* Automation Policies (A / B / C) */}
      {policies && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-600" />
                Publishing Policies & Safety Gates (Policy A / B / C)
              </h3>
              <p className="text-xs text-slate-500">
                Clinical pharmacology, dosage, interaction, and safety records always enforce human review (Policy C).
              </p>
            </div>
            <select
              value={policies.defaultDepth}
              onChange={(e) => handlePolicyToggle('defaultDepth', e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium"
            >
              <option value="basic">Default Depth: Basic</option>
              <option value="detailed">Default Depth: Detailed</option>
              <option value="advanced">Default Depth: Advanced</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              {
                key: 'autoDiscoveryEnabled' as const,
                title: 'Auto-Discovery Queries',
                desc: 'Allow scheduler to run enabled PubMed discovery queries automatically.',
              },
              {
                key: 'autoValidationEnabled' as const,
                title: 'Automatic Citation Cross-Check',
                desc: 'Validate DOIs & PMIDs via Crossref REST + OpenAlex during ingestion.',
              },
              {
                key: 'autoPublishPolicyA' as const,
                title: 'Policy A: Auto-Apply Low-Risk Metadata',
                desc: 'Automatically apply non-clinical keyword and citation count enrichments.',
              },
              {
                key: 'autoPublishPolicyB' as const,
                title: 'Policy B: Auto-Publish Non-Clinical Drafts',
                desc: 'Bypass draft hold for verified non-clinical topics (keep OFF for strict editorial QA).',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-slate-900">{item.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(policies[item.key])}
                  onChange={(e) => handlePolicyToggle(item.key, e.target.checked)}
                  className="mt-1 w-4 h-4 text-emerald-600 rounded border-slate-300"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* UTC Research Scheduler */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              Automated Research Scheduler (UTC)
            </h4>
            <p className="text-xs text-slate-500">
              Executes daily discovery, weekly topic completeness expansion, and monthly intelligence freshness scans.
            </p>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {schedules.map((sch) => (
            <div key={sch.scheduleId} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-900">{sch.name}</div>
                <div className="text-slate-500">{sch.description}</div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                  Cadence: {sch.cadence} ({String(sch.utcHour).padStart(2, '0')}:{String(sch.utcMinute).padStart(2, '0')} UTC) · Next:{' '}
                  {new Date(sch.nextRunAt).toLocaleString()}
                  {sch.lastStatus ? ` · Last: ${sch.lastStatus}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleSchedule(sch)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    sch.enabled
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  {sch.enabled ? 'Enabled' : 'Paused'}
                </button>
                <button
                  type="button"
                  disabled={runningScheduleId === sch.scheduleId}
                  onClick={() => handleRunScheduleNow(sch.scheduleId)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Play className={`w-3 h-3 ${runningScheduleId === sch.scheduleId ? 'animate-spin' : ''}`} />
                  <span>{runningScheduleId === sch.scheduleId ? 'Running...' : 'Run Now'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Jobs History & Checkpointed Controls */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" />
            Checkpointed Ingestion & Expansion Jobs
          </h4>
        </div>

        {jobs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No pipeline jobs recorded yet. Run a PubMed query to trigger your first checkpointed job.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="p-3">Job & Query</th>
                  <th className="p-3">Stage / Status</th>
                  <th className="p-3 text-center">Found / Indexed / Dup</th>
                  <th className="p-3 text-center">Progress</th>
                  <th className="p-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.jobId} className="hover:bg-slate-50/70">
                    <td className="p-3 max-w-xs">
                      <div className="font-mono text-[11px] font-semibold text-slate-900">{job.jobId}</div>
                      <div className="text-[11px] text-slate-500 truncate">{job.query || job.jobType}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{job.status}</div>
                      <div className="text-[11px] text-slate-500">{job.currentStage}</div>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-slate-700">
                      {job.recordsFound} / {job.recordsProcessed} / {job.duplicatesDetected}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-semibold text-slate-800">
                      {job.progress}%
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        disabled={controllingJobId === job.jobId}
                        onClick={() => handleControlJob(job.jobId, 'pause')}
                        title="Pause job"
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Pause className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={controllingJobId === job.jobId}
                        onClick={() => handleControlJob(job.jobId, 'resume')}
                        title="Resume checkpoint"
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-emerald-700 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={controllingJobId === job.jobId}
                        onClick={() => handleControlJob(job.jobId, 'stop')}
                        title="Stop job"
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-rose-700 cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={controllingJobId === job.jobId}
                        onClick={() => handleControlJob(job.jobId, 'retry')}
                        title="Retry job"
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-indigo-700 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Authoritative Source Registry */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Server className="w-4 h-4 text-slate-600" />
            Authoritative Scientific Source Registry
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="p-3">Source</th>
                <th className="p-3">Category & Policy</th>
                <th className="p-3 text-center">Rate Limit</th>
                <th className="p-3">Last Health Check</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sources.map((src) => (
                <tr key={src.sourceId} className="hover:bg-slate-50/70">
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{src.sourceName}</div>
                    <div className="font-mono text-[11px] text-slate-500">{src.apiEndpoint}</div>
                  </td>
                  <td className="p-3 text-slate-600">
                    <div>{src.reliabilityCategory}</div>
                    <div className="text-[11px] text-slate-400">{src.accessPolicy}</div>
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums text-slate-700">
                    {src.rateLimit.requestsPerSecond} req/s
                  </td>
                  <td className="p-3 text-[11px]">
                    {src.lastFailure ? (
                      <span className="text-rose-700">{src.lastFailure.message}</span>
                    ) : src.lastSuccessfulFetch ? (
                      <span className="text-emerald-700 font-mono tabular-nums">
                        OK · {new Date(src.lastSuccessfulFetch).toLocaleTimeString()}
                      </span>
                    ) : (
                      <span className="text-slate-400">Not tested yet</span>
                    )}
                  </td>
                  <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleSource(src)}
                      className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                        src.enabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {src.enabled ? 'Active' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      disabled={testingSourceId === src.sourceId}
                      onClick={() => handleTestSource(src.sourceId)}
                      className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {testingSourceId === src.sourceId ? 'Pinging...' : 'Test Ping'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

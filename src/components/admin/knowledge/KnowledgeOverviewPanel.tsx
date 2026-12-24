import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCheck2,
  FolderGit2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  KnowledgeIntelligenceClient,
  KnowledgeOverviewPayload,
} from '../../../services/knowledgeIntelligenceClient';
import type { AdminAuditLogRecord } from '../../../types/researchIntelligence';

interface KnowledgeOverviewPanelProps {
  onNavigateTab?: (tab: string) => void;
  onNotify?: (msg: string) => void;
}

const VERIFICATION_COLORS: Record<string, string> = {
  Verified: '#059669',
  'Partially Verified': '#d97706',
  Unverified: '#64748b',
  Invalid: '#dc2626',
  'Source Unavailable': '#475569',
};

export const KnowledgeOverviewPanel: React.FC<KnowledgeOverviewPanelProps> = ({
  onNavigateTab,
  onNotify,
}) => {
  const [overview, setOverview] = useState<KnowledgeOverviewPayload | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, logs] = await Promise.all([
        KnowledgeIntelligenceClient.getOverview(),
        KnowledgeIntelligenceClient.getAuditLogs(25),
      ]);
      setOverview(ov);
      setAuditLogs(logs);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Knowledge Intelligence Overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <RefreshCw className="w-5 h-5 text-slate-500 animate-spin mx-auto" />
        <p className="text-xs font-medium text-slate-600">Loading Research Intelligence Telemetry...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-rose-700 text-sm font-bold">
          <AlertTriangle className="w-4 h-4" />
          <span>Overview Unavailable</span>
        </div>
        <p className="text-xs text-slate-600">{error || 'No overview data returned from server.'}</p>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
        >
          Retry Fetch
        </button>
      </div>
    );
  }

  const m = overview.metrics;
  const usage = overview.usageTracker;
  const budget = overview.budgetConfig;

  return (
    <div className="space-y-5">
      {/* System Readiness Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900">Backend Intelligence Infrastructure Status</h3>
          <p className="text-xs text-slate-500">
            Live verification of server-side integrations, rate-limited API keys, and Firebase mirror state.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            {m.geminiConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-600" />
            )}
            <span>
              Gemini AI Engine:{' '}
              <strong className={m.geminiConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                {m.geminiConfigured ? 'Configured (Server Env)' : 'GEMINI_API_KEY Missing'}
              </strong>
            </span>
          </div>
          <span className="text-slate-300">/</span>
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <CheckCircle2 className={`w-4 h-4 ${m.ncbiKeyConfigured ? 'text-emerald-600' : 'text-slate-500'}`} />
            <span>
              PubMed E-utilities:{' '}
              <strong>{m.ncbiKeyConfigured ? 'API Key (10 req/s)' : 'Public Tier (3 req/s)'}</strong>
            </span>
          </div>
          <span className="text-slate-300">/</span>
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <Database className={`w-4 h-4 ${m.firestoreAdminConnected ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span>
              Storage:{' '}
              <strong>
                {m.firestoreAdminConnected ? 'Disk + Firestore Sync' : 'Local Persistent DB'}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              loadOverview();
              onNotify?.('Knowledge overview refreshed.');
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          {
            label: 'Indexed Papers',
            val: m.totalPapers,
            detail: `${m.publishedPapers} published · ${m.pendingReviewPapers} pending`,
            tone: 'text-slate-900',
          },
          {
            label: 'Verified Citations',
            val: m.verifiedPapers,
            detail: 'Crossref + OpenAlex checked',
            tone: 'text-emerald-700',
          },
          {
            label: 'Research Topics',
            val: m.totalTopics,
            detail: `${m.averageCompleteness}% avg completeness`,
            tone: 'text-indigo-700',
          },
          {
            label: 'Educational Modules',
            val: m.totalEducationalModules,
            detail: `${m.totalVersions} version snapshots`,
            tone: 'text-slate-900',
          },
          {
            label: 'Ingestion Jobs',
            val: m.totalJobs,
            detail: `${m.runningJobs} active · ${m.failedJobs} failed`,
            tone: m.failedJobs > 0 ? 'text-rose-700' : 'text-slate-900',
          },
          {
            label: 'Freshness & Spend',
            val: `$${usage.dailyEstimatedCostUsd.toFixed(3)}`,
            detail: `${m.openFreshnessAlerts} stale alerts · cap $${budget.dailyUsdBudget}/d`,
            tone: usage.budgetPaused ? 'text-rose-700' : 'text-emerald-700',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {kpi.label}
            </div>
            <div className={`text-2xl font-bold font-mono tabular-nums ${kpi.tone}`}>{kpi.val}</div>
            <div className="text-[11px] text-slate-500 truncate">{kpi.detail}</div>
          </div>
        ))}
      </div>

      {/* Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Topic Completeness BarChart */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Topic Completeness & Linked Paper Coverage</h4>
              <p className="text-xs text-slate-500">
                Mathematical score (sections, verified references, evidence diversity, depth, freshness).
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('v2-versioning')}
                className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
              >
                Manage Topics
              </button>
            )}
          </div>

          {m.topicCompletenessChart.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No topic completeness data yet. Run PubMed discovery or expand a topic.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={m.topicCompletenessChart.slice(0, 10)} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#475569' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                    }}
                  />
                  <Bar dataKey="completeness" name="Completeness %" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Verification Status Breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Citation Verification Breakdown</h4>
            <p className="text-xs text-slate-500">Live PubMed, Crossref DOI, and OpenAlex verification.</p>
          </div>

          {m.verificationBreakdown.length === 0 || m.totalPapers === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg p-4 space-y-2">
              <FileCheck2 className="w-6 h-6 text-slate-400" />
              <span>No indexed research papers yet.</span>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('v2-queries')}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Run PubMed Query
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={m.verificationBreakdown}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={40}
                      outerRadius={68}
                      paddingAngle={2}
                    >
                      {m.verificationBreakdown.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={VERIFICATION_COLORS[entry.status] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 text-xs">
                {m.verificationBreakdown.map((entry) => (
                  <div key={entry.status} className="flex items-center justify-between text-slate-700">
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs inline-block"
                        style={{ backgroundColor: VERIFICATION_COLORS[entry.status] || '#64748b' }}
                      />
                      <span>{entry.status}</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold">{entry.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Discipline Coverage & Recent Admin Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-slate-600" />
              Indexed Literature by Discipline
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {m.duplicatesDetectedTotal} duplicates merged
            </span>
          </div>
          {m.papersByDiscipline.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No discipline counts recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {m.papersByDiscipline.map((row) => (
                <div key={row.discipline} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{row.discipline}</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">{row.count} papers</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Immutable Admin Audit Log (Recent)
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-500">{auditLogs.length} entries</span>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No administrative audit actions logged yet.</p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 pr-1">
              {auditLogs.map((log) => (
                <div key={log.logId} className="py-2 space-y-0.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>Actor: {log.adminId}</span>
                    <span>·</span>
                    <span>
                      {log.targetCollection}/{log.targetId}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-600" />
          <span>
            Pending human review: <strong className="font-mono tabular-nums">{m.pendingReviewPapers}</strong> papers ·{' '}
            <strong className="font-mono tabular-nums">{m.pendingUpdates}</strong> proposed updates
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateTab && (
            <>
              <button
                type="button"
                onClick={() => onNavigateTab('v2-queries')}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                PubMed Query Builder
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('v2-review')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Open Review Queue
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('v2-versioning')}
                className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Action Lab & Topics</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

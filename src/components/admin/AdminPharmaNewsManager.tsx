import React, { useCallback, useEffect, useState } from 'react';
import {
  Newspaper,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Archive,
  Trash2,
  Plus,
  Settings,
  Database,
  AlertTriangle,
  Copy,
  FileText,
  History,
  Loader2,
} from 'lucide-react';
import type {
  PharmaNewsCategory,
  PharmaNewsRegion,
  PublicationStatus,
  SourceClassification,
  VerificationStatus,
} from '../../types/pharmaNews';
import { PHARMA_NEWS_CATEGORIES } from '../../data/pharmaNewsSourcesData';
import {
  PharmaNewsAdminOverviewResponse,
  PharmaNewsService,
} from '../../services/pharmaNewsService';

type AdminNewsTab =
  | 'queue'
  | 'sources'
  | 'jobs'
  | 'duplicates'
  | 'corrections'
  | 'digests'
  | 'settings'
  | 'audit';

export const AdminPharmaNewsManager: React.FC = () => {
  const [data, setData] = useState<PharmaNewsAdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminNewsTab>('queue');
  const [runningSync, setRunningSync] = useState(false);

  // Manual Article Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [category, setCategory] = useState<PharmaNewsCategory>('Regulatory Affairs');
  const [region, setRegion] = useState<PharmaNewsRegion>('India');
  const [sourceClass, setSourceClass] = useState<SourceClassification>('Official Regulatory Source');
  const [publishedAt, setPublishedAt] = useState('');

  // Correction Form
  const [corrArticleId, setCorrArticleId] = useState('');
  const [corrType, setCorrType] = useState<'Correction' | 'Retraction' | 'Source Flag'>('Correction');
  const [corrDesc, setCorrDesc] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await PharmaNewsService.getAdminOverview();
      setData(res);
    } catch (e: any) {
      setError(e?.message || 'Failed to load news admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRunSync = async (sourceIds?: string[]) => {
    setRunningSync(true);
    setMessage(null);
    try {
      const { job } = await PharmaNewsService.sync(sourceIds);
      setMessage(
        `Ingestion ${job.status}: fetched ${job.fetchedCount}, created ${job.createdCount}, duplicates ${job.duplicateCount}, errors ${job.errorCount}.`
      );
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Sync failed.');
    } finally {
      setRunningSync(false);
    }
  };

  const handleStatus = async (
    id: string,
    publicationStatus: PublicationStatus,
    verificationStatus?: VerificationStatus
  ) => {
    try {
      await PharmaNewsService.updateArticleStatus(id, publicationStatus, verificationStatus);
      setMessage(`Article updated to ${publicationStatus}.`);
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Status update failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await PharmaNewsService.deleteArticle(id);
      setMessage('Article deleted.');
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Delete failed.');
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headline.trim() || !summary.trim() || !originalUrl.trim() || !sourceName.trim()) return;
    try {
      await PharmaNewsService.createManualArticle({
        headline: headline.trim(),
        summary: summary.trim(),
        originalUrl: originalUrl.trim(),
        sourceName: sourceName.trim(),
        category,
        region,
        sourceClassification: sourceClass,
        publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null,
      });
      setHeadline('');
      setSummary('');
      setOriginalUrl('');
      setSourceName('');
      setPublishedAt('');
      setShowAddForm(false);
      setMessage('Manual article added to review queue.');
      await load();
    } catch (err: any) {
      setMessage(err?.message || 'Failed to add manual article.');
    }
  };

  const handleCreateCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrArticleId || !corrDesc.trim()) return;
    try {
      await PharmaNewsService.createCorrection({
        articleId: corrArticleId,
        correctionType: corrType,
        description: corrDesc.trim(),
      });
      setCorrDesc('');
      setMessage(`${corrType} logged and applied.`);
      await load();
    } catch (err: any) {
      setMessage(err?.message || 'Could not log correction.');
    }
  };

  const handleToggleSource = async (id: string, enabled: boolean) => {
    try {
      await PharmaNewsService.updateSource(id, { enabled });
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Could not update source.');
    }
  };

  const handleSourcePriority = async (id: string, priority: number) => {
    try {
      await PharmaNewsService.updateSource(id, { priority });
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Could not update priority.');
    }
  };

  const handleUpdateSettings = async (patch: Record<string, any>) => {
    try {
      const res = await PharmaNewsService.updateSettings(patch);
      setData((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      setMessage('Settings saved.');
    } catch (e: any) {
      setMessage(e?.message || 'Could not save settings.');
    }
  };

  const handleDigest = async (kind: 'daily' | 'weekly') => {
    try {
      const res = await PharmaNewsService.generateDigest(kind);
      setMessage(
        `${kind === 'daily' ? 'Daily' : 'Weekly'} digest generated (${res.digest.itemCount} items; in-app ready, email not configured).`
      );
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Digest generation failed.');
    }
  };

  if (loading && !data) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading Pharma News Administration...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-xs text-rose-700">
        {error || 'Unable to load admin data.'}
      </div>
    );
  }

  const tabs: Array<{ id: AdminNewsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'queue', label: `Editorial Queue (${data.articles.length})`, icon: Newspaper },
    { id: 'sources', label: `Sources (${data.sources.length})`, icon: Database },
    { id: 'jobs', label: `Ingestion Jobs (${data.ingestionJobs.length})`, icon: RefreshCw },
    { id: 'duplicates', label: `Duplicates (${data.duplicates.filter((d) => !d.resolved).length})`, icon: Copy },
    { id: 'corrections', label: `Corrections (${data.corrections.length})`, icon: AlertTriangle },
    { id: 'digests', label: `Digests (${data.digestJobs.length})`, icon: FileText },
    { id: 'settings', label: 'AI & Scheduler', icon: Settings },
    { id: 'audit', label: `Audit Logs (${data.auditLogs.length})`, icon: History },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">
            Pharmaceutical News & Alerts Manager
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Editorial approval queue, official source registry, live ingestion runner, duplicate review, AI settings, and audit trail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Official / Manual Item</span>
          </button>
          <button
            onClick={() => handleRunSync()}
            disabled={runningSync}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningSync ? 'animate-spin' : ''}`} />
            <span>{runningSync ? 'Running...' : 'Run Live Ingestion'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="text-xs px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="font-bold text-slate-400">×</button>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateManual}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
        >
          <input
            required
            placeholder="Headline (exact from official source)"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <textarea
            required
            rows={3}
            placeholder="Attributed summary (do not fabricate dates, batches, or outcomes)"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <input
            required
            type="url"
            placeholder="Original source URL (https://...)"
            value={originalUrl}
            onChange={(e) => setOriginalUrl(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <input
            required
            placeholder="Source name (e.g., CDSCO India)"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PharmaNewsCategory)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            {PHARMA_NEWS_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as PharmaNewsRegion)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            {(['India', 'United States', 'Europe', 'United Kingdom', 'Global', 'Canada', 'Asia-Pacific'] as PharmaNewsRegion[]).map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select
            value={sourceClass}
            onChange={(e) => setSourceClass(e.target.value as SourceClassification)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            <option value="Official Regulatory Source">Official Regulatory Source</option>
            <option value="Official Government Source">Official Government Source</option>
            <option value="Peer-Reviewed Research">Peer-Reviewed Research</option>
            <option value="Official Clinical Trial Registry">Official Clinical Trial Registry</option>
            <option value="Established News Organization">Established News Organization</option>
          </select>
          <input
            type="date"
            value={publishedAt}
            onChange={(e) => setPublishedAt(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <div className="md:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-1.5 text-slate-500">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold"
            >
              Save to Review Queue
            </button>
          </div>
        </form>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition ${
                activeTab === t.id
                  ? 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* EDITORIAL QUEUE */}
      {activeTab === 'queue' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2.5 px-4 font-semibold">Headline & Source</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.articles.slice(0, 80).map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="py-3 px-4 space-y-0.5 max-w-md">
                    <p className="font-semibold text-slate-900 dark:text-white leading-snug">{a.headline}</p>
                    <p className="text-[11px] text-slate-500">
                      {a.sourceName} · {a.region} · {a.verificationStatus}
                    </p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">{a.category}</td>
                  <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">{a.publicationStatus}</td>
                  <td className="py-3 px-4 whitespace-nowrap text-right space-x-1.5">
                    {a.publicationStatus !== 'Published' && (
                      <button
                        onClick={() => handleStatus(a.id, 'Published', 'Verified from Official Source')}
                        title="Approve & Publish"
                        className="p-1.5 rounded text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    )}
                    {a.publicationStatus !== 'Rejected' && (
                      <button
                        onClick={() => handleStatus(a.id, 'Rejected')}
                        title="Reject"
                        className="p-1.5 rounded text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleStatus(a.id, 'Archived')}
                      title="Archive"
                      className="p-1.5 rounded text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(a.id)}
                      title="Delete"
                      className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {data.articles.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No articles ingested yet. Run Live Ingestion or add a manual official notice.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* SOURCES */}
      {activeTab === 'sources' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4">Mode</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Enabled</th>
                <th className="py-2.5 px-4">Last Status</th>
                <th className="py-2.5 px-4 text-right">Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.sources.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                    <p className="text-[11px] text-slate-500">{s.region} · {s.statusNote}</p>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">{s.accessMethod}</td>
                  <td className="py-2.5 px-4">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={s.priority}
                      onChange={(e) => handleSourcePriority(s.id, Number(e.target.value))}
                      className="w-14 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-4">
                    <input
                      type="checkbox"
                      checked={s.enabled}
                      disabled={!s.liveSupported}
                      onChange={(e) => handleToggleSource(s.id, e.target.checked)}
                    />
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">
                    {s.lastStatus || 'never'}
                    {s.lastError && <p className="text-rose-600 font-sans max-w-xs">{s.lastError}</p>}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {s.liveSupported && (
                      <button
                        onClick={() => handleRunSync([s.id])}
                        disabled={runningSync}
                        className="text-sky-700 dark:text-sky-400 font-semibold hover:underline"
                      >
                        Run
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* INGESTION JOBS */}
      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                  <th className="py-2.5 px-4">Started</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Counts</th>
                  <th className="py-2.5 px-4">Triggered By</th>
                  <th className="py-2.5 px-4 text-right">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.ingestionJobs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{new Date(j.startedAt).toLocaleString()}</td>
                    <td className="py-2.5 px-4 font-semibold">{j.status}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">
                      fetched {j.fetchedCount} · new {j.createdCount} · dup {j.duplicateCount} · err {j.errorCount}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{j.triggeredBy}</td>
                    <td className="py-2.5 px-4 text-right">
                      {j.errorCount > 0 && (
                        <button
                          onClick={async () => {
                            try {
                              await PharmaNewsService.retryJob(j.id);
                              setMessage('Retry job completed.');
                              await load();
                            } catch (e: any) {
                              setMessage(e?.message || 'Retry failed.');
                            }
                          }}
                          className="text-sky-700 dark:text-sky-400 font-semibold hover:underline"
                        >
                          Retry Failed
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DUPLICATES */}
      {activeTab === 'duplicates' && (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
          {data.duplicates.map((d) => (
            <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-semibold text-slate-900 dark:text-white">{d.candidateTitle}</p>
                <p className="text-[11px] text-slate-500">
                  Matches: {d.existingTitle} · {d.reason} · score {d.similarityScore.toFixed(2)}
                </p>
              </div>
              {!d.resolved && (
                <button
                  onClick={async () => {
                    await PharmaNewsService.resolveDuplicate(d.id);
                    await load();
                  }}
                  className="text-xs font-semibold text-sky-700 dark:text-sky-400"
                >
                  Mark Resolved
                </button>
              )}
            </div>
          ))}
          {data.duplicates.length === 0 && (
            <p className="p-6 text-center text-slate-500">No duplicate candidates logged.</p>
          )}
        </div>
      )}

      {/* CORRECTIONS */}
      {activeTab === 'corrections' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={handleCreateCorrection}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col md:flex-row gap-2"
          >
            <select
              value={corrArticleId}
              onChange={(e) => setCorrArticleId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 md:w-1/3"
            >
              <option value="">Select article...</option>
              {data.articles.slice(0, 60).map((a) => (
                <option key={a.id} value={a.id}>{a.headline.slice(0, 65)}</option>
              ))}
            </select>
            <select
              value={corrType}
              onChange={(e) => setCorrType(e.target.value as any)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="Correction">Correction</option>
              <option value="Retraction">Retraction</option>
              <option value="Source Flag">Source Flag</option>
            </select>
            <input
              placeholder="Correction or retraction notice..."
              value={corrDesc}
              onChange={(e) => setCorrDesc(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={!corrArticleId || !corrDesc.trim()}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold disabled:opacity-50"
            >
              Apply
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {data.corrections.map((c) => (
              <div key={c.id} className="p-4 space-y-1">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {c.correctionType} · {c.articleHeadline}
                </div>
                <p className="text-slate-600 dark:text-slate-300">{c.description}</p>
                <p className="text-[11px] font-mono text-slate-400">
                  {c.status} · {c.reportedBy} · {new Date(c.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DIGESTS */}
      {activeTab === 'digests' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleDigest('daily')}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold"
            >
              Generate Daily Digest
            </button>
            <button
              onClick={() => handleDigest('weekly')}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
            >
              Generate Weekly Digest
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {data.digestJobs.map((d) => (
              <div key={d.id} className="p-4 space-y-1">
                <div className="font-semibold text-slate-900 dark:text-white uppercase">
                  {d.kind} Digest · {d.itemCount} items
                </div>
                <p className="text-slate-600 dark:text-slate-300">{d.headlineSummary}</p>
                <p className="font-mono text-[11px] text-slate-400">
                  {new Date(d.generatedAt).toLocaleString()} · {d.deliveryStatus}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI & SCHEDULER SETTINGS */}
      {activeTab === 'settings' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 text-xs max-w-2xl">
          <label className="flex items-center justify-between">
            <span>Auto-publish official regulatory & government sources</span>
            <input
              type="checkbox"
              checked={data.settings.autoPublishOfficialSources}
              onChange={(e) => handleUpdateSettings({ autoPublishOfficialSources: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Require manual editorial approval for non-official items</span>
            <input
              type="checkbox"
              checked={data.settings.requireManualApproval}
              onChange={(e) => handleUpdateSettings({ requireManualApproval: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Enable in-process server interval scheduler (runs only while server is active)</span>
            <input
              type="checkbox"
              checked={data.settings.schedulerEnabledOnServer}
              onChange={(e) => handleUpdateSettings({ schedulerEnabledOnServer: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Update frequency (minutes)</span>
            <input
              type="number"
              min={15}
              max={1440}
              value={data.settings.updateFrequencyMinutes}
              onChange={(e) => handleUpdateSettings({ updateFrequencyMinutes: Number(e.target.value) })}
              className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Enable AI News Intelligence (Gemini with structured fallback)</span>
            <input
              type="checkbox"
              checked={data.settings.aiEnabled}
              onChange={(e) => handleUpdateSettings({ aiEnabled: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between">
            <span>AI summary max words</span>
            <input
              type="number"
              min={80}
              max={600}
              value={data.settings.aiSummaryMaxWords}
              onChange={(e) => handleUpdateSettings({ aiSummaryMaxWords: Number(e.target.value) })}
              className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
          </label>
          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
            Note: In-process interval scheduling stops when the Node server restarts or scales to zero. Managed Cloud Scheduler is not provisioned in this environment.
          </p>
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
          {data.auditLogs.map((l) => (
            <div key={l.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mr-2">{l.action}</span>
                <span className="text-slate-600 dark:text-slate-300">{l.summary}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {l.actorEmail} · {new Date(l.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

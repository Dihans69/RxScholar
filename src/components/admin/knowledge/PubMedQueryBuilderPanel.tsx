import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { KnowledgeIntelligenceClient } from '../../../services/knowledgeIntelligenceClient';
import type {
  PubMedQueryConfig,
  ResearchDisciplineFilter,
} from '../../../types/researchIntelligence';

interface PubMedQueryBuilderPanelProps {
  onNotify?: (msg: string) => void;
  onJobStarted?: () => void;
}

const DISCIPLINES: ResearchDisciplineFilter[] = [
  'All',
  'Pharmacology',
  'Pharmaceutics',
  'Medicinal Chemistry',
  'Pharmaceutical Chemistry',
  'Pharmacognosy',
  'Pharmaceutical Analysis',
  'Microbiology',
  'Biotechnology',
  'Biochemistry',
  'Clinical Pharmacy',
  'Regulatory Affairs',
  'Drug Safety',
];

export const PubMedQueryBuilderPanel: React.FC<PubMedQueryBuilderPanelProps> = ({
  onNotify,
  onJobStarted,
}) => {
  const [queries, setQueries] = useState<PubMedQueryConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Builder state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('AI Drug Discovery & ADMET Modeling');
  const [queryString, setQueryString] = useState(
    '("drug discovery" OR "drug design") AND ("artificial intelligence" OR "machine learning")'
  );
  const [discipline, setDiscipline] = useState<ResearchDisciplineFilter>('Medicinal Chemistry');
  const [maxResults, setMaxResults] = useState<number>(8);
  const [minYear, setMinYear] = useState<number>(2023);
  const [useAiEnrichment, setUseAiEnrichment] = useState<boolean>(true);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    totalCount: number;
    pmids: string[];
    queryTranslation?: string;
    articles: any[];
  } | null>(null);

  const [runningJob, setRunningJob] = useState(false);
  const [savingQuery, setSavingQuery] = useState(false);

  const loadQueries = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await KnowledgeIntelligenceClient.getPubMedQueries();
      setQueries(list);
    } catch (err: any) {
      setError(err?.message || 'Failed to load PubMed queries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueries();
  }, []);

  const handleTestQuery = async () => {
    if (!queryString.trim()) return;
    setTesting(true);
    setError(null);
    try {
      const res = await KnowledgeIntelligenceClient.testPubMedQuery({
        queryString: queryString.trim(),
        maxResults: Math.min(10, Math.max(1, maxResults)),
        minYear,
      });
      setTestResult(res);
      onNotify?.(`PubMed ESearch found ${res.totalCount.toLocaleString()} matches (previewing ${res.articles.length}).`);
    } catch (err: any) {
      setError(err?.message || 'PubMed E-utilities test query failed');
    } finally {
      setTesting(false);
    }
  };

  const handleSaveQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !queryString.trim()) return;
    setSavingQuery(true);
    setError(null);
    try {
      const saved = await KnowledgeIntelligenceClient.savePubMedQuery({
        queryId: editingId,
        name: name.trim(),
        queryString: queryString.trim(),
        discipline,
        maxResults,
        minYear,
        enabled: true,
      });
      await loadQueries();
      setEditingId(saved.queryId);
      onNotify?.(`Saved PubMed query "${saved.name}".`);
    } catch (err: any) {
      setError(err?.message || 'Failed to save PubMed query');
    } finally {
      setSavingQuery(false);
    }
  };

  const handleDeleteQuery = async (id: string) => {
    const ok = await KnowledgeIntelligenceClient.deletePubMedQuery(id);
    if (ok) {
      setQueries((prev) => prev.filter((q) => q.queryId !== id));
      if (editingId === id) setEditingId(undefined);
      onNotify?.('Query removed from registry.');
    }
  };

  const handleTriggerDiscovery = async (qStr: string, disc: string, limit: number, year?: number) => {
    setRunningJob(true);
    setError(null);
    try {
      const job = await KnowledgeIntelligenceClient.triggerDiscovery({
        query: qStr,
        discipline: disc,
        maxResults: limit,
        minYear: year,
        useAiEnrichment,
      });
      await loadQueries();
      onJobStarted?.();
      onNotify?.(
        `Discovery job ${job.jobId} finished (${job.status}): found ${job.recordsFound}, indexed ${job.recordsProcessed}, duplicates ${job.duplicatesDetected}.`
      );
    } catch (err: any) {
      setError(err?.message || 'Discovery pipeline run failed');
    } finally {
      setRunningJob(false);
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {/* Query Composer */}
      <form
        onSubmit={handleSaveQuery}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-600" />
              Live PubMed E-Utilities Query Builder & Discovery Trigger
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Construct Boolean MeSH/title queries, preview ESearch + EFetch XML records from NCBI, and ingest into the review pipeline.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => setEditingId(undefined)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              + New Query Draft
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Query Title
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Target Discipline
            </label>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as ResearchDisciplineFilter)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Max Results
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={maxResults}
              onChange={(e) => setMaxResults(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Min Pub Year
            </label>
            <input
              type="number"
              min={1990}
              max={2027}
              value={minYear}
              onChange={(e) => setMinYear(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>

          <div className="md:col-span-12">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              PubMed Boolean Query Expression
            </label>
            <textarea
              rows={2}
              required
              value={queryString}
              onChange={(e) => setQueryString(e.target.value)}
              placeholder='("nanoparticles" OR nanomedicine) AND ("drug delivery" OR pharmaceutical)'
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <label className="flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useAiEnrichment}
              onChange={(e) => setUseAiEnrichment(e.target.checked)}
              className="w-4 h-4 text-emerald-600 rounded border-slate-300"
            />
            <span>Run Gemini AI Summarization & Evidence Classification (if GEMINI_API_KEY configured)</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestQuery}
              disabled={testing || runningJob}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <FlaskConical className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? 'Querying NCBI...' : 'Test PubMed Query'}</span>
            </button>

            <button
              type="submit"
              disabled={savingQuery}
              className="px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingId ? 'Update Saved Query' : 'Save Query'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleTriggerDiscovery(queryString, discipline, maxResults, minYear)}
              disabled={runningJob || !queryString.trim()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${runningJob ? 'animate-spin' : ''}`} />
              <span>{runningJob ? 'Running Discovery...' : 'Run Live Discovery'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Live PubMed EFetch Preview */}
      {testResult && (
        <div className="bg-white border border-emerald-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                NCBI E-Utilities Preview ({testResult.totalCount.toLocaleString()} total matches)
              </h4>
              {testResult.queryTranslation && (
                <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate max-w-2xl">
                  Translation: {testResult.queryTranslation}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setTestResult(null)}
              className="text-xs text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
            >
              Dismiss Preview
            </button>
          </div>

          {testResult.articles.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No PubMed records returned for this expression.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {testResult.articles.map((art) => (
                <div key={art.pmid} className="py-3 space-y-1 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-semibold text-slate-900">{art.title}</div>
                    <a
                      href={art.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-700 hover:underline font-mono text-[11px] shrink-0 flex items-center gap-1"
                    >
                      PMID:{art.pmid}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {art.journal} ({art.publicationYear})
                    {art.doi ? ` · DOI: ${art.doi}` : ''}
                    {art.authors?.length ? ` · ${art.authors.slice(0, 3).join(', ')}` : ''}
                  </div>
                  {art.abstract && (
                    <p className="text-[11px] text-slate-600 line-clamp-2">{art.abstract}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Saved Query Presets Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Saved PubMed Discovery Queries</h4>
            <p className="text-xs text-slate-500">Executed automatically by daily UTC scheduler when enabled.</p>
          </div>
          <button
            type="button"
            onClick={loadQueries}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading saved PubMed queries...</div>
        ) : queries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No saved PubMed queries configured.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="p-3">Query Name & Expression</th>
                  <th className="p-3">Discipline</th>
                  <th className="p-3 text-center">Limit</th>
                  <th className="p-3 text-center">Last Hits</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queries.map((q) => (
                  <tr key={q.queryId} className="hover:bg-slate-50/70">
                    <td className="p-3 max-w-md">
                      <div className="font-semibold text-slate-900">{q.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 truncate">{q.queryString}</div>
                    </td>
                    <td className="p-3 text-slate-700 font-medium">{q.discipline}</td>
                    <td className="p-3 text-center font-mono tabular-nums text-slate-700">
                      {q.maxResults} ({q.minYear || 'All'}+)
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-slate-700">
                      {typeof q.lastResultCount === 'number' ? q.lastResultCount : '—'}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(q.queryId);
                          setName(q.name);
                          setQueryString(q.queryString);
                          setDiscipline(q.discipline);
                          setMaxResults(q.maxResults);
                          setMinYear(q.minYear || 2023);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        disabled={runningJob}
                        onClick={() => handleTriggerDiscovery(q.queryString, q.discipline, q.maxResults, q.minYear)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Run
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuery(q.queryId)}
                        className="p-1 text-slate-400 hover:text-rose-600 align-middle cursor-pointer"
                        title="Delete query"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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

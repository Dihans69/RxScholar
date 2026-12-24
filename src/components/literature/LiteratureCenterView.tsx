import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  FileText,
  GitCompare,
  ClipboardList,
  Quote,
  Bell,
  History,
  Bookmark,
  BookmarkCheck,
  LayoutGrid,
  List,
  FolderPlus,
  Trash2,
  Loader2,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  Play,
  Pause,
  Download,
  ChevronLeft,
  ChevronRight,
  Star,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  LiteratureAlert,
  LiteratureBootstrapPayload,
  LiteraturePaperComparisonResult,
  LiteraturePaperRecord,
  LiteratureProviderKey,
  LiteratureSearchFilters,
  LiteratureSearchResponse,
  UserPaperLibraryEntry,
} from '../../types/literatureCenter';
import {
  LiteratureCenterService,
  RiskOfBiasToolSpec,
  paperToWritingReference,
} from '../../services/literatureCenterService';
import { serializeToBibtex, serializeToRis } from '../../utils/citationFormatter';
import { LiteraturePaperDetail } from './LiteraturePaperDetail';
import { LiteraturePdfReader } from './LiteraturePdfReader';
import { LiteratureCitationPanel } from './LiteratureCitationPanel';
import { LiteratureReviewWorkspace } from './LiteratureReviewWorkspace';

type CenterTab =
  | 'search'
  | 'library'
  | 'reader'
  | 'compare'
  | 'reviews'
  | 'citations'
  | 'alerts'
  | 'history';

const SEARCH_PROVIDERS: Array<{ key: LiteratureProviderKey; label: string }> = [
  { key: 'pubmed', label: 'PubMed / NCBI' },
  { key: 'europepmc', label: 'Europe PMC' },
  { key: 'openalex', label: 'OpenAlex' },
  { key: 'crossref', label: 'Crossref' },
  { key: 'semanticscholar', label: 'Semantic Scholar' },
  { key: 'clinicaltrials', label: 'ClinicalTrials.gov' },
];

const SEARCH_MODES: Array<{ value: LiteratureSearchFilters['mode']; label: string }> = [
  { value: 'basic', label: 'Basic' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'boolean', label: 'Boolean (AND/OR/NOT)' },
  { value: 'exact', label: 'Exact Phrase' },
  { value: 'author', label: 'Author' },
  { value: 'identifier', label: 'DOI / PMID / NCT' },
  { value: 'journal', label: 'Journal' },
  { value: 'clinical-trial', label: 'Clinical Trials' },
];

function downloadText(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const LiteratureCenterView: React.FC = () => {
  const { user, firebaseUser } = useAuth();
  const isAuthenticated = Boolean(firebaseUser && !firebaseUser.isAnonymous);

  const [tab, setTab] = useState<CenterTab>('search');
  const [boot, setBoot] = useState<LiteratureBootstrapPayload | null>(null);
  const [robTools, setRobTools] = useState<RiskOfBiasToolSpec[]>([]);
  const [loadingBoot, setLoadingBoot] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active detail view
  const [activePaper, setActivePaper] = useState<LiteraturePaperRecord | null>(null);
  const [readerPaperId, setReaderPaperId] = useState<string>('');

  // Search state
  const [filters, setFilters] = useState<LiteratureSearchFilters>({
    query: '',
    mode: 'basic',
    providers: ['pubmed', 'europepmc', 'openalex', 'crossref'],
    sortBy: 'relevance',
    page: 1,
    pageSize: 15,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResp, setSearchResp] = useState<LiteratureSearchResponse | null>(null);

  // Library UI
  const [libView, setLibView] = useState<'list' | 'grid'>('list');
  const [libFilter, setLibFilter] = useState<'all' | 'unread' | 'important' | 'oa' | 'archived' | 'recent-added' | 'recent-read'>('all');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [newColName, setNewColName] = useState('');
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkTag, setBulkTag] = useState('');
  const [bulkCollectionId, setBulkCollectionId] = useState('');

  // Compare state
  const [comparePapers, setComparePapers] = useState<LiteraturePaperRecord[]>([]);
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<LiteraturePaperComparisonResult | null>(null);

  // Alerts & recommendations
  const [alertName, setAlertName] = useState('');
  const [alertQuery, setAlertQuery] = useState('');
  const [alertFreq, setAlertFreq] = useState<LiteratureAlert['frequency']>('weekly');
  const [alertResults, setAlertResults] = useState<Record<string, LiteraturePaperRecord[]>>({});
  const [recs, setRecs] = useState<{ enabled: boolean; reason: string; query?: string; results: LiteraturePaperRecord[] } | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);

  const loadBootstrap = useCallback(async () => {
    setLoadingBoot(true);
    try {
      const data = await LiteratureCenterService.bootstrap();
      setBoot(data);
      setRobTools(data.riskOfBiasTools || []);
      if (data.library.length > 0 && !readerPaperId) {
        setReaderPaperId(data.library[0].paperId);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load Literature Center.');
    } finally {
      setLoadingBoot(false);
    }
  }, [readerPaperId]);

  useEffect(() => {
    loadBootstrap();
  }, [user?.uid, loadBootstrap]);

  const libraryByPaperId = useMemo(() => {
    const map = new Map<string, UserPaperLibraryEntry>();
    for (const e of boot?.library || []) map.set(e.paperId, e);
    return map;
  }, [boot?.library]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const runSearch = async (overrideFilters?: Partial<LiteratureSearchFilters>) => {
    const next = { ...filters, ...overrideFilters };
    if (!next.query.trim()) {
      setErrorMsg('Enter a search query, topic, author, DOI, PMID, or NCT identifier.');
      return;
    }
    setFilters(next);
    setSearching(true);
    setErrorMsg(null);
    try {
      if (next.mode === 'identifier') {
        const res = await LiteratureCenterService.resolveIdentifier(next.query.trim());
        setSearchResp({
          query: next.query.trim(),
          totalEstimated: 1,
          returnedCount: 1,
          duplicatesMerged: 0,
          page: 1,
          pageSize: 1,
          providerStatus: res.paper.sources.map((p) => ({
            provider: p,
            status: 'ok',
            count: 1,
            durationMs: 0,
          })),
          results: [res.paper],
        });
      } else {
        const res = await LiteratureCenterService.search(next);
        setSearchResp(res);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Literature search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleSavePaper = async (paper: LiteraturePaperRecord, collectionIds: string[] = []) => {
    if (!isAuthenticated) {
      setErrorMsg('Please sign in to save papers to your personal library.');
      return null;
    }
    try {
      const res = await LiteratureCenterService.savePaper(paper, collectionIds);
      setBoot((prev) => {
        if (!prev) return prev;
        const nextLib = [res.entry, ...prev.library.filter((e) => e.paperId !== paper.id)];
        return {
          ...prev,
          library: nextLib,
          stats: {
            ...prev.stats,
            totalSavedPapers: nextLib.filter((x) => !x.archived).length,
            unreadPapers: nextLib.filter((x) => !x.archived && x.readStatus === 'unread').length,
            openAccessPapers: nextLib.filter((x) => !x.archived && x.paper.isOpenAccess).length,
          },
        };
      });
      if (!readerPaperId) setReaderPaperId(paper.id);
      flashStatus('Saved to your personal library.');
      return res.entry;
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save paper.');
      return null;
    }
  };

  const handleRemovePaper = async (paperId: string) => {
    if (!isAuthenticated) return;
    try {
      await LiteratureCenterService.removePaper(paperId);
      setBoot((prev) =>
        prev
          ? {
              ...prev,
              library: prev.library.filter((e) => e.paperId !== paperId),
              stats: { ...prev.stats, totalSavedPapers: Math.max(0, prev.stats.totalSavedPapers - 1) },
            }
          : prev
      );
      if (activePaper?.id === paperId) setActivePaper(null);
      flashStatus('Removed from library.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remove paper.');
    }
  };

  const handleEntryUpdated = (entry: UserPaperLibraryEntry) => {
    setBoot((prev) =>
      prev
        ? {
            ...prev,
            library: prev.library.map((e) => (e.paperId === entry.paperId ? entry : e)),
          }
        : prev
    );
  };

  const handleToggleCompare = (paper: LiteraturePaperRecord) => {
    const maxP = boot?.settings.maxComparisonPapers || 5;
    setComparePapers((prev) => {
      if (prev.some((p) => p.id === paper.id)) return prev.filter((p) => p.id !== paper.id);
      if (prev.length >= maxP) {
        setErrorMsg(`Maximum ${maxP} papers can be compared at once.`);
        return prev;
      }
      return [...prev, paper];
    });
  };

  const handleRunCompare = async () => {
    if (comparePapers.length < 2) {
      setErrorMsg('Select at least 2 papers to compare.');
      return;
    }
    if (!isAuthenticated) {
      setErrorMsg('Sign in to run AI multi-paper comparison.');
      return;
    }
    setComparing(true);
    setErrorMsg(null);
    try {
      const res = await LiteratureCenterService.aiCompare(comparePapers);
      setCompareResult(res.result);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Comparison failed.');
    } finally {
      setComparing(false);
    }
  };

  const handleAddToReview = async (reviewId: string, paper: LiteraturePaperRecord) => {
    if (!isAuthenticated) {
      setErrorMsg('Sign in to manage literature review projects.');
      return;
    }
    try {
      const res = await LiteratureCenterService.addPapersToReview(reviewId, [paper]);
      setBoot((prev) =>
        prev ? { ...prev, reviews: prev.reviews.map((r) => (r.id === reviewId ? res.review : r)) } : prev
      );
      flashStatus(`Added "${paper.title.slice(0, 48)}..." to review project.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add paper to review.');
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim() || !isAuthenticated) return;
    try {
      const res = await LiteratureCenterService.createCollection({ name: newColName.trim() });
      setBoot((prev) => (prev ? { ...prev, collections: [...prev.collections, res.collection] } : prev));
      setNewColName('');
      flashStatus('Collection created.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create collection.');
    }
  };

  const handleDeleteCollection = async (id: string) => {
    if (!isAuthenticated) return;
    try {
      await LiteratureCenterService.deleteCollection(id);
      setBoot((prev) =>
        prev
          ? {
              ...prev,
              collections: prev.collections.filter((c) => c.id !== id),
              library: prev.library.map((e) => ({
                ...e,
                collectionIds: e.collectionIds.filter((cid) => cid !== id),
              })),
            }
          : prev
      );
      if (selectedCollectionId === id) setSelectedCollectionId('all');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete collection.');
    }
  };

  const filteredLibrary = useMemo(() => {
    let items = boot?.library || [];
    if (libFilter === 'archived') items = items.filter((e) => e.archived);
    else items = items.filter((e) => !e.archived);

    if (selectedCollectionId !== 'all') {
      items = items.filter((e) => e.collectionIds.includes(selectedCollectionId));
    }
    if (libFilter === 'unread') items = items.filter((e) => e.readStatus === 'unread');
    if (libFilter === 'important') items = items.filter((e) => e.important);
    if (libFilter === 'oa') items = items.filter((e) => e.paper.isOpenAccess);
    if (libFilter === 'recent-added') {
      items = [...items].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
    }
    if (libFilter === 'recent-read') {
      items = [...items]
        .filter((e) => Boolean(e.lastOpenedAt || boot?.readingProgress[e.paperId]))
        .sort(
          (a, b) =>
            new Date(b.lastOpenedAt || boot?.readingProgress[b.paperId]?.updatedAt || 0).getTime() -
            new Date(a.lastOpenedAt || boot?.readingProgress[a.paperId]?.updatedAt || 0).getTime()
        );
    }
    return items;
  }, [boot?.library, boot?.readingProgress, libFilter, selectedCollectionId]);

  const handleBulkExport = (fmt: 'ris' | 'bib') => {
    const selected = (boot?.library || [])
      .filter((e) => selectedBulkIds.includes(e.paperId))
      .map((e) => paperToWritingReference(e.paper, user?.uid || 'local'));
    if (selected.length === 0) return;
    downloadText(
      fmt === 'ris' ? serializeToRis(selected) : serializeToBibtex(selected),
      `rxscholar-library.${fmt}`
    );
  };

  const handleBulkAssignCollection = async () => {
    if (!bulkCollectionId || selectedBulkIds.length === 0) return;
    for (const pid of selectedBulkIds) {
      const entry = libraryByPaperId.get(pid);
      if (!entry) continue;
      const next = Array.from(new Set([...entry.collectionIds, bulkCollectionId]));
      const res = await LiteratureCenterService.updateLibraryEntry(pid, { collectionIds: next });
      handleEntryUpdated(res.entry);
    }
    flashStatus(`Assigned ${selectedBulkIds.length} paper(s) to collection.`);
  };

  const handleBulkAddTag = async () => {
    const t = bulkTag.trim();
    if (!t || selectedBulkIds.length === 0) return;
    for (const pid of selectedBulkIds) {
      const entry = libraryByPaperId.get(pid);
      if (!entry) continue;
      const next = Array.from(new Set([...entry.tags, t]));
      const res = await LiteratureCenterService.updateLibraryEntry(pid, { tags: next });
      handleEntryUpdated(res.entry);
    }
    setBulkTag('');
    flashStatus(`Tagged ${selectedBulkIds.length} paper(s).`);
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertName.trim() || !alertQuery.trim()) return;
    if (!isAuthenticated) {
      setErrorMsg('Sign in to create literature alerts.');
      return;
    }
    try {
      const res = await LiteratureCenterService.createAlert({
        name: alertName.trim(),
        query: alertQuery.trim(),
        frequency: alertFreq,
      });
      setBoot((prev) => (prev ? { ...prev, alerts: [res.alert, ...prev.alerts] } : prev));
      setAlertName('');
      setAlertQuery('');
      flashStatus('Literature alert created.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create alert.');
    }
  };

  const handleRunAlert = async (id: string) => {
    try {
      const res = await LiteratureCenterService.runAlert(id);
      setAlertResults((prev) => ({ ...prev, [id]: res.results }));
      setBoot((prev) =>
        prev
          ? {
              ...prev,
              alerts: prev.alerts.map((a) =>
                a.id === id ? { ...a, lastRunAt: new Date().toISOString(), lastMatchCount: res.count } : a
              ),
            }
          : prev
      );
      flashStatus(`Alert executed live: ${res.count} matching record(s).`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Alert run failed.');
    }
  };

  const handleLoadRecommendations = async () => {
    setLoadingRecs(true);
    try {
      const res = await LiteratureCenterService.getRecommendations();
      setRecs(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load recommendations.');
    } finally {
      setLoadingRecs(false);
    }
  };

  if (activePaper) {
    return (
      <LiteraturePaperDetail
        paper={activePaper}
        libraryEntry={libraryByPaperId.get(activePaper.id)}
        collections={boot?.collections || []}
        reviews={boot?.reviews || []}
        progress={boot?.readingProgress[activePaper.id]}
        isAuthenticated={isAuthenticated}
        aiEnabled={boot?.settings.aiEnabled ?? true}
        isCompared={comparePapers.some((p) => p.id === activePaper.id)}
        onBack={() => setActivePaper(null)}
        onSavePaper={handleSavePaper}
        onRemovePaper={handleRemovePaper}
        onEntryUpdated={handleEntryUpdated}
        onProgressUpdated={(prog) =>
          setBoot((prev) =>
            prev ? { ...prev, readingProgress: { ...prev.readingProgress, [prog.paperId]: prog } } : prev
          )
        }
        onToggleCompare={handleToggleCompare}
        onCitePaper={(p) => {
          setActivePaper(null);
          setTab('citations');
          if (!libraryByPaperId.has(p.id) && isAuthenticated) {
            handleSavePaper(p).catch(() => {});
          }
        }}
        onAddToReview={handleAddToReview}
      />
    );
  }

  const allLibraryPapers = (boot?.library || []).map((e) => e.paper);
  const readerEntry = libraryByPaperId.get(readerPaperId) || boot?.library[0];
  const stats = boot?.stats;

  return (
    <div className="space-y-6 pb-16 animate-fade-in">
      {/* Clean Header */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Scientific Literature Workspace
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
              Literature &amp; Research Paper Center
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              Live federated search across PubMed, Europe PMC, OpenAlex, Crossref, Semantic Scholar, and ClinicalTrials.gov with private PDF reading, citations, and PRISMA systematic reviews.
            </p>
          </div>
          {!isAuthenticated && (
            <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 rounded-lg">
              Sign in to save libraries, upload private PDFs, run AI analysis, or manage reviews.
            </div>
          )}
        </div>

        {/* Real User Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 border-y border-slate-200 dark:border-slate-800 py-3">
          {[
            ['Saved', stats?.totalSavedPapers ?? 0],
            ['Added (7d)', stats?.recentlyAddedPapers ?? 0],
            ['Unread', stats?.unreadPapers ?? 0],
            ['Open Access', stats?.openAccessPapers ?? 0],
            ['To Screen', stats?.papersAwaitingScreening ?? 0],
            ['Reviews', stats?.activeLiteratureReviews ?? 0],
            ['Collections', stats?.savedCollections ?? 0],
            ['Compare', comparePapers.length],
          ].map(([label, val]) => (
            <div key={label as string} className="space-y-0.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {loadingBoot ? '—' : val}
              </div>
            </div>
          ))}
        </div>

        {/* Main Navigation Tabs */}
        <nav className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'search', label: 'Discover & Search', icon: Search },
              { id: 'library', label: `My Library (${boot?.library.length || 0})`, icon: BookOpen },
              { id: 'reader', label: 'PDF Reader', icon: FileText },
              { id: 'compare', label: `Compare (${comparePapers.length})`, icon: GitCompare },
              { id: 'reviews', label: `Reviews & PRISMA (${boot?.reviews.length || 0})`, icon: ClipboardList },
              { id: 'citations', label: 'Citations', icon: Quote },
              { id: 'alerts', label: 'Alerts & Picks', icon: Bell },
              { id: 'history', label: 'History', icon: History },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      {errorMsg && (
        <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-xs font-bold cursor-pointer">
            Dismiss
          </button>
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* TAB 1: DISCOVER & SEARCH */}
      {tab === 'search' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch({ page: 1 });
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-col md:flex-row gap-2">
              <select
                value={filters.mode}
                onChange={(e) => setFilters({ ...filters, mode: e.target.value as LiteratureSearchFilters['mode'] })}
                className="px-3 py-2.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {SEARCH_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                placeholder={
                  filters.mode === 'identifier'
                    ? 'Enter DOI (e.g. 10.1038/s41586-020-2649-2), PMID, or NCT ID...'
                    : 'Search drugs, formulations, PK/PD, clinical trials, HPLC methods...'
                }
                className="flex-1 px-4 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={searching}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Search
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                {SEARCH_PROVIDERS.map((p) => (
                  <label key={p.key} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={filters.providers.includes(p.key)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...filters.providers, p.key]
                          : filters.providers.filter((k) => k !== p.key);
                        setFilters({ ...filters, providers: next });
                      }}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer"
              >
                {showAdvanced ? 'Hide Filters' : 'More Filters'}
              </button>
            </div>

            {showAdvanced && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <input
                  type="number"
                  placeholder="Year from"
                  value={filters.yearFrom || ''}
                  onChange={(e) => setFilters({ ...filters, yearFrom: e.target.value ? Number(e.target.value) : undefined })}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
                <input
                  type="number"
                  placeholder="Year to"
                  value={filters.yearTo || ''}
                  onChange={(e) => setFilters({ ...filters, yearTo: e.target.value ? Number(e.target.value) : undefined })}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Author filter"
                  value={filters.author || ''}
                  onChange={(e) => setFilters({ ...filters, author: e.target.value || undefined })}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Journal filter"
                  value={filters.journal || ''}
                  onChange={(e) => setFilters({ ...filters, journal: e.target.value || undefined })}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
                <select
                  value={filters.species || ''}
                  onChange={(e) => setFilters({ ...filters, species: e.target.value || undefined })}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                >
                  <option value="">Any species</option>
                  <option value="Human">Human</option>
                  <option value="Animal">Animal</option>
                  <option value="In-vitro / Preclinical">In-vitro / Preclinical</option>
                </select>
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilters({ ...filters, sortBy: e.target.value as LiteratureSearchFilters['sortBy'] })}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                >
                  <option value="relevance">Sort: Relevance</option>
                  <option value="newest">Sort: Newest</option>
                  <option value="oldest">Sort: Oldest</option>
                  <option value="citations">Sort: Citations</option>
                  <option value="title">Sort: Title</option>
                </select>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(filters.openAccessOnly)}
                    onChange={(e) => setFilters({ ...filters, openAccessOnly: e.target.checked })}
                  />
                  Open Access only
                </label>
              </div>
            )}
          </form>

          {/* Live Provider Diagnostics */}
          {searchResp && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <div>
                  <strong className="text-slate-900 dark:text-white font-mono tabular-nums">
                    {searchResp.returnedCount}
                  </strong>{' '}
                  unique record(s) shown ·{' '}
                  <span className="font-mono tabular-nums">{searchResp.duplicatesMerged}</span> duplicate(s) merged · est. total{' '}
                  <span className="font-mono tabular-nums">{searchResp.totalEstimated.toLocaleString()}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px]">
                  {searchResp.providerStatus.map((ps) => (
                    <span
                      key={ps.provider}
                      className={
                        ps.status === 'ok'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ps.status === 'rate-limited'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }
                      title={ps.error || `${ps.durationMs}ms`}
                    >
                      {ps.provider}: {ps.status === 'ok' ? `${ps.count} (${ps.durationMs}ms)` : ps.status}
                    </span>
                  ))}
                </div>
              </div>

              {/* Results List */}
              {searchResp.results.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
                  No records matched your query across the selected databases.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                  {searchResp.results.map((paper) => {
                    const saved = libraryByPaperId.has(paper.id);
                    const compared = comparePapers.some((p) => p.id === paper.id);
                    return (
                      <article key={paper.id} className="p-5 space-y-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-semibold text-indigo-700 dark:text-indigo-400 uppercase">
                              {paper.sources.join(' + ')}
                            </span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">{paper.publicationYear || 'n/a'}</span>
                            {paper.studyDesign && (
                              <>
                                <span>·</span>
                                <span>{paper.studyDesign}</span>
                              </>
                            )}
                            {paper.isOpenAccess && (
                              <>
                                <span>·</span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Open Access</span>
                              </>
                            )}
                            {paper.citationCount !== null && (
                              <>
                                <span>·</span>
                                <span className="font-mono tabular-nums">{paper.citationCount} cit.</span>
                              </>
                            )}
                            {paper.isRetracted && (
                              <>
                                <span>·</span>
                                <span className="text-rose-700 dark:text-rose-400 font-bold">RETRACTED</span>
                              </>
                            )}
                          </div>
                          <div className="font-mono text-[11px]">
                            {paper.pmid ? `PMID:${paper.pmid}` : paper.doi ? `DOI:${paper.doi}` : paper.nctId || ''}
                          </div>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          <button
                            type="button"
                            onClick={() => setActivePaper(paper)}
                            className="text-left hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                          >
                            {paper.title}
                          </button>
                        </h3>

                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {paper.authors.slice(0, 6).join(', ')}
                          {paper.authors.length > 6 ? ' et al.' : ''} — <em>{paper.journal}</em>
                        </p>

                        {paper.abstract && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {paper.abstract}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => setActivePaper(paper)}
                            className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            Open Details &amp; AI Analyzer
                          </button>
                          <button
                            type="button"
                            onClick={() => (saved ? handleRemovePaper(paper.id) : handleSavePaper(paper))}
                            className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
                          >
                            {saved ? <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" /> : <Bookmark className="w-3.5 h-3.5" />}
                            {saved ? 'Saved' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCompare(paper)}
                            className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                              compared ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <GitCompare className="w-3.5 h-3.5" />
                            {compared ? 'Comparing' : 'Compare'}
                          </button>
                          <a
                            href={paper.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                          >
                            Source <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Pagination */}
              {searchResp.totalEstimated > filters.pageSize && (
                <div className="flex items-center justify-between text-xs pt-2">
                  <button
                    type="button"
                    disabled={filters.page <= 1 || searching}
                    onClick={() => runSearch({ page: filters.page - 1 })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Previous
                  </button>
                  <span className="font-mono text-slate-500">Page {filters.page}</span>
                  <button
                    type="button"
                    disabled={searching || searchResp.results.length < filters.pageSize}
                    onClick={() => runSearch({ page: filters.page + 1 })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY LIBRARY & COLLECTIONS */}
      {tab === 'library' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Collections sidebar */}
          <aside className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-2 pb-1">Views</div>
              {(
                [
                  ['all', 'All Active'],
                  ['recent-added', 'Recently Added'],
                  ['recent-read', 'Recently Read'],
                  ['unread', 'Unread'],
                  ['important', 'Important'],
                  ['oa', 'Open Access'],
                  ['archived', 'Archived'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLibFilter(k)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg cursor-pointer ${
                    libFilter === k
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
              <div className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-2">Collections</div>
              <button
                type="button"
                onClick={() => setSelectedCollectionId('all')}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg cursor-pointer ${
                  selectedCollectionId === 'all'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                All Collections
              </button>
              {(boot?.collections || []).map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-1 px-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCollectionId(c.id)}
                    className={`flex-1 text-left px-2 py-1.5 rounded-lg truncate cursor-pointer ${
                      selectedCollectionId === c.id
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {c.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCollection(c.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Delete collection"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {isAuthenticated && (
                <form onSubmit={handleCreateCollection} className="flex gap-1 pt-1">
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="New folder..."
                    className="flex-1 min-w-0 px-2 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-lg bg-indigo-600 text-white cursor-pointer"
                    title="Create collection"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </aside>

          {/* Main library items */}
          <div className="lg:col-span-3 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-600 dark:text-slate-400">
                <strong className="font-mono text-slate-900 dark:text-white">{filteredLibrary.length}</strong> paper(s)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLibView('list')}
                  className={`p-1.5 rounded-lg border cursor-pointer ${libView === 'list' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLibView('grid')}
                  className={`p-1.5 rounded-lg border cursor-pointer ${libView === 'grid' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {selectedBulkIds.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold">{selectedBulkIds.length} selected</span>
                <select
                  value={bulkCollectionId}
                  onChange={(e) => setBulkCollectionId(e.target.value)}
                  className="px-2 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                >
                  <option value="">Assign collection...</option>
                  {(boot?.collections || []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button type="button" onClick={handleBulkAssignCollection} className="px-2.5 py-1 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold cursor-pointer">
                  Apply
                </button>
                <input
                  type="text"
                  value={bulkTag}
                  onChange={(e) => setBulkTag(e.target.value)}
                  placeholder="Add tag..."
                  className="px-2 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950 w-28"
                />
                <button type="button" onClick={handleBulkAddTag} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer">
                  Tag
                </button>
                <button type="button" onClick={() => handleBulkExport('ris')} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 inline-flex items-center gap-1 cursor-pointer">
                  <Download className="w-3 h-3" /> RIS
                </button>
                <button type="button" onClick={() => handleBulkExport('bib')} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 inline-flex items-center gap-1 cursor-pointer">
                  <Download className="w-3 h-3" /> BibTeX
                </button>
                <button type="button" onClick={() => setSelectedBulkIds([])} className="ml-auto text-slate-500 cursor-pointer">
                  Clear
                </button>
              </div>
            )}

            {filteredLibrary.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
                No saved papers in this view yet. Search live databases and click <strong>Save</strong> to build your library.
              </div>
            ) : (
              <div className={libView === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
                {filteredLibrary.map((entry) => {
                  const p = entry.paper;
                  const checked = selectedBulkIds.includes(entry.paperId);
                  return (
                    <div
                      key={entry.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedBulkIds([...selectedBulkIds, entry.paperId]);
                            else setSelectedBulkIds(selectedBulkIds.filter((id) => id !== entry.paperId));
                          }}
                          className="mt-1"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span className="font-mono tabular-nums">{p.publicationYear || 'n/a'}</span>
                            <span>·</span>
                            <span className="capitalize">{entry.readStatus}</span>
                            {entry.uploadedPdf && (
                              <>
                                <span>·</span>
                                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">PDF uploaded</span>
                              </>
                            )}
                            {entry.important && <Star className="w-3 h-3 text-amber-500 fill-current" />}
                          </div>
                          <button
                            type="button"
                            onClick={() => setActivePaper(p)}
                            className="text-left text-sm font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer line-clamp-2"
                          >
                            {p.title}
                          </button>
                          <div className="text-xs text-slate-500 truncate">
                            {p.authors.slice(0, 3).join(', ')} — <em>{p.journal}</em>
                          </div>
                          {entry.tags.length > 0 && (
                            <div className="text-[11px] text-slate-500 font-mono">{entry.tags.join(' · ')}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 pl-6 text-[11px] font-semibold">
                        <button type="button" onClick={() => setActivePaper(p)} className="text-indigo-600 dark:text-indigo-400 cursor-pointer">
                          Details &amp; AI
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReaderPaperId(entry.paperId);
                            setTab('reader');
                          }}
                          className="text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Read PDF
                        </button>
                        <button type="button" onClick={() => handleToggleCompare(p)} className="text-slate-600 dark:text-slate-300 cursor-pointer">
                          Compare
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await LiteratureCenterService.updateLibraryEntry(entry.paperId, { archived: !entry.archived });
                            handleEntryUpdated(res.entry);
                          }}
                          className="text-slate-500 cursor-pointer"
                        >
                          {entry.archived ? 'Unarchive' : 'Archive'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: INTEGRATED PDF READER */}
      {tab === 'reader' && (
        <div className="space-y-4">
          {boot?.library.length ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Select Saved Paper:</span>
                <select
                  value={readerEntry?.paperId || ''}
                  onChange={(e) => setReaderPaperId(e.target.value)}
                  className="flex-1 min-w-[240px] px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                >
                  {boot.library.map((e) => (
                    <option key={e.paperId} value={e.paperId}>
                      {e.paper.title.slice(0, 95)} {e.uploadedPdf ? '[PDF]' : ''}
                    </option>
                  ))}
                </select>
              </div>
              {readerEntry && (
                <LiteraturePdfReader
                  entry={readerEntry}
                  initialProgress={boot.readingProgress[readerEntry.paperId]}
                  isAuthenticated={isAuthenticated}
                  onEntryUpdated={handleEntryUpdated}
                  onProgressUpdated={(prog) =>
                    setBoot((prev) =>
                      prev ? { ...prev, readingProgress: { ...prev.readingProgress, [prog.paperId]: prog } } : prev
                    )
                  }
                />
              )}
            </>
          ) : (
            <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
              Save a paper from <strong>Discover &amp; Search</strong> first, then upload your legal PDF copy here to read, highlight, and bookmark pages.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: COMPARE PAPERS */}
      {tab === 'compare' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Multi-Paper Comparison ({comparePapers.length}/{boot?.settings.maxComparisonPapers || 5})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compare methodology, outcomes, findings, conflicts, and research gaps across 2–5 selected papers.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {comparePapers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setComparePapers([]);
                      setCompareResult(null);
                    }}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    Clear Selection
                  </button>
                )}
                <button
                  type="button"
                  disabled={comparePapers.length < 2 || comparing}
                  onClick={handleRunCompare}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {comparing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate Comparison Matrix
                </button>
              </div>
            </div>

            {comparePapers.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {comparePapers.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">{p.title}</div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {p.publicationYear || 'n/a'} · {p.journal}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCompare(p)}
                      className="text-rose-600 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {compareResult && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5 text-xs">
              {compareResult.compatibilityWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                  {compareResult.compatibilityWarning}
                </div>
              )}
              <div className="text-[11px] font-mono text-slate-500">
                source: {compareResult.source} · model: {compareResult.model}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-left">
                      <th className="py-2 pr-4 font-bold text-slate-700 dark:text-slate-300">Dimension</th>
                      {compareResult.papers.map((p) => (
                        <th key={p.id} className="py-2 px-3 font-bold text-slate-900 dark:text-white min-w-[180px]">
                          {p.title.slice(0, 60)}... ({p.year || 'n/a'})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {compareResult.matrix.map((row) => (
                      <tr key={row.dimension}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-700 dark:text-slate-300 align-top whitespace-nowrap">
                          {row.dimension}
                        </td>
                        {compareResult.papers.map((p) => (
                          <td key={p.id} className="py-2.5 px-3 text-slate-600 dark:text-slate-400 align-top leading-relaxed">
                            {row.values[p.id] || row.values[p.title] || 'Not reported'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                {[
                  ['Common Findings', compareResult.commonFindings],
                  ['Conflicting Findings', compareResult.conflictingFindings],
                  ['Methodological Differences', compareResult.methodologicalDifferences],
                  ['Research Trends & Gaps', [...compareResult.researchTrends, ...compareResult.evidenceGaps]],
                ].map(([label, items]) => (
                  <div key={label as string} className="space-y-1">
                    <div className="font-bold text-slate-800 dark:text-slate-200">{label as string}</div>
                    {(items as string[]).length ? (
                      <ul className="list-disc pl-5 text-slate-600 dark:text-slate-400 space-y-1">
                        {(items as string[]).map((it, i) => (
                          <li key={i}>{it}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-500">None clearly stated in available text.</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: LITERATURE & SYSTEMATIC REVIEWS */}
      {tab === 'reviews' && (
        <LiteratureReviewWorkspace
          reviews={boot?.reviews || []}
          libraryPapers={allLibraryPapers}
          riskOfBiasTools={robTools}
          isAuthenticated={isAuthenticated}
          onReviewsChange={(next) => setBoot((prev) => (prev ? { ...prev, reviews: next } : prev))}
        />
      )}

      {/* TAB 6: CITATIONS & REFERENCES */}
      {tab === 'citations' && (
        <LiteratureCitationPanel
          papers={allLibraryPapers}
          defaultStyle={boot?.settings.defaultCitationStyle || 'Vancouver'}
          onImportPapers={async (imported) => {
            for (const p of imported) {
              await handleSavePaper(p);
            }
          }}
        />
      )}

      {/* TAB 7: ALERTS & RECOMMENDATIONS */}
      {tab === 'alerts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Saved Literature Alerts</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {boot?.settings.schedulerEnabledOnServer
                  ? 'Background alert scheduler is active.'
                  : 'Run alerts manually below. Automatic scheduled background email/cron alerts are not enabled on this server instance.'}
              </p>
            </div>

            <form onSubmit={handleCreateAlert} className="space-y-2.5 text-xs">
              <input
                type="text"
                value={alertName}
                onChange={(e) => setAlertName(e.target.value)}
                placeholder="Alert name (e.g. GLP-1 Renal Outcomes)"
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={alertQuery}
                  onChange={(e) => setAlertQuery(e.target.value)}
                  placeholder="Search query..."
                  className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
                <select
                  value={alertFreq}
                  onChange={(e) => setAlertFreq(e.target.value as LiteratureAlert['frequency'])}
                  className="px-2.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!isAuthenticated}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold cursor-pointer"
              >
                Create Alert
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {(boot?.alerts || []).map((a) => (
                <div key={a.id} className="py-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{a.name}</div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {a.query} · {a.frequency} · {a.active ? 'active' : 'paused'} · last matches: {a.lastMatchCount}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRunAlert(a.id)}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                      >
                        Run Now
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await LiteratureCenterService.updateAlert(a.id, { active: !a.active });
                          setBoot((prev) =>
                            prev ? { ...prev, alerts: prev.alerts.map((x) => (x.id === a.id ? res.alert : x)) } : prev
                          );
                        }}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                        title={a.active ? 'Pause alert' : 'Resume alert'}
                      >
                        {a.active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await LiteratureCenterService.deleteAlert(a.id);
                          setBoot((prev) => (prev ? { ...prev, alerts: prev.alerts.filter((x) => x.id !== a.id) } : prev));
                        }}
                        className="p-1.5 rounded border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {alertResults[a.id] && (
                    <div className="pl-3 border-l-2 border-indigo-400 space-y-1">
                      {alertResults[a.id].slice(0, 5).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActivePaper(p)}
                          className="block text-left text-[11px] text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          {p.title} ({p.publicationYear || 'n/a'})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {(boot?.alerts || []).length === 0 && (
                <p className="py-4 text-slate-500">No saved literature alerts yet.</p>
              )}
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Personalized Recommendations</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Transparent recommendations derived strictly from your saved library tags, collections, and searches.
                </p>
              </div>
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={async () => {
                    const next = !(boot?.recommendationsEnabled ?? true);
                    await LiteratureCenterService.updatePreferences(next);
                    setBoot((prev) => (prev ? { ...prev, recommendationsEnabled: next } : prev));
                    flashStatus(next ? 'Recommendations enabled.' : 'Recommendations disabled.');
                  }}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {boot?.recommendationsEnabled ? 'Opt Out' : 'Opt In'}
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={loadingRecs}
              onClick={handleLoadRecommendations}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {loadingRecs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Refresh Live Picks
            </button>
            {recs && (
              <div className="space-y-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <strong>Why recommended:</strong> {recs.reason}
                  {recs.query ? <span className="font-mono ml-1">({recs.query})</span> : null}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recs.results.map((p) => (
                    <div key={p.id} className="py-2.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => setActivePaper(p)}
                        className="text-left font-bold text-slate-900 dark:text-white hover:text-indigo-600 cursor-pointer"
                      >
                        {p.title}
                      </button>
                      <div className="text-[11px] text-slate-500">
                        {p.publicationYear || 'n/a'} · {p.journal}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 8: SEARCH HISTORY */}
      {tab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Searches</h2>
          {(boot?.searchHistory || []).length === 0 ? (
            <p className="text-slate-500">No search history recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(boot?.searchHistory || []).map((h) => (
                <div key={h.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{h.query}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {h.mode} · {h.providers.join(', ')} · {h.resultCount} results · {new Date(h.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('search');
                      runSearch({
                        query: h.query,
                        mode: h.mode as LiteratureSearchFilters['mode'],
                        providers: h.providers,
                        page: 1,
                      });
                    }}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Re-run
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

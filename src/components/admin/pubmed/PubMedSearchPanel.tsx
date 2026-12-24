import React, { useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  ExternalLink,
  Download,
  CheckSquare,
  Square,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
} from 'lucide-react';
import { pubmedPhase2Client } from '../../../services/pubmedPhase2Client';
import type {
  PubMedArticleRecord,
  PubMedDateRangePreset,
  PubMedImportResult,
  PubMedSearchResponse,
  PubMedSortOption,
  ResearchTopicDoc,
} from '../../../types/firebasePhase1';

const RESEARCH_CATEGORIES = [
  'All',
  'Pharmacology',
  'Pharmaceutics',
  'Medicinal Chemistry',
  'Clinical Pharmacy',
  'Pharmacognosy',
  'Pharmaceutical Analysis',
  'Regulatory Affairs',
  'Toxicology',
];

interface PubMedSearchPanelProps {
  topics: ResearchTopicDoc[];
  onImportCompleted: (summary: PubMedImportResult) => void;
  onStatusBanner: (msg: string, isError?: boolean) => void;
}

export const PubMedSearchPanel: React.FC<PubMedSearchPanelProps> = ({
  topics,
  onImportCompleted,
  onStatusBanner,
}) => {
  const [query, setQuery] = useState('');
  const [advancedQuery, setAdvancedQuery] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [category, setCategory] = useState('All');
  const [dateRange, setDateRange] = useState<PubMedDateRangePreset>('30d');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<PubMedSortOption>('most_recent');
  const [retmax, setRetmax] = useState(20);
  const [targetTopicId, setTargetTopicId] = useState('general');
  const [defaultStatus, setDefaultStatus] = useState<'pending_review' | 'published' | 'draft'>('pending_review');

  const [searching, setSearching] = useState(false);
  const [importing, setImporting] = useState(false);
  const [searchResult, setSearchResult] = useState<PubMedSearchResponse | null>(null);
  const [selectedPmids, setSelectedPmids] = useState<Set<string>>(new Set());
  const [expandedAbstracts, setExpandedAbstracts] = useState<Set<string>>(new Set());

  const runSearch = async (retstart = 0) => {
    if (!query.trim() && !advancedQuery.trim() && category === 'All') {
      onStatusBanner('Enter a search keyword, drug/disease, advanced query, or select a category.', true);
      return;
    }
    setSearching(true);
    try {
      const res = await pubmedPhase2Client.searchPubMed({
        query: query.trim() || undefined,
        advancedQuery: showAdvanced ? advancedQuery.trim() || undefined : undefined,
        category,
        dateRange,
        customStartDate: dateRange === 'custom' ? customStartDate : undefined,
        customEndDate: dateRange === 'custom' ? customEndDate : undefined,
        sortBy,
        retstart,
        retmax,
      });
      setSearchResult(res);
      setSelectedPmids(new Set());
      onStatusBanner(`Found ${res.totalCount.toLocaleString()} matching PubMed records (showing ${res.items.length}).`);
    } catch (err: any) {
      onStatusBanner(err?.message || 'PubMed search failed.', true);
    } finally {
      setSearching(false);
    }
  };

  const toggleSelect = (pmid: string) => {
    setSelectedPmids((prev) => {
      const next = new Set(prev);
      if (next.has(pmid)) next.delete(pmid);
      else next.add(pmid);
      return next;
    });
  };

  const toggleSelectAllNew = () => {
    if (!searchResult) return;
    const importable = searchResult.items.filter((i) => !i.alreadyImported).map((i) => i.pmid);
    if (importable.length === 0) return;
    if (selectedPmids.size === importable.length) {
      setSelectedPmids(new Set());
    } else {
      setSelectedPmids(new Set(importable));
    }
  };

  const handleImportSelected = async () => {
    if (!searchResult || selectedPmids.size === 0) return;
    setImporting(true);
    try {
      const selectedArticles = searchResult.items.filter((i) => selectedPmids.has(i.pmid));
      const summary = await pubmedPhase2Client.importPapers({
        pmids: Array.from(selectedPmids),
        articles: selectedArticles,
        topicId: targetTopicId,
        researchArea: category !== 'All' ? category : 'Pharmacology',
        queryUsed: searchResult.queryUsed,
        defaultPublicationStatus: defaultStatus,
      });
      // Mark newly imported items in UI immediately
      setSearchResult((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) =>
                selectedPmids.has(item.pmid)
                  ? { ...item, alreadyImported: true, duplicateReason: item.duplicateReason || 'pmid' }
                  : item
              ),
            }
          : prev
      );
      setSelectedPmids(new Set());
      onImportCompleted(summary);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Import selected failed.', true);
    } finally {
      setImporting(false);
    }
  };

  const handleImportAll = async () => {
    if (!searchResult) return;
    setImporting(true);
    try {
      const summary = await pubmedPhase2Client.importAllResults({
        searchInput: {
          query: query.trim() || undefined,
          advancedQuery: showAdvanced ? advancedQuery.trim() || undefined : undefined,
          category,
          dateRange,
          customStartDate: dateRange === 'custom' ? customStartDate : undefined,
          customEndDate: dateRange === 'custom' ? customEndDate : undefined,
          sortBy,
        },
        topicId: targetTopicId,
        researchArea: category !== 'All' ? category : 'Pharmacology',
        maxImportCap: 50,
        defaultPublicationStatus: defaultStatus,
      });
      onImportCompleted(summary);
      await runSearch(searchResult.retstart);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Batch import failed.', true);
    } finally {
      setImporting(false);
    }
  };

  const toggleAbstract = (pmid: string) => {
    setExpandedAbstracts((prev) => {
      const next = new Set(prev);
      if (next.has(pmid)) next.delete(pmid);
      else next.add(pmid);
      return next;
    });
  };

  const currentPage = searchResult ? Math.floor(searchResult.retstart / Math.max(1, searchResult.retmax)) + 1 : 1;
  const totalPages = searchResult ? Math.max(1, Math.ceil(searchResult.totalCount / Math.max(1, searchResult.retmax))) : 1;

  return (
    <div className="space-y-4">
      {/* Search & Query Builder Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(0);
        }}
        className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
      >
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search PubMed keywords, drugs, targets, diseases (e.g. semaglutide pharmacokinetics)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Research category"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              {RESEARCH_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  Category: {cat}
                </option>
              ))}
            </select>

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as PubMedDateRangePreset)}
              aria-label="Date range"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="1y">Last 1 year</option>
              <option value="custom">Custom range</option>
              <option value="all">All dates</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as PubMedSortOption)}
              aria-label="Sort order"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="most_recent">Sort: Most Recent</option>
              <option value="publication_date">Sort: Publication Date</option>
              <option value="best_match">Sort: Best Match</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition ${
                showAdvanced
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-600'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Advanced</span>
            </button>

            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{searching ? 'Searching...' : 'Search PubMed'}</span>
            </button>
          </div>
        </div>

        {dateRange === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <label className="flex items-center gap-2 text-slate-400">
              <span>From:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-xs"
              />
            </label>
            <label className="flex items-center gap-2 text-slate-400">
              <span>To:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-xs"
              />
            </label>
          </div>
        )}

        {showAdvanced && (
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Advanced PubMed Boolean & MeSH Syntax</span>
              <span className="font-mono text-slate-500">
                e.g. (&quot;Antineoplastic Agents&quot;[MeSH Terms] AND randomized[Title/Abstract])
              </span>
            </div>
            <textarea
              rows={2}
              value={advancedQuery}
              onChange={(e) => setAdvancedQuery(e.target.value)}
              placeholder='Optional raw PubMed syntax appended with AND, e.g. "Clinical Trial"[Publication Type]'
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        )}
      </form>

      {/* Import Target Controls & Results Header */}
      {searchResult && (
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={toggleSelectAllNew}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 hover:border-slate-500 text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <CheckSquare className="w-3.5 h-3.5 text-sky-400" />
              <span>Select All New</span>
            </button>
            <span className="text-slate-400 font-mono tabular-nums">
              {searchResult.totalCount.toLocaleString()} total · Page {currentPage} / {totalPages}
            </span>
            {searchResult.queryTranslation && (
              <span className="text-[11px] text-slate-500 truncate max-w-md" title={searchResult.queryTranslation}>
                Query: {searchResult.queryTranslation}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetTopicId}
              onChange={(e) => setTargetTopicId(e.target.value)}
              aria-label="Target research topic"
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
            >
              <option value="general">Topic: General Library</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  Topic: {t.topicName}
                </option>
              ))}
            </select>

            <select
              value={defaultStatus}
              onChange={(e) => setDefaultStatus(e.target.value as any)}
              aria-label="Import publication status"
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
            >
              <option value="pending_review">Status: Pending Review</option>
              <option value="published">Status: Publish Immediately</option>
              <option value="draft">Status: Draft</option>
            </select>

            <button
              type="button"
              disabled={importing || selectedPmids.size === 0}
              onClick={handleImportSelected}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>Import Selected ({selectedPmids.size})</span>
            </button>

            <button
              type="button"
              disabled={importing || searchResult.totalCount === 0}
              onClick={handleImportAll}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <span>Import Top 50</span>
            </button>
          </div>
        </div>
      )}

      {/* Results List */}
      {searchResult && searchResult.items.length === 0 && (
        <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
          No PubMed records matched this query and date window. Try broadening keywords or selecting All dates.
        </div>
      )}

      {searchResult && searchResult.items.length > 0 && (
        <div className="space-y-2.5">
          {searchResult.items.map((article: PubMedArticleRecord) => {
            const isSelected = selectedPmids.has(article.pmid);
            const isExpanded = expandedAbstracts.has(article.pmid);
            return (
              <div
                key={article.pmid}
                className={`p-4 rounded-xl border transition ${
                  article.alreadyImported
                    ? 'bg-slate-900/70 border-slate-800'
                    : isSelected
                    ? 'bg-sky-950/20 border-sky-500/60'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={article.alreadyImported}
                    onClick={() => toggleSelect(article.pmid)}
                    aria-label={`Select PMID ${article.pmid}`}
                    className="mt-0.5 text-slate-400 hover:text-sky-400 disabled:opacity-30 shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-sky-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                        <span className="text-sky-400 font-semibold">PMID {article.pmid}</span>
                        {article.pmcId && <span>· {article.pmcId}</span>}
                        {article.doi && <span>· DOI {article.doi}</span>}
                        {article.publicationDate && <span>· {article.publicationDate}</span>}
                      </div>

                      <div className="flex items-center gap-2 text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded font-medium ${
                            article.fullTextAvailability === 'available'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : article.fullTextAvailability === 'restricted'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          Full Text: {article.fullTextAvailability}
                        </span>

                        {article.alreadyImported ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Already Imported ({article.duplicateReason || 'pmid'})</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-medium">
                            <AlertCircle className="w-3 h-3" />
                            <span>New</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="text-sm font-semibold text-white leading-snug">{article.title}</h4>

                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{article.journal || 'Journal metadata pending'}</span>
                      <span>·</span>
                      <span className="truncate max-w-2xl">
                        {article.authors.length > 0
                          ? article.authors.slice(0, 6).join(', ') +
                            (article.authors.length > 6 ? ` +${article.authors.length - 6} more` : '')
                          : 'No authors listed'}
                      </span>
                    </div>

                    {article.abstract ? (
                      <div className="text-xs text-slate-300 leading-relaxed">
                        <p className={isExpanded ? '' : 'line-clamp-3'}>{article.abstract}</p>
                        {article.abstract.length > 260 && (
                          <button
                            type="button"
                            onClick={() => toggleAbstract(article.pmid)}
                            className="mt-1 text-[11px] text-sky-400 hover:underline font-medium"
                          >
                            {isExpanded ? 'Collapse abstract' : 'Read full abstract'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">No abstract supplied by PubMed XML record.</p>
                    )}

                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5 text-slate-400">
                        {article.articleTypes.slice(0, 2).map((t) => (
                          <span key={t} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {t}
                          </span>
                        ))}
                        {article.meshTerms.slice(0, 4).map((m) => (
                          <span key={m} className="text-slate-500">
                            #{m}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-3">
                        {article.fullTextAvailability === 'available' && article.fullTextUrl && (
                          <a
                            href={article.fullTextUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-400 hover:underline font-medium"
                          >
                            <FileText className="w-3 h-3" />
                            <span>PMC Full Text</span>
                          </a>
                        )}
                        <a
                          href={article.sourceURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline font-medium"
                        >
                          <span>PubMed Record</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {searchResult && searchResult.totalCount > searchResult.retmax && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>Page size:</span>
            <select
              value={retmax}
              onChange={(e) => setRetmax(Number(e.target.value))}
              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={searching || searchResult.retstart <= 0}
              onClick={() => runSearch(Math.max(0, searchResult.retstart - searchResult.retmax))}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 disabled:opacity-40 text-slate-200 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={searching || searchResult.retstart + searchResult.retmax >= searchResult.totalCount}
              onClick={() => runSearch(searchResult.retstart + searchResult.retmax)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 disabled:opacity-40 text-slate-200 flex items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

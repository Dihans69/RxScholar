import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Newspaper,
  Search,
  Bookmark,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Scale,
  FlaskConical,
  Bell,
  Globe,
  Database,
  Loader2,
  GitCompare,
} from 'lucide-react';
import type { PharmaNewsItem } from '../../types';
import { useAuth } from '../../context/AuthContext';
import type {
  PharmaNewsArticle,
  PharmaNewsCategory,
  PharmaNewsDashboardPayload,
  PharmaNewsRegion,
  PharmaNewsSubscription,
} from '../../types/pharmaNews';
import { PHARMA_NEWS_CATEGORIES } from '../../data/pharmaNewsSourcesData';
import { PharmaNewsService } from '../../services/pharmaNewsService';
import { PharmaNewsDetailView } from './PharmaNewsDetailView';
import {
  ArticleComparePanel,
  ClinicalTrialsPanel,
  NotificationsSubscriptionsPanel,
  RegulatoryUpdatesPanel,
  SafetyAlertsPanel,
} from './PharmaNewsSubPanels';

interface PharmaNewsViewProps {
  news: PharmaNewsItem[];
}

type NewsTab =
  | 'feed'
  | 'safety'
  | 'regulatory'
  | 'trials'
  | 'saved'
  | 'alerts'
  | 'sources';

export const PharmaNewsView: React.FC<PharmaNewsViewProps> = ({ news: _legacyNews }) => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user && user.uid && !user.uid.startsWith('guest_'));

  const [dashboard, setDashboard] = useState<PharmaNewsDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NewsTab>('feed');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PharmaNewsCategory | 'All'>('All');
  const [regionFilter, setRegionFilter] = useState<PharmaNewsRegion | 'All'>('All');
  const [officialOnly, setOfficialOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'latest' | 'important'>('latest');

  // Compare
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Live Sync
  const [syncing, setSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await PharmaNewsService.getDashboard();
      setDashboard(data);
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load Pharmaceutical News & Alerts Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, user?.uid]);

  const handleLiveSync = async () => {
    if (!isAuthenticated) {
      setSyncBanner('Sign in to run live ingestion from official regulatory and research APIs.');
      return;
    }
    setSyncing(true);
    setSyncBanner(null);
    try {
      const { job } = await PharmaNewsService.sync();
      setSyncBanner(
        `Sync ${job.status}: fetched ${job.fetchedCount} items, created ${job.createdCount} new, ${job.duplicateCount} duplicates skipped, ${job.errorCount} source errors.`
      );
      await loadDashboard();
    } catch (err: any) {
      setSyncBanner(err?.message || 'Live sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleBookmark = async (articleId: string) => {
    if (!isAuthenticated) {
      setSyncBanner('Sign in to save articles to your bookmarks.');
      return;
    }
    try {
      const res = await PharmaNewsService.toggleBookmark(articleId);
      setDashboard((prev) => (prev ? { ...prev, bookmarkedIds: res.bookmarkedIds } : prev));
    } catch (err: any) {
      setSyncBanner(err?.message || 'Could not update bookmark.');
    }
  };

  const handleArticleUpdated = (updated: PharmaNewsArticle) => {
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            articles: prev.articles.map((a) => (a.id === updated.id ? updated : a)),
          }
        : prev
    );
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  const articles = dashboard?.articles || [];
  const bookmarkedIds = dashboard?.bookmarkedIds || [];

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...articles];
    if (categoryFilter !== 'All') {
      list = list.filter(
        (a) => a.category === categoryFilter || a.secondaryCategories.includes(categoryFilter)
      );
    }
    if (regionFilter !== 'All') {
      list =
        regionFilter === 'Global'
          ? list.filter((a) => a.region !== 'India')
          : list.filter((a) => a.region === regionFilter);
    }
    if (officialOnly) {
      list = list.filter(
        (a) =>
          a.sourceClassification === 'Official Regulatory Source' ||
          a.sourceClassification === 'Official Government Source'
      );
    }
    if (q) {
      list = list.filter((a) =>
        [
          a.headline,
          a.summary,
          a.sourceName,
          a.organization,
          a.country,
          a.trialId || '',
          a.doi || '',
          a.pmid || '',
          ...a.entities.drugs,
          ...a.entities.diseases,
          ...a.entities.technologies,
          ...a.tags,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }
    if (sortBy === 'important') {
      const rank = { critical: 0, high: 1, normal: 2 };
      list.sort((a, b) => rank[a.priority] - rank[b.priority]);
    } else {
      list.sort((a, b) =>
        (b.publishedAt || b.retrievedAt).localeCompare(a.publishedAt || a.retrievedAt)
      );
    }
    return list;
  }, [articles, searchQuery, categoryFilter, regionFilter, officialOnly, sortBy]);

  const savedArticles = useMemo(
    () => articles.filter((a) => bookmarkedIds.includes(a.id)),
    [articles, bookmarkedIds]
  );

  const breakingAlerts = useMemo(
    () => articles.filter((a) => a.isBreaking || a.priority === 'critical').slice(0, 3),
    [articles]
  );

  const unreadNotifCount = useMemo(() => {
    const notifs = dashboard?.notifications || [];
    if (!isAuthenticated || !user?.uid) return notifs.length;
    return notifs.filter((n) => !n.readBy.includes(user.uid)).length;
  }, [dashboard?.notifications, isAuthenticated, user?.uid]);

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedArticleId) || null,
    [articles, selectedArticleId]
  );

  const compareArticles = useMemo(
    () => articles.filter((a) => compareIds.includes(a.id)),
    [articles, compareIds]
  );

  if (selectedArticle) {
    return (
      <PharmaNewsDetailView
        article={selectedArticle}
        isBookmarked={bookmarkedIds.includes(selectedArticle.id)}
        isAuthenticated={isAuthenticated}
        aiEnabled={dashboard?.settings.aiEnabled ?? true}
        onBack={() => setSelectedArticleId(null)}
        onToggleBookmark={handleToggleBookmark}
        onArticleUpdated={handleArticleUpdated}
      />
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              <Newspaper className="w-4 h-4" />
              <span>Pharmaceutical News & Alerts Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">
              Regulatory, Safety & Research Intelligence
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Live ingestion from openFDA, FDA MedWatch, EMA, UK MHRA, WHO, ClinicalTrials.gov v2, Europe PMC, OpenAlex, Crossref, and PIB India MoHFW. Original sources are always attributed and linked.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleLiveSync}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing Live Feeds...' : 'Sync Official Sources'}</span>
            </button>
          </div>
        </div>

        {/* Metrics Strip (Unboxed hairlines) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Published</span>
            <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
              {dashboard?.stats.totalPublished ?? 0}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Safety / Recalls</span>
            <span className="font-mono tabular-nums text-lg font-bold text-rose-700 dark:text-rose-400">
              {dashboard?.safetyAlerts.length ?? 0}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Regulatory</span>
            <span className="font-mono tabular-nums text-lg font-bold text-sky-700 dark:text-sky-400">
              {dashboard?.stats.regulatoryCount ?? 0}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Clinical Trials</span>
            <span className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400">
              {dashboard?.stats.trialCount ?? 0}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">India / Global</span>
            <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
              {dashboard?.stats.indiaCount ?? 0} / {dashboard?.stats.globalCount ?? 0}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Official Sources</span>
            <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
              {dashboard?.stats.officialSourceCount ?? 0}
            </span>
          </div>
        </div>

        {syncBanner && (
          <div className="text-xs px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
            <span>{syncBanner}</span>
            <button onClick={() => setSyncBanner(null)} className="text-slate-400 hover:text-slate-700 font-bold">
              ×
            </button>
          </div>
        )}
      </header>

      {/* Navigation Tabs */}
      <nav className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { id: 'feed' as NewsTab, label: 'Intelligence Feed', icon: Newspaper },
          { id: 'safety' as NewsTab, label: `Safety & Recalls (${dashboard?.safetyAlerts.length ?? 0})`, icon: AlertTriangle },
          { id: 'regulatory' as NewsTab, label: `Regulatory (${dashboard?.regulatoryUpdates.length ?? 0})`, icon: Scale },
          { id: 'trials' as NewsTab, label: `Clinical Trials (${dashboard?.clinicalTrials.length ?? 0})`, icon: FlaskConical },
          { id: 'saved' as NewsTab, label: `Saved (${savedArticles.length})`, icon: Bookmark },
          { id: 'alerts' as NewsTab, label: `Alerts (${unreadNotifCount})`, icon: Bell },
          { id: 'sources' as NewsTab, label: `Sources (${dashboard?.sources.length ?? 0})`, icon: Database },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition ${
                active
                  ? 'border-slate-900 text-slate-900 dark:border-sky-400 dark:text-sky-300'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Loading / Error */}
      {loading && !dashboard && (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading Pharmaceutical News & Alerts Center...</span>
        </div>
      )}

      {loadError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {loadError}
        </div>
      )}

      {/* TAB: FEED */}
      {dashboard && activeTab === 'feed' && (
        <div className="space-y-5">
          {/* Critical / Breaking Highlights */}
          {breakingAlerts.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Priority Alerts & Breaking Updates</span>
              </p>
              <div className="divide-y divide-amber-200/70 dark:divide-amber-900/60">
                {breakingAlerts.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSelectedArticleId(b.id)}
                    className="w-full text-left py-2 flex flex-wrap items-center justify-between gap-2 text-xs hover:underline"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">{b.headline}</span>
                    <span className="font-mono text-[11px] text-amber-800 dark:text-amber-300 shrink-0">
                      {b.sourceName} · {b.publishedAt ? new Date(b.publishedAt).toLocaleDateString() : 'Date n/a'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Compare Drawer */}
          {compareArticles.length > 0 && (
            <ArticleComparePanel
              selectedArticles={compareArticles}
              isAuthenticated={isAuthenticated}
              onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
              onClear={() => setCompareIds([])}
            />
          )}

          {/* Smart Search & Filter Bar */}
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search drugs, diseases, NCT IDs, DOIs, regulators, or headlines..."
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as PharmaNewsCategory | 'All')}
                className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="All">All Categories</option>
                {PHARMA_NEWS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as PharmaNewsRegion | 'All')}
                className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="All">All Regions</option>
                <option value="India">India</option>
                <option value="Global">Global (Non-India)</option>
                <option value="United States">United States</option>
                <option value="Europe">Europe</option>
                <option value="United Kingdom">United Kingdom</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'latest' | 'important')}
                className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="latest">Sort: Latest</option>
                <option value="important">Sort: Most Important</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={officialOnly}
                  onChange={(e) => setOfficialOnly(e.target.checked)}
                />
                <span>Official regulatory & government sources only</span>
              </label>

              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                Showing {filteredArticles.length} of {articles.length} verified records
              </span>
            </div>
          </div>

          {/* Articles List */}
          {filteredArticles.length === 0 ? (
            <div className="p-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-3">
              <Globe className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {articles.length === 0
                  ? 'No Live News Ingested Yet'
                  : 'No articles match the current filters'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {articles.length === 0
                  ? 'Click "Sync Official Sources" above to fetch live data from openFDA, FDA MedWatch, EMA, MHRA, WHO, ClinicalTrials.gov, Europe PMC, OpenAlex, Crossref, and PIB India.'
                  : 'Try clearing the search query or relaxing your region/source filters.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredArticles.map((item) => {
                const isOfficial =
                  item.sourceClassification === 'Official Regulatory Source' ||
                  item.sourceClassification === 'Official Government Source';
                const bookmarked = bookmarkedIds.includes(item.id);
                const selectedForCompare = compareIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    onClick={() => setSelectedArticleId(item.id)}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 dark:hover:border-sky-400 transition cursor-pointer flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-bold uppercase tracking-wider ${
                              item.priority === 'critical'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-sky-700 dark:text-sky-400'
                            }`}
                          >
                            {item.category}
                          </span>
                          <span>·</span>
                          <span>{item.region}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {item.publishedAt
                              ? new Date(item.publishedAt).toLocaleDateString()
                              : 'Date n/a'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCompare(item.id);
                            }}
                            title="Add to AI comparison"
                            className={`p-1 rounded transition ${
                              selectedForCompare
                                ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50'
                                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                          >
                            <GitCompare className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleBookmark(item.id);
                            }}
                            title="Save article"
                            className={`p-1 rounded transition ${
                              bookmarked
                                ? 'text-slate-900 dark:text-sky-400'
                                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>

                      <h3 className="text-sm sm:text-[15px] font-bold font-serif text-slate-900 dark:text-white leading-snug">
                        {item.headline}
                      </h3>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        {isOfficial && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        <strong className="text-slate-700 dark:text-slate-200">{item.sourceName}</strong>
                        <span>·</span>
                        <span>{isOfficial ? 'Official' : item.sourceClassification}</span>
                      </span>
                      <a
                        href={item.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                      >
                        <span>Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: SAFETY & RECALLS */}
      {dashboard && activeTab === 'safety' && <SafetyAlertsPanel alerts={dashboard.safetyAlerts} />}

      {/* TAB: REGULATORY */}
      {dashboard && activeTab === 'regulatory' && (
        <RegulatoryUpdatesPanel updates={dashboard.regulatoryUpdates} />
      )}

      {/* TAB: CLINICAL TRIALS */}
      {dashboard && activeTab === 'trials' && <ClinicalTrialsPanel trials={dashboard.clinicalTrials} />}

      {/* TAB: SAVED */}
      {dashboard && activeTab === 'saved' && (
        <div className="space-y-4">
          {savedArticles.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500">
              {isAuthenticated
                ? 'You have not bookmarked any articles yet.'
                : 'Sign in to view and manage your saved articles.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              {savedArticles.map((a) => (
                <div key={a.id} className="p-4 flex items-start justify-between gap-4">
                  <button
                    onClick={() => setSelectedArticleId(a.id)}
                    className="text-left space-y-1 flex-1"
                  >
                    <div className="text-[11px] text-slate-500">
                      {a.category} · {a.sourceName} · {a.region}
                    </div>
                    <p className="text-sm font-bold font-serif text-slate-900 dark:text-white hover:underline">
                      {a.headline}
                    </p>
                  </button>
                  <button
                    onClick={() => handleToggleBookmark(a.id)}
                    className="text-xs font-semibold text-rose-600 shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: ALERTS & PREFERENCES */}
      {dashboard && activeTab === 'alerts' && (
        <NotificationsSubscriptionsPanel
          notifications={dashboard.notifications}
          subscription={dashboard.subscription}
          isAuthenticated={isAuthenticated}
          currentUid={user?.uid || ''}
          onSubscriptionUpdated={(sub: PharmaNewsSubscription) =>
            setDashboard((prev) => (prev ? { ...prev, subscription: sub } : prev))
          }
          onRefresh={loadDashboard}
        />
      )}

      {/* TAB: SOURCE REGISTRY */}
      {dashboard && activeTab === 'sources' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4 font-semibold">Source & Organization</th>
                <th className="py-3 px-4 font-semibold">Access Mode</th>
                <th className="py-3 px-4 font-semibold">Region</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dashboard.sources.map((s) => (
                <tr key={s.id} className="align-top">
                  <td className="py-3 px-4 space-y-0.5">
                    <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {s.organization} · {s.sourceClassification}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                    {s.accessMethod === 'manual_only' ? 'Manual Curation' : s.accessMethod.toUpperCase()}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">{s.region}</td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px]">
                    {s.enabled ? (s.lastStatus || 'ready') : 'disabled'}
                    {typeof s.lastItemCount === 'number' && s.lastStatus === 'ok' && (
                      <span className="text-slate-400"> ({s.lastItemCount})</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-sm">
                    {s.lastError ? (
                      <span className="text-rose-600 dark:text-rose-400">{s.lastError}</span>
                    ) : (
                      s.statusNote
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

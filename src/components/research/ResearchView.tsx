import React, { useState, useMemo, useEffect } from 'react';
import {
  Microscope,
  LayoutGrid,
  List,
  Sparkles,
  Search,
  BookOpen,
  Filter,
  Plus,
} from 'lucide-react';
import { ResearchItem, ResearchCategory, ResearchStudyType } from '../../types';
import { dbService } from '../../services/dbService';
import { ResearchHeader } from './ResearchHeader';
import { ResearchCategoryPills } from './ResearchCategoryPills';
import { ResearchSearchFilterBar, ResearchFilterState } from './ResearchSearchFilterBar';
import { ResearchCard } from './ResearchCard';
import { ResearchDetailView } from './ResearchDetailView';
import { ResearchSubmitModal } from './ResearchSubmitModal';
import { CitationModal } from './CitationModal';
import { ShareResearchModal } from './ShareResearchModal';
import { LiveScientificStreamBanner } from './LiveScientificStreamBanner';
import { ResearchSynthesizerModal } from './ResearchSynthesizerModal';
import { ResearchIntelligenceWorkspace } from './ResearchIntelligenceWorkspace';
import { ResearchSyncService } from '../../services/researchSyncService';
import { KnowledgeIntelligenceClient } from '../../services/knowledgeIntelligenceClient';
import { fetchPublishedResearchPapersFromFirestore } from '../../firebase/firestoreService';
import type { ResearchPaperRecord } from '../../types/researchIntelligence';
import type { ResearchPaperDoc } from '../../types/firebasePhase1';
import { Globe2, RefreshCw } from 'lucide-react';
import { LiteratureCenterView } from '../literature/LiteratureCenterView';

function mapStudyTypeFromStrings(raw?: string): ResearchStudyType {
  const val = (raw || '').toLowerCase();
  if (val.includes('systematic review')) return 'Systematic Review';
  if (val.includes('meta-analysis')) return 'Meta-Analysis';
  if (val.includes('randomized controlled trial') || val.includes('clinical trial') || val.includes('clinical study')) {
    return 'Clinical Trial';
  }
  if (val.includes('review')) return 'Narrative Review';
  if (val.includes('case report') || val.includes('case study')) return 'Case Study';
  return 'Original Research';
}

function mapPipelinePaperToResearchItem(
  input: Partial<ResearchPaperRecord> | Partial<ResearchPaperDoc>
): ResearchItem | null {
  const p = input as Partial<ResearchPaperRecord> & Partial<ResearchPaperDoc> & Record<string, any>;
  if (p.publicationStatus && p.publicationStatus !== 'published') {
    return null;
  }
  if (
    p.verificationStatus === 'rejected' ||
    p.verificationStatus === 'unverified' ||
    p.verificationStatus === 'Unverified' ||
    p.sourceVerificationStatus === 'Unverified'
  ) {
    return null;
  }

  const id = p.paperId || p.id || (p.pmid ? `pubmed_${p.pmid}` : '');
  if (!id || !p.title) return null;

  const cat = ((p.categories && p.categories[0]) || p.researchArea || 'Pharmacology') as ResearchCategory;
  const studyType = mapStudyTypeFromStrings(p.evidenceType || (p.articleTypes && p.articleTypes[0]));

  const pmcId = p.pmcId && /^PMC\d+$/i.test(p.pmcId.trim()) ? p.pmcId.trim().toUpperCase() : undefined;
  const fullTextAvailability: ResearchItem['fullTextAvailability'] =
    p.fullTextAvailability === 'available' && (pmcId || p.fullTextUrl)
      ? 'available'
      : p.fullTextAvailability === 'restricted'
      ? 'restricted'
      : pmcId
      ? 'available'
      : 'unknown';
  const fullTextUrl =
    fullTextAvailability === 'available'
      ? p.fullTextUrl || (pmcId ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcId}/` : undefined)
      : undefined;

  const pubDate = p.publicationDate || (p.publicationYear ? `${p.publicationYear}-01-01` : '2026-01-01');
  const parsedYear =
    p.publicationYear ||
    (/^\d{4}/.test(pubDate) ? Number(pubDate.slice(0, 4)) : undefined);

  const aiObj: Record<string, any> | undefined =
    p.aiSummary && typeof p.aiSummary === 'object'
      ? (p.aiSummary as Record<string, any>)
      : (p.aiGeneratedSummary as Record<string, any> | undefined);

  const isVerified =
    p.sourceVerificationStatus === 'Verified' ||
    p.sourceVerificationStatus === 'Partially Verified' ||
    p.verificationStatus === 'Verified' ||
    p.verificationStatus === 'Partially Verified' ||
    p.verificationStatus === 'verified' ||
    Boolean(p.pmid);

  const tags = Array.from(
    new Set([
      ...(Array.isArray(p.keywords) ? p.keywords : []),
      ...(Array.isArray(p.meshTerms) ? p.meshTerms : []),
      ...(Array.isArray(p.categories) ? p.categories : []),
      ...(p.researchArea ? [p.researchArea] : []),
    ])
  ).filter(Boolean);

  return {
    id,
    title: p.title,
    authors: Array.isArray(p.authors) ? p.authors : [],
    abstract: p.abstract || p.summary || '',
    researchSummary: p.summary,
    keyFindings: Array.isArray(p.keyFindings) ? p.keyFindings : [],
    conclusion: p.aiGeneratedSummary?.clinicalOrScientificSignificance || p.researchImplications,
    whyItMatters:
      p.researchImplications ||
      p.aiGeneratedSummary?.clinicalOrScientificSignificance ||
      'Peer-reviewed biomedical publication indexed via PubMed / NCBI.',
    category: cat,
    researchType: studyType,
    publicationDate: pubDate,
    publicationYear: parsedYear,
    journal: p.journal || 'Peer-Reviewed Journal',
    doi: p.doi || undefined,
    pmid: p.pmid || undefined,
    pmcId,
    fullTextAvailability,
    fullTextUrl,
    meshTerms: Array.isArray(p.meshTerms) ? p.meshTerms : undefined,
    sourceUrl:
      p.sourceUrl ||
      p.sourceURL ||
      (p.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/` : undefined),
    tags,
    citationCount: p.citationCount,
    isOriginalRxScholar: false,
    isVerified,
    verifiedBy:
      (p.verificationDetails?.checkedSources || []).join(' + ') ||
      (p.pmid ? 'PubMed / NCBI E-utilities' : 'PubMed / Crossref'),
    verifiedAt: p.verificationDetails?.verifiedAt,
    views: p.viewsCount || 0,
    bookmarkCount: p.bookmarksCount || 0,
    isPublished: true,
    aiSummary: aiObj
      ? {
          simpleExplanation: aiObj.overview || aiObj.simpleExplanation || '',
          keyFindings: aiObj.keyResults || aiObj.keyFindings || p.keyFindings || [],
          importantPoints: aiObj.importantPoints || [aiObj.methodologySummary].filter(Boolean),
          limitations: aiObj.gapsAndLimitations || aiObj.limitations || [],
          practicalSignificance:
            aiObj.clinicalOrScientificSignificance || aiObj.practicalSignificance || '',
          model: p.summaryModel || aiObj.model,
          generatedAt: p.summaryGeneratedAt || aiObj.generatedAt,
        }
      : undefined,
  };
}

interface ResearchViewProps {
  research: ResearchItem[];
}

export const ResearchView: React.FC<ResearchViewProps> = ({ research: initialResearch }) => {
  const [hubMode, setHubMode] = useState<'literature-center' | 'classic'>('literature-center');
  const [researchList, setResearchList] = useState<ResearchItem[]>(initialResearch);
  const [activeResearch, setActiveResearch] = useState<ResearchItem | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showSynthesizerModal, setShowSynthesizerModal] = useState(false);
  const [showIntelligenceWorkspace, setShowIntelligenceWorkspace] = useState(false);
  const [citingItem, setCitingItem] = useState<ResearchItem | null>(null);
  const [sharingItem, setSharingItem] = useState<ResearchItem | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isLoadingMorePubMed, setIsLoadingMorePubMed] = useState(false);

  // Filter state
  const [filters, setFilters] = useState<ResearchFilterState>({
    searchQuery: '',
    searchField: 'all',
    category: 'all',
    studyType: 'all',
    publicationYear: 'all',
    journal: 'all',
    sortBy: 'recent',
    onlyVerified: false,
    onlyAiSummarized: false,
  });

  // Sync prop changes and merge published v2 papers
  useEffect(() => {
    let cancelled = false;
    setResearchList(initialResearch);

    Promise.allSettled([
      KnowledgeIntelligenceClient.getPublicPapers({ pageSize: 50 }),
      fetchPublishedResearchPapersFromFirestore(25),
    ]).then(([apiRes, fsRes]) => {
      if (cancelled) return;
      const incoming: ResearchItem[] = [];
      if (apiRes.status === 'fulfilled' && apiRes.value?.items) {
        apiRes.value.items.forEach((p) => {
          const mapped = mapPipelinePaperToResearchItem(p);
          if (mapped) incoming.push(mapped);
        });
      }
      if (fsRes.status === 'fulfilled' && Array.isArray(fsRes.value)) {
        fsRes.value.forEach((p) => {
          const mapped = mapPipelinePaperToResearchItem(p);
          if (mapped) incoming.push(mapped);
        });
      }
      if (incoming.length > 0) {
        setResearchList((prev) => {
          const seenIds = new Set(prev.map((x) => x.id));
          const seenPmids = new Set(prev.map((x) => x.pmid).filter(Boolean));
          const seenDois = new Set(prev.map((x) => x.doi?.toLowerCase()).filter(Boolean));
          const unique: ResearchItem[] = [];
          for (const item of incoming) {
            const doiKey = item.doi?.toLowerCase();
            if (seenIds.has(item.id)) continue;
            if (item.pmid && seenPmids.has(item.pmid)) continue;
            if (doiKey && seenDois.has(doiKey)) continue;
            seenIds.add(item.id);
            if (item.pmid) seenPmids.add(item.pmid);
            if (doiKey) seenDois.add(doiKey);
            unique.push(item);
          }
          return [...unique, ...prev];
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [initialResearch]);

  // Extract unique journal list
  const availableJournals = useMemo(() => {
    const set = new Set<string>();
    researchList.forEach((r) => {
      if (r.journal) set.add(r.journal);
    });
    return Array.from(set).sort();
  }, [researchList]);

  // Filter and sort items
  const filteredAndSortedResearch = useMemo(() => {
    const query = filters.searchQuery.toLowerCase().trim();

    return researchList
      .filter((item) => {
        // Category filter
        if (filters.category !== 'all') {
          const matchCat =
            item.category?.toLowerCase() === filters.category.toLowerCase() ||
            item.tags?.some((t) => t.toLowerCase() === filters.category.toLowerCase()) ||
            item.subjectId?.toLowerCase() === filters.category.toLowerCase();
          if (!matchCat) return false;
        }

        // Study type filter
        if (filters.studyType !== 'all') {
          if (item.researchType !== filters.studyType) return false;
        }

        // Publication year filter
        if (filters.publicationYear !== 'all') {
          const itemYear = (item.publicationYear || (item.publicationDate ? new Date(item.publicationDate).getFullYear() : 2026)).toString();
          if (itemYear !== filters.publicationYear) return false;
        }

        // Journal filter
        if (filters.journal !== 'all') {
          if (item.journal !== filters.journal) return false;
        }

        // Verified filter
        if (filters.onlyVerified && !item.isVerified) {
          return false;
        }

        // AI Summarized filter
        if (filters.onlyAiSummarized && !item.aiSummary) {
          return false;
        }

        // Search query filter
        if (query) {
          switch (filters.searchField) {
            case 'title':
              return item.title.toLowerCase().includes(query);
            case 'keyword':
            case 'topic':
              return item.tags?.some((t) => t.toLowerCase().includes(query));
            case 'author':
              return (
                item.authors?.some((a) => a.toLowerCase().includes(query)) ||
                item.authorAffiliations?.some((aff) => aff.toLowerCase().includes(query))
              );
            case 'journal':
              return item.journal?.toLowerCase().includes(query);
            case 'doi':
              return (
                Boolean(item.doi?.toLowerCase().includes(query)) ||
                Boolean(item.pmid?.toLowerCase().includes(query))
              );
            case 'subject':
              return (
                item.category?.toLowerCase().includes(query) ||
                item.subjectId?.toLowerCase().includes(query)
              );
            case 'year':
              return (
                (item.publicationYear?.toString() || '').includes(query) ||
                (item.publicationDate || '').includes(query)
              );
            case 'all':
            default:
              return (
                item.title.toLowerCase().includes(query) ||
                item.abstract.toLowerCase().includes(query) ||
                item.journal.toLowerCase().includes(query) ||
                item.authors?.some((a) => a.toLowerCase().includes(query)) ||
                item.tags?.some((t) => t.toLowerCase().includes(query)) ||
                item.meshTerms?.some((m) => m.toLowerCase().includes(query)) ||
                item.doi?.toLowerCase().includes(query) ||
                item.pmid?.toLowerCase().includes(query) ||
                item.category?.toLowerCase().includes(query) ||
                (item.whyItMatters || '').toLowerCase().includes(query)
              );
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'views') {
          return (b.views || 0) - (a.views || 0);
        }
        if (filters.sortBy === 'citations') {
          return (b.citationCount || 0) - (a.citationCount || 0);
        }
        if (filters.sortBy === 'title') {
          return a.title.localeCompare(b.title);
        }
        // Default: recent
        return new Date(b.publicationDate || '2026-01-01').getTime() - new Date(a.publicationDate || '2026-01-01').getTime();
      });
  }, [researchList, filters]);

  const handleSelectResearch = (item: ResearchItem) => {
    setActiveResearch(item);
    // Increment view count in service
    dbService.incrementResearchViews(item.id).catch(() => {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (cat: string) => {
    setFilters((prev) => ({ ...prev, category: cat }));
  };

  const handleScrollToCategories = () => {
    const el = document.getElementById('research-categories-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleNewResearchAdded = (newItems: ResearchItem[]) => {
    setResearchList((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const additions = newItems.filter((item) => !existingIds.has(item.id));
      return [...additions, ...prev];
    });
  };

  const handleLoadMorePubMed = async () => {
    setIsLoadingMorePubMed(true);
    try {
      const activeCat = filters.category !== 'all' ? filters.category : undefined;
      const query = filters.searchQuery.trim() || 'pharmacology drug delivery nanomedicine clinical trials 2026';
      const items = await ResearchSyncService.searchPubMed(query, 10, activeCat);
      if (items.length > 0) {
        handleNewResearchAdded(items);
      }
    } catch (e) {
      console.warn('Infinite load error:', e);
    } finally {
      setIsLoadingMorePubMed(false);
    }
  };

  // ----------------------------------------------------
  // FULL DETAIL VIEW
  // ----------------------------------------------------
  if (activeResearch) {
    return (
      <ResearchDetailView
        research={activeResearch}
        allResearch={researchList}
        onBack={() => setActiveResearch(null)}
        onSelectRelated={(related) => handleSelectResearch(related)}
      />
    );
  }

  if (hubMode === 'literature-center' && !activeResearch) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
            <button
              type="button"
              onClick={() => setHubMode('literature-center')}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
            >
              Literature &amp; Paper Center
            </button>
            <button
              type="button"
              onClick={() => setHubMode('classic')}
              className="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
            >
              Classic Research Feed
            </button>
          </div>
        </div>
        <LiteratureCenterView />
      </div>
    );
  }

  // ----------------------------------------------------
  // MAIN RESEARCH HUB DISCOVERY VIEW
  // ----------------------------------------------------
  return (
    <div className="space-y-6 pb-20 animate-fade-in" id="research-hub-root">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
          <button
            type="button"
            onClick={() => setHubMode('literature-center')}
            className="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
          >
            Literature &amp; Paper Center
          </button>
          <button
            type="button"
            onClick={() => setHubMode('classic')}
            className="px-3 py-1.5 rounded-lg bg-purple-600 text-white font-semibold cursor-pointer"
          >
            Classic Research Feed
          </button>
        </div>
      </div>

      {/* 1. Header Banner & Stats */}
      <ResearchHeader
        totalPapers={researchList.length}
        filteredCount={filteredAndSortedResearch.length}
        onSubmitClick={() => setShowSubmitModal(true)}
        onBrowseCategoriesClick={handleScrollToCategories}
      />

      {/* 1b. Real-Time Scientific Stream & Global PubMed Discovery Banner */}
      <LiveScientificStreamBanner
        onNewResearchAdded={handleNewResearchAdded}
        onOpenSynthesizer={() => setShowSynthesizerModal(true)}
        totalPapers={researchList.length}
      />

      {/* 2. 16 Research Categories Horizontal Carousel / Grid */}
      <ResearchCategoryPills
        selectedCategory={filters.category}
        onSelectCategory={handleSelectCategory}
        researchItems={researchList}
      />

      {/* 3. Search & Filter Bar */}
      <ResearchSearchFilterBar
        filters={filters}
        onFilterChange={setFilters}
        availableJournals={availableJournals}
        totalResults={filteredAndSortedResearch.length}
      />

      {/* 4. Controls Bar: View Mode Switcher + Intelligence Workspace Trigger + Count */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing <strong className="text-slate-800 dark:text-slate-200">{filteredAndSortedResearch.length}</strong> of{' '}
          {researchList.length} research publications
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowIntelligenceWorkspace(true)}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Literature Review, Gaps &amp; Comparison</span>
          </button>

          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-2xs">
            <button
              onClick={() => setViewMode('grid')}
              title="Grid View"
              className={`p-1.5 rounded-lg text-xs transition ${
                viewMode === 'grid'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              title="List View"
              className={`p-1.5 rounded-lg text-xs transition ${
                viewMode === 'list'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. Results Grid / List */}
      {filteredAndSortedResearch.length > 0 ? (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
              : 'flex flex-col space-y-4'
          }
        >
          {filteredAndSortedResearch.map((item) => (
            <ResearchCard
              key={item.id}
              item={item}
              onSelect={handleSelectResearch}
              onCiteClick={(res) => setCitingItem(res)}
              onShareClick={(res) => setSharingItem(res)}
            />
          ))}
        </div>
      ) : null}

      {/* 6. Infinite Discovery / Load More Studies from Global Repositories */}
      <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="space-y-0.5 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Globe2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span>Infinite Peer-Reviewed Discovery Engine</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Continuously fetch newly indexed studies from PubMed, Europe PMC, and NIH repositories on any pharmaceutical discipline.
          </p>
        </div>

        <button
          onClick={handleLoadMorePubMed}
          disabled={isLoadingMorePubMed}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white text-xs font-bold transition shadow-xs disabled:opacity-50 shrink-0"
        >
          {isLoadingMorePubMed ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Querying Global Repositories...</span>
            </>
          ) : (
            <>
              <Globe2 className="w-3.5 h-3.5" />
              <span>Fetch Next 10+ Studies from PubMed</span>
            </>
          )}
        </button>
      </div>

      {filteredAndSortedResearch.length === 0 && (
        /* Empty State */
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No matching research papers found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Try adjusting your search keywords, clearing selected category filters, or selecting a broader year range.
            </p>
          </div>
          <button
            onClick={() =>
              setFilters({
                searchQuery: '',
                searchField: 'all',
                category: 'all',
                studyType: 'all',
                publicationYear: 'all',
                journal: 'all',
                sortBy: 'recent',
                onlyVerified: false,
                onlyAiSummarized: false,
              })
            }
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
          >
            Clear All Filters
          </button>
        </div>
      )}

      {/* Citation Modal */}
      {citingItem && (
        <CitationModal research={citingItem} onClose={() => setCitingItem(null)} />
      )}

      {/* Share Modal */}
      {sharingItem && (
        <ShareResearchModal research={sharingItem} onClose={() => setSharingItem(null)} />
      )}

      {/* Submission Modal */}
      {showSubmitModal && (
        <ResearchSubmitModal
          onClose={() => setShowSubmitModal(false)}
          onSubmitted={async () => {
            const updated = await dbService.getResearch();
            setResearchList(updated);
          }}
        />
      )}

      {/* AI Research Synthesizer Modal */}
      {showSynthesizerModal && (
        <ResearchSynthesizerModal
          onClose={() => setShowSynthesizerModal(false)}
          onSynthesized={(newStudy) => {
            handleNewResearchAdded([newStudy]);
            handleSelectResearch(newStudy);
          }}
        />
      )}

      {/* Phase 3 Multi-Paper Research Intelligence Workspace */}
      {showIntelligenceWorkspace && (
        <ResearchIntelligenceWorkspace
          papers={researchList}
          onClose={() => setShowIntelligenceWorkspace(false)}
        />
      )}
    </div>
  );
};

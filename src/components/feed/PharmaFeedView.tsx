import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  SlidersHorizontal,
  Flame,
  AlertCircle,
  BookOpen,
  FileText,
  Briefcase,
  Calendar,
  HelpCircle,
  Pill,
  Heart,
  Share2,
  Bookmark,
  ChevronRight,
  ShieldCheck,
  Search,
  BellPlus,
  BellOff,
  Check,
  X,
} from 'lucide-react';
import {
  FeedItem,
  UserFeedPreferences,
  UserProfile,
} from '../../types';
import { INITIAL_PHARMA_FEED_ITEMS } from '../../data/pharmaFeedData';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { KnowledgeIntelligenceClient } from '../../services/knowledgeIntelligenceClient';
import {
  subscribeToResearchTopic,
  unsubscribeFromResearchTopic,
} from '../../firebase/firestoreService';
import type {
  ResearchDisciplineFilter,
  ResearchPaperRecord,
} from '../../types/researchIntelligence';

interface PharmaFeedViewProps {
  currentUser?: UserProfile | null;
  onNavigateToTab?: (tab: string, targetId?: string) => void;
}

const DISCIPLINE_FILTERS: ResearchDisciplineFilter[] = [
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

function mapPublishedPaperToFeedItem(paper: ResearchPaperRecord): FeedItem & {
  _disciplines?: string[];
  _verificationStatus?: string;
  _doi?: string;
  _pmid?: string;
  _sourceUrl?: string;
} {
  return {
    id: `pub-${paper.paperId}`,
    type: 'paper',
    title: paper.title,
    summary: paper.summary || paper.abstract?.slice(0, 260) || 'Peer-reviewed scientific publication.',
    subjectId: paper.categories?.[0] || 'Pharmacology',
    timestamp: paper.indexedAt || paper.publicationDate
      ? new Date(paper.indexedAt || paper.publicationDate).toLocaleDateString()
      : String(paper.publicationYear || 2026),
    authorOrSource: `${paper.journal || 'Peer-Reviewed Journal'} (${paper.publicationYear || 2026})`,
    tags: [...(paper.categories || []), ...(paper.keywords || [])].slice(0, 6),
    likes: paper.bookmarksCount || 0,
    views: paper.viewsCount || 0,
    targetId: paper.paperId,
    targetTab: 'research',
    isTrending: (paper.citationCount || 0) >= 10,
    isUrgentAlert: Boolean(paper.clinicalSafetyFlag),
    _disciplines: paper.categories || [],
    _verificationStatus: paper.sourceVerificationStatus,
    _doi: paper.doi,
    _pmid: paper.pmid,
    _sourceUrl: paper.sourceUrl,
  };
}

export const PharmaFeedView: React.FC<PharmaFeedViewProps> = ({
  currentUser,
  onNavigateToTab,
}) => {
  const [feedItems, setFeedItems] = useState<FeedItem[]>(INITIAL_PHARMA_FEED_ITEMS);
  const [publishedPapersMap, setPublishedPapersMap] = useState<Record<string, ResearchPaperRecord>>({});
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [activeDiscipline, setActiveDiscipline] = useState<ResearchDisciplineFilter>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [customizerModalOpen, setCustomizerModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // User Preferences
  const [preferences, setPreferences] = useState<UserFeedPreferences>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_feed_prefs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      selectedSubjects: ['pharmacology', 'pharmaceutics', 'medicinal-chemistry', 'pharmacovigilance'],
      followedTopics: ['Beta-Lactams', 'GLP-1 Agonists', 'HPLC SST', 'Schedule M'],
      savedItemIds: [],
      hiddenItemIds: [],
      notifyOnNewPapers: true,
      notifyOnRegulatoryAlerts: true,
      notifyOnEvents: true,
      notifyOnJobs: true,
      profilePrivacy: 'public',
    };
  });

  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>(preferences.savedItemIds || []);

  useEffect(() => {
    let cancelled = false;
    KnowledgeIntelligenceClient.getPublicPapers({ pageSize: 40 })
      .then(({ items }) => {
        if (cancelled || !items || items.length === 0) return;
        const map: Record<string, ResearchPaperRecord> = {};
        const converted = items.map((p) => {
          map[`pub-${p.paperId}`] = p;
          return mapPublishedPaperToFeedItem(p);
        });
        setPublishedPapersMap(map);
        setFeedItems((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const fresh = converted.filter((c) => !existingIds.has(c.id));
          return [...fresh, ...prev];
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const persistPreferences = (next: UserFeedPreferences) => {
    setPreferences(next);
    try {
      localStorage.setItem('rxscholar_feed_prefs', JSON.stringify(next));
    } catch {}
  };

  const toggleFollowTopic = async (topicName: string) => {
    const clean = topicName.trim();
    if (!clean) return;
    const isFollowed = preferences.followedTopics.includes(clean);
    const updatedTopics = isFollowed
      ? preferences.followedTopics.filter((t) => t !== clean)
      : [...preferences.followedTopics, clean];

    persistPreferences({ ...preferences, followedTopics: updatedTopics });
    try {
      if (isFollowed) {
        await unsubscribeFromResearchTopic(clean);
      } else {
        await subscribeToResearchTopic(clean, activeDiscipline);
      }
    } catch {}
  };

  const toggleLike = (id: string) => {
    const already = likedIds.includes(id);
    setLikedIds((prev) => (already ? prev.filter((i) => i !== id) : [...prev, id]));
    setFeedItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, likes: already ? item.likes - 1 : item.likes + 1 } : item
      )
    );
  };

  const toggleSave = (id: string, targetId?: string) => {
    const already = savedIds.includes(id);
    const nextSaved = already ? savedIds.filter((i) => i !== id) : [...savedIds, id];
    setSavedIds(nextSaved);
    persistPreferences({ ...preferences, savedItemIds: nextSaved });
    if (!already && targetId && id.startsWith('pub-')) {
      KnowledgeIntelligenceClient.recordPublicPaperInteraction(targetId, 'bookmark');
    }
  };

  const handleShare = async (item: FeedItem) => {
    const pub = publishedPapersMap[item.id];
    const url = pub?.doi
      ? `https://doi.org/${pub.doi}`
      : pub?.sourceUrl || window.location.href;
    const text = `${item.title} — ${item.authorOrSource} (${url})`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopiedId(item.id);
        setTimeout(() => setCopiedId(null), 2500);
      }
    } catch {}
  };

  const filterOptions = [
    'All',
    'regulatory-alert',
    'paper',
    'note',
    'career',
    'event',
    'mcq',
    'medicine',
  ];

  const filteredFeed = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return feedItems.filter((item: any) => {
      if (preferences.hiddenItemIds.includes(item.id)) return false;
      if (activeFilter !== 'All' && item.type !== activeFilter) return false;
      if (activeDiscipline !== 'All') {
        const discLower = activeDiscipline.toLowerCase();
        const matchesDisc =
          item._disciplines?.some((d: string) => d.toLowerCase() === discLower) ||
          item.subjectId?.toLowerCase().includes(discLower) ||
          item.tags?.some((t: string) => t.toLowerCase().includes(discLower));
        if (!matchesDisc) return false;
      }
      if (q) {
        const matchesSearch =
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.authorOrSource.toLowerCase().includes(q) ||
          item.tags?.some((t: string) => t.toLowerCase().includes(q));
        if (!matchesSearch) return false;
      }
      return true;
    });
  }, [feedItems, activeFilter, activeDiscipline, searchTerm, preferences]);

  const getItemIcon = (type: string) => {
    switch (type) {
      case 'regulatory-alert':
        return <AlertCircle className="w-4 h-4 text-rose-500" />;
      case 'paper':
        return <FileText className="w-4 h-4 text-emerald-600" />;
      case 'note':
        return <BookOpen className="w-4 h-4 text-blue-600" />;
      case 'career':
        return <Briefcase className="w-4 h-4 text-indigo-600" />;
      case 'event':
        return <Calendar className="w-4 h-4 text-purple-600" />;
      case 'mcq':
        return <HelpCircle className="w-4 h-4 text-amber-500" />;
      case 'medicine':
        return <Pill className="w-4 h-4 text-teal-600" />;
      default:
        return <Sparkles className="w-4 h-4 text-slate-500" />;
    }
  };

  const getItemBadge = (type: string) => {
    switch (type) {
      case 'regulatory-alert':
        return 'Regulatory Safety Alert';
      case 'paper':
        return 'Peer-Reviewed Research';
      case 'note':
        return 'Study Dossier';
      case 'career':
        return 'Career Vacancy';
      case 'event':
        return 'Conference & Webinar';
      case 'mcq':
        return 'Daily MCQ Challenge';
      case 'medicine':
        return 'Clinical Monograph';
      default:
        return 'Article';
    }
  };

  return (
    <div id="pharma-personalized-feed-container" className="space-y-5 max-w-4xl mx-auto pb-12">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500 fill-amber-500" />
            Personalized Pharma Stream
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Verified peer-reviewed literature, curated study notes, and regulatory alerts aligned to your followed topics.
          </p>
        </div>

        <button
          onClick={() => setCustomizerModalOpen(true)}
          className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Customize Topics ({preferences.followedTopics.length})
        </button>
      </div>

      {/* Search & 12 Discipline Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search research stream by drug, mechanism, biomarker, or journal..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {DISCIPLINE_FILTERS.map((disc) => (
            <button
              key={disc}
              type="button"
              onClick={() => setActiveDiscipline(disc)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeDiscipline === disc
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {disc}
            </button>
          ))}
        </div>
      </div>

      {/* Feed Type Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {filterOptions.map((opt) => (
          <button
            key={opt}
            onClick={() => setActiveFilter(opt)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap capitalize cursor-pointer ${
              activeFilter === opt
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            {opt === 'All' ? 'All Updates' : opt.replace('-', ' ')}
          </button>
        ))}
      </div>

      {/* Feed Stream */}
      <div className="space-y-4">
        {filteredFeed.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No feed items match the active discipline or search criteria.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('All');
                setActiveDiscipline('All');
                setSearchTerm('');
              }}
              className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              Reset Feed Filters
            </button>
          </div>
        ) : (
          filteredFeed.map((item: any) => {
            const isLiked = likedIds.includes(item.id);
            const isSaved = savedIds.includes(item.id);
            const primaryTopic = item.tags?.[0] || item.subjectId || '';
            const isFollowingTopic = primaryTopic ? preferences.followedTopics.includes(primaryTopic) : false;

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border p-5 sm:p-6 shadow-sm transition-all ${
                  item.isUrgentAlert
                    ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Meta Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="p-1 rounded-md bg-slate-100 dark:bg-slate-800">
                        {getItemIcon(item.type)}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {getItemBadge(item.type)}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 font-mono tabular-nums">{item.timestamp}</span>
                      {item._verificationStatus && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {item._verificationStatus}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {item.isTrending && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                          <Flame className="w-3 h-3 fill-current" /> High Citation
                        </span>
                      )}
                      {item.isUrgentAlert && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                          <AlertCircle className="w-3 h-3" /> Safety Review
                        </span>
                      )}
                      {primaryTopic && (
                        <button
                          type="button"
                          onClick={() => toggleFollowTopic(primaryTopic)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                            isFollowingTopic
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {isFollowingTopic ? (
                            <>
                              <BellOff className="w-3 h-3" /> Following {primaryTopic}
                            </>
                          ) : (
                            <>
                              <BellPlus className="w-3 h-3" /> Follow {primaryTopic}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title & Summary */}
                  <div>
                    <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <div className="text-xs font-semibold text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                      <span>Source: {item.authorOrSource}</span>
                      {item._doi && <span className="font-mono text-[11px]">· doi:{item._doi}</span>}
                      {item._pmid && <span className="font-mono text-[11px]">· PMID:{item._pmid}</span>}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] text-slate-500">
                    {item.tags.map((tag: string) => (
                      <span key={tag} className="font-medium">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action Controls */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => toggleLike(item.id)}
                      className={`flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isLiked ? 'text-rose-600' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span className="font-mono tabular-nums">{item.likes}</span>
                    </button>

                    <button
                      onClick={() => toggleSave(item.id, item.targetId)}
                      className={`flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isSaved ? 'text-teal-600' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      <span>{isSaved ? 'Bookmarked' : 'Bookmark'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShare(item)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span className="text-emerald-700">Citation Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4" />
                          <span>Share</span>
                        </>
                      )}
                    </button>
                  </div>

                  {item.targetTab && (
                    <button
                      onClick={() => {
                        if (item.id.startsWith('pub-') && item.targetId) {
                          KnowledgeIntelligenceClient.recordPublicPaperInteraction(item.targetId, 'view');
                        }
                        onNavigateToTab?.(item.targetTab!, item.targetId);
                      }}
                      className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Explore Full View <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Feed Topic Customizer Modal */}
      {customizerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-teal-600" />
                Customize Feed Preferences & Followed Topics
              </h3>
              <button onClick={() => setCustomizerModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold block mb-2">Favorite Disciplines:</label>
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECT_CATEGORIES.map((cat) => {
                    const isSelected = preferences.selectedSubjects.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        onClick={() => {
                          const updated = isSelected
                            ? preferences.selectedSubjects.filter((s) => s !== cat.id)
                            : [...preferences.selectedSubjects, cat.id];
                          persistPreferences({ ...preferences, selectedSubjects: updated });
                        }}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-all border cursor-pointer ${
                          isSelected
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-2">Followed Research Topics (Active Alerts):</label>
                <div className="flex flex-wrap gap-1.5">
                  {preferences.followedTopics.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleFollowTopic(topic)}
                      className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <span>{topic}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setCustomizerModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Apply Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


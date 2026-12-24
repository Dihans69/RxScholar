import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  BookOpen,
  Search,
  Bookmark,
  ThumbsUp,
  Clock,
  User,
  Share2,
  Printer,
  ChevronLeft,
  Sparkles,
  Tag,
  CheckCircle2,
  Layers,
  ArrowRight,
  Download,
  Filter,
  GraduationCap,
  Calendar,
  Eye,
  Check,
  FileText,
  SlidersHorizontal,
  ExternalLink,
  BookMarked,
  Award,
  Atom,
  Microscope,
  DownloadCloud,
  RefreshCw,
} from 'lucide-react';
import { NoteItem, SubjectId, CourseType, SemesterType, ContentDepthLevel } from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { useAuth } from '../../context/AuthContext';
import { DbService } from '../../services/dbService';
import { PharmacyNotesGeneratorDashboard } from '../pharmacy-notes/PharmacyNotesGeneratorDashboard';
import { exportNoteToFormattedPdf } from '../../utils/notesPdfExporter';
import { systemControlService } from '../../services/systemControlService';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';
import { StudyContentGeneratorModal } from '../common/StudyContentGeneratorModal';
import {
  OfflineCacheService,
  OFFLINE_CACHE_UPDATED_EVENT,
} from '../../services/offlineCacheService';

interface NotesViewProps {
  notes: NoteItem[];
  selectedSubjectId: string | null;
  onSelectSubject: (subId: string | null) => void;
  activeNote: NoteItem | null;
  setActiveNote: (note: NoteItem | null) => void;
  initialMode?: 'directory' | 'ai-generator';
  onOpenResearchAcademy?: (topic: string) => void;
  onOpenCompoundDb?: (compoundName: string) => void;
}

const COURSES: CourseType[] = ['B.Pharm', 'M.Pharm', 'Pharm.D', 'D.Pharm'];
const SEMESTERS: SemesterType[] = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
  'Year 1',
  'Year 2',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  selectedSubjectId,
  onSelectSubject,
  activeNote,
  setActiveNote,
  initialMode = 'directory',
  onOpenResearchAcademy,
  onOpenCompoundDb,
}) => {
  const { toggleBookmark, isBookmarked, user } = useAuth();
  const [viewMode, setViewMode] = useState<'directory' | 'ai-generator'>(initialMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'views' | 'bookmarks' | 'upvotes'>('latest');
  const [upvotedNotes, setUpvotedNotes] = useState<Record<string, boolean>>({});
  const [shareCopied, setShareCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [contentDepth, setContentDepth] = useState<ContentDepthLevel>('detailed');
  const [readingProgress, setReadingProgress] = useState<number>(0);
  const [isCachingOffline, setIsCachingOffline] = useState<boolean>(false);
  const [isNoteCachedOffline, setIsNoteCachedOffline] = useState<boolean>(false);
  const [noteCachedAt, setNoteCachedAt] = useState<string | null>(null);
  const [cacheJustCompleted, setCacheJustCompleted] = useState<boolean>(false);
  const [showStudyStudioModal, setShowStudyStudioModal] = useState(false);
  const noteReaderRef = useRef<HTMLDivElement | null>(null);
  const noteArticleRef = useRef<HTMLDivElement | null>(null);
  const [allowPdfExport, setAllowPdfExport] = useState<boolean>(
    systemControlService.getSettings().uiControls?.allowStudentNotesPdfExport ?? true
  );

  useEffect(() => {
    return systemControlService.subscribe((s) => {
      setAllowPdfExport(s.uiControls?.allowStudentNotesPdfExport ?? true);
    });
  }, []);

  useEffect(() => {
    const syncOfflineStatus = () => {
      if (!activeNote) {
        setIsNoteCachedOffline(false);
        setNoteCachedAt(null);
        return;
      }
      setIsNoteCachedOffline(OfflineCacheService.isNoteCached(activeNote.id));
      setNoteCachedAt(OfflineCacheService.getNoteCachedAt(activeNote.id));
    };

    syncOfflineStatus();
    setCacheJustCompleted(false);
    window.addEventListener(OFFLINE_CACHE_UPDATED_EVENT, syncOfflineStatus);
    return () => {
      window.removeEventListener(OFFLINE_CACHE_UPDATED_EVENT, syncOfflineStatus);
    };
  }, [activeNote?.id]);

  const findScrollParent = useCallback((el: HTMLElement | null): HTMLElement | null => {
    let current = el?.parentElement || null;
    while (current) {
      const style = window.getComputedStyle(current);
      if (/(auto|scroll)/.test(style.overflowY)) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }, []);

  useEffect(() => {
    if (!activeNote) {
      setReadingProgress(0);
      return;
    }

    const scrollContainer = findScrollParent(noteReaderRef.current);

    const calculateProgress = () => {
      const targetEl = noteArticleRef.current || noteReaderRef.current;
      if (!targetEl) {
        setReadingProgress(0);
        return;
      }

      if (scrollContainer) {
        const containerRect = scrollContainer.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const scrollTop = scrollContainer.scrollTop;
        const clientHeight = scrollContainer.clientHeight;
        const scrollHeight = scrollContainer.scrollHeight;

        if (scrollTop <= 2) {
          setReadingProgress(0);
          return;
        }

        if (scrollTop + clientHeight >= scrollHeight - 4) {
          setReadingProgress(100);
          return;
        }

        const targetTopInScroll = targetRect.top - containerRect.top + scrollTop;
        const targetBottomInScroll = targetTopInScroll + targetEl.offsetHeight;
        const startScroll = Math.max(0, targetTopInScroll - 24);
        const endScroll = Math.max(startScroll + 1, targetBottomInScroll - clientHeight);
        const pct = ((scrollTop - startScroll) / (endScroll - startScroll)) * 100;
        setReadingProgress(Math.min(100, Math.max(0, pct)));
      } else {
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const clientHeight = window.innerHeight || document.documentElement.clientHeight;
        const scrollHeight = document.documentElement.scrollHeight;

        if (scrollTop <= 2) {
          setReadingProgress(0);
          return;
        }

        if (scrollTop + clientHeight >= scrollHeight - 4) {
          setReadingProgress(100);
          return;
        }

        const targetRect = targetEl.getBoundingClientRect();
        const targetTopInDoc = targetRect.top + scrollTop;
        const targetBottomInDoc = targetTopInDoc + targetEl.offsetHeight;
        const startScroll = Math.max(0, targetTopInDoc - 24);
        const endScroll = Math.max(startScroll + 1, targetBottomInDoc - clientHeight);
        const pct = ((scrollTop - startScroll) / (endScroll - startScroll)) * 100;
        setReadingProgress(Math.min(100, Math.max(0, pct)));
      }
    };

    const rafId = window.requestAnimationFrame(calculateProgress);

    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', calculateProgress, { passive: true });
    }
    window.addEventListener('scroll', calculateProgress, { passive: true });
    window.addEventListener('resize', calculateProgress);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (scrollContainer) {
        scrollContainer.removeEventListener('scroll', calculateProgress);
      }
      window.removeEventListener('scroll', calculateProgress);
      window.removeEventListener('resize', calculateProgress);
    };
  }, [activeNote?.id, contentDepth, findScrollParent]);

  // Available topics for active subject
  const availableTopics = useMemo(() => {
    if (!selectedSubjectId || selectedSubjectId === 'all') {
      const allTopics = new Set<string>();
      notes.forEach((n) => {
        if (n.topic) allTopics.add(n.topic);
      });
      return Array.from(allTopics);
    }
    const cat = SUBJECT_CATEGORIES.find((c) => c.id === selectedSubjectId);
    if (cat && cat.topics) return cat.topics;
    const matched = new Set<string>();
    notes.filter((n) => n.subjectId === selectedSubjectId).forEach((n) => matched.add(n.topic));
    return Array.from(matched);
  }, [selectedSubjectId, notes]);

  // Filter and sort notes
  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        // Show published only, unless admin/faculty
        const isStaff = user?.role === 'admin' || user?.role === 'faculty';
        if (n.isPublished === false && !isStaff) return false;

        const matchesSubject =
          !selectedSubjectId || selectedSubjectId === 'all'
            ? true
            : n.subjectId === selectedSubjectId;
        const matchesCourse =
          selectedCourse === 'all' ? true : n.course === selectedCourse;
        const matchesSemester =
          selectedSemester === 'all' ? true : n.semester === selectedSemester;
        const matchesTopic =
          selectedTopic === 'all' ? true : n.topic?.toLowerCase() === selectedTopic.toLowerCase();

        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          n.title.toLowerCase().includes(q) ||
          (n.shortDescription && n.shortDescription.toLowerCase().includes(q)) ||
          n.summary.toLowerCase().includes(q) ||
          n.topic.toLowerCase().includes(q) ||
          n.author.name.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q));

        return matchesSubject && matchesCourse && matchesSemester && matchesTopic && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'views') return (b.views || 0) - (a.views || 0);
        if (sortBy === 'bookmarks') return (b.bookmarkCount || 0) - (a.bookmarkCount || 0);
        if (sortBy === 'upvotes') return (b.upvotes || 0) - (a.upvotes || 0);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [notes, selectedSubjectId, selectedCourse, selectedSemester, selectedTopic, searchQuery, sortBy, user]);

  const handleUpvote = async (noteId: string) => {
    if (upvotedNotes[noteId]) return;
    const newCount = await DbService.upvoteNote(noteId);
    setUpvotedNotes((prev) => ({ ...prev, [noteId]: true }));
    if (activeNote && activeNote.id === noteId) {
      setActiveNote({ ...activeNote, upvotes: newCount });
    }
  };

  const handleOpenNote = (note: NoteItem) => {
    setActiveNote(note);
    setReadingProgress(0);
    const scrollContainer = findScrollParent(noteReaderRef.current);
    if (scrollContainer) {
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    DbService.incrementNoteViews(note.id);
  };

  const handleShare = async (note: NoteItem) => {
    const shareUrl = `${window.location.origin}/#note-${note.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: note.title,
          text: `Read "${note.title}" on RxScholar: Pharmacy Education Platform`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2500);
  };

  const handleDownloadPdf = (note: NoteItem) => {
    setDownloadingPdf(true);
    try {
      const category = SUBJECT_CATEGORIES.find((c) => c.id === note.subjectId);
      exportNoteToFormattedPdf(note, category?.name);
    } catch (err) {
      console.error('Failed to export formatted PDF:', err);
      // Fallback
      window.print();
    } finally {
      setTimeout(() => setDownloadingPdf(false), 500);
    }
  };

  const handleForceCacheNote = async (note: NoteItem) => {
    if (isCachingOffline) return;
    setIsCachingOffline(true);
    try {
      const { cachedAt } = await OfflineCacheService.cacheSingleNote(note);
      setIsNoteCachedOffline(true);
      setNoteCachedAt(cachedAt);
      setCacheJustCompleted(true);
      setTimeout(() => setCacheJustCompleted(false), 2500);
    } finally {
      setIsCachingOffline(false);
    }
  };

  // ----------------------------------------------------
  // NOTE DETAILS VIEW
  // ----------------------------------------------------
  if (activeNote) {
    const bookmarked = isBookmarked(activeNote.id);
    const category = SUBJECT_CATEGORIES.find((c) => c.id === activeNote.subjectId);
    const relatedNotes = notes
      .filter((n) => n.id !== activeNote.id && n.subjectId === activeNote.subjectId)
      .slice(0, 3);

    const roundedProgress = Math.round(readingProgress);
    const totalMinutes = activeNote.readingTimeMinutes || 5;
    const remainingMinutes = Math.max(0, Math.ceil(totalMinutes * (1 - readingProgress / 100)));

    return (
      <div ref={noteReaderRef} className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-16">
        {/* Sticky Scroll-Based Reading Progress Indicator */}
        <div
          id="note-reading-progress-bar"
          className="sticky top-0 z-20 bg-white/95 backdrop-blur-md rounded-xl border border-slate-200 shadow-sm overflow-hidden"
          role="region"
          aria-label="Reading progress"
        >
          <div className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-semibold text-slate-500 shrink-0 hidden sm:inline">
                Reading Progress
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="font-bold text-slate-800 truncate">
                {activeNote.title}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
              <span className="text-[11px] font-medium text-slate-500 hidden sm:inline">
                {roundedProgress >= 100 ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Completed
                  </span>
                ) : (
                  `${remainingMinutes} min left`
                )}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
                {roundedProgress}%
              </span>
            </div>
          </div>

          <div
            className="w-full h-1.5 bg-slate-100"
            role="progressbar"
            aria-valuenow={roundedProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Note reading progress: ${roundedProgress}%`}
          >
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-[width] duration-150 ease-out"
              style={{ width: `${readingProgress}%` }}
            />
          </div>
        </div>

        {/* Back Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <button
            id="back-to-notes-btn"
            onClick={() => setActiveNote(null)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-emerald-600" />
            <span>Back to Notes Directory</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="force-cache-note-btn"
              type="button"
              onClick={() => handleForceCacheNote(activeNote)}
              disabled={isCachingOffline}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                cacheJustCompleted
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : isNoteCachedOffline
                  ? 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
              title={
                noteCachedAt
                  ? `Cached offline on ${new Date(noteCachedAt).toLocaleString()} — click to force refresh offline copy`
                  : 'Force-cache this note for offline access'
              }
            >
              {isCachingOffline ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Caching...</span>
                </>
              ) : cacheJustCompleted ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                  <span>Cached Offline</span>
                </>
              ) : isNoteCachedOffline ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  <span>Cached Offline</span>
                </>
              ) : (
                <>
                  <DownloadCloud className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Cache Offline</span>
                </>
              )}
            </button>

            <button
              id="share-note-btn"
              onClick={() => handleShare(activeNote)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition cursor-pointer whitespace-nowrap"
              title="Share Note"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </button>

            {allowPdfExport && (
              <button
                id="download-pdf-btn"
                onClick={() => handleDownloadPdf(activeNote)}
                disabled={downloadingPdf}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 transition shadow-2xs cursor-pointer whitespace-nowrap"
                title="Download Note PDF"
              >
                <Download className={`w-3.5 h-3.5 ${downloadingPdf ? 'animate-bounce' : ''}`} />
                <span>{downloadingPdf ? 'Preparing PDF...' : 'Download PDF / Study Sheet'}</span>
              </button>
            )}

            <button
              id="bookmark-note-btn"
              onClick={() =>
                toggleBookmark({
                  id: `bm-${activeNote.id}`,
                  userId: user?.uid || 'guest',
                  itemType: 'note',
                  itemId: activeNote.id,
                  itemTitle: activeNote.title,
                  itemSubject: activeNote.subjectId,
                  savedAt: new Date().toISOString(),
                })
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                bookmarked
                  ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-white' : ''}`} />
              <span className="hidden sm:inline">{bookmarked ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Note Article Container tracked by Reading Progress */}
        <div ref={noteArticleRef} className="space-y-6">
        {/* Note Header Banner Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          {activeNote.coverImage && (
            <div className="relative h-56 sm:h-64 w-full bg-slate-900 overflow-hidden">
              <img
                src={activeNote.coverImage}
                alt={activeNote.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-500 text-white shadow-2xs">
                  {category?.name || activeNote.subjectId}
                </span>
                {activeNote.course && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/20 text-white backdrop-blur-xs border border-white/20">
                    {activeNote.course}
                  </span>
                )}
                {activeNote.semester && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/20 text-white backdrop-blur-xs border border-white/20">
                    {activeNote.semester}
                  </span>
                )}
                {activeNote.isFeatured && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-400 text-slate-900 flex items-center gap-1 shadow-2xs">
                    <Award className="w-3 h-3" /> High-Yield Note
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="p-6 space-y-4">
            {!activeNote.coverImage && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {category?.name || activeNote.subjectId}
                </span>
                {activeNote.course && (
                  <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                    {activeNote.course}
                  </span>
                )}
                {activeNote.semester && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                    {activeNote.semester}
                  </span>
                )}
                {activeNote.isFeatured && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" /> Featured
                  </span>
                )}
              </div>
            )}

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {activeNote.title}
            </h1>

            {activeNote.shortDescription && (
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-medium">
                {activeNote.shortDescription}
              </p>
            )}

            {/* Author and Metadata Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-3 px-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shadow-2xs">
                  {activeNote.author?.name ? activeNote.author.name.charAt(0) : 'R'}
                </div>
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span>{activeNote.author?.name || 'Faculty Editorial Board'}</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                      Author
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {activeNote.author?.role} {activeNote.author?.institution ? `• ${activeNote.author.institution}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 text-slate-500 font-medium">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {activeNote.publicationDate || new Date(activeNote.createdAt).toLocaleDateString()}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {activeNote.readingTimeMinutes} min read
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  {activeNote.views || 0} views
                </span>
                <button
                  id={`upvote-note-${activeNote.id}`}
                  onClick={() => handleUpvote(activeNote.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md border font-bold transition cursor-pointer ${
                    upvotedNotes[activeNote.id]
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  <ThumbsUp className={`w-3.5 h-3.5 ${upvotedNotes[activeNote.id] ? 'fill-white' : ''}`} />
                  <span>{activeNote.upvotes || 0}</span>
                </button>
              </div>
            </div>

            {/* High-Yield Key Takeaways Card */}
            {activeNote.keyTakeaways && activeNote.keyTakeaways.length > 0 && (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>HIGH-YIELD KEY TAKEAWAYS & EXAM POINTERS</span>
                </div>
                <ul className="space-y-1.5 pl-1">
                  {activeNote.keyTakeaways.map((takeaway, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-emerald-950 font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{takeaway}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Note Content Section */}
        <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-xs space-y-6">
          {/* Content Depth Engine Selector (Part 3) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
                Content Depth:
              </span>
              <span className="text-[11px] text-slate-500 hidden md:inline">
                {contentDepth === 'basic' && 'Level 1: Introductory fundamentals & definitions'}
                {contentDepth === 'detailed' && 'Level 2: D.Pharm/B.Pharm syllabus & examination focus'}
                {contentDepth === 'advanced' && 'Level 3: Molecular mechanisms, equations & research'}
              </span>
            </div>
            <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 self-start sm:self-auto shadow-2xs">
              {(['basic', 'detailed', 'advanced'] as ContentDepthLevel[]).map((level) => (
                <button
                  key={level}
                  onClick={() => setContentDepth(level)}
                  className={`px-3 py-1 rounded-md text-xs font-bold capitalize transition cursor-pointer ${
                    contentDepth === level
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {level === 'basic' ? 'Basic (L1)' : level === 'detailed' ? 'Detailed (L2)' : 'Advanced (L3)'}
                </button>
              ))}
            </div>
          </div>

          {/* Render structured note body with clear formatting */}
          <div className="text-slate-800 text-sm sm:text-base leading-relaxed space-y-5">
            {activeNote.content.split('\n\n').map((paragraph, index) => {
              if (paragraph.startsWith('## ')) {
                return (
                  <h2 key={index} className="text-xl sm:text-2xl font-bold text-slate-900 mt-8 mb-3 pb-2 border-b border-slate-200 flex items-center gap-2">
                    <span className="w-2 h-5 bg-emerald-600 rounded-xs inline-block"></span>
                    {paragraph.replace('## ', '')}
                  </h2>
                );
              }
              if (paragraph.startsWith('### ')) {
                return (
                  <h3 key={index} className="text-base sm:text-lg font-bold text-emerald-900 mt-5 mb-2">
                    {paragraph.replace('### ', '')}
                  </h3>
                );
              }
              if (paragraph.startsWith('|')) {
                const parsedRows = paragraph
                  .trim()
                  .split('\n')
                  .filter((row) => !(row.includes(':---') || row.includes('---')));
                const headerRow = parsedRows[0];
                const bodyRows = parsedRows.slice(1);
                return (
                  <div key={index} className="overflow-x-auto my-4 rounded-xl border border-slate-200 shadow-2xs">
                    <table className="min-w-full text-xs sm:text-sm text-left border-collapse">
                      {headerRow && (
                        <thead>
                          <tr className="bg-slate-100 font-bold text-slate-900 border-b border-slate-300">
                            {headerRow
                              .split('|')
                              .filter((c) => c.trim().length > 0)
                              .map((col, cIdx) => (
                                <th key={cIdx} className="p-3 font-bold text-slate-900">
                                  {col.trim()}
                                </th>
                              ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {bodyRows.map((row, rIdx) => {
                          const cols = row.split('|').filter((c) => c.trim().length > 0);
                          return (
                            <tr key={rIdx} className="border-b border-slate-100 hover:bg-slate-50">
                              {cols.map((col, cIdx) => (
                                <td key={cIdx} className="p-3 text-slate-700">
                                  {col.trim()}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              }
              return (
                <p key={index} className="text-slate-700 leading-relaxed font-normal">
                  {paragraph}
                </p>
              );
            })}
          </div>

          {/* Level 3: Advanced / Research Dossier Extension */}
          {contentDepth === 'advanced' && (
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-white tracking-wide">
                      Level 3: Advanced Research & Molecular Fundamentals
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Primary mechanistic pathways, mathematical interpretations, and emerging pharmaceutical technologies.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  M.Pharm / PhD Level
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-950/80 rounded-lg border border-slate-800 space-y-1.5">
                  <span className="font-bold text-emerald-400 flex items-center gap-1">
                    <Atom className="w-3.5 h-3.5" /> Molecular & Thermodynamic Equilibrium
                  </span>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    Governed by Gibbs free energy of binding (ΔG = ΔH - TΔS) and micro-solvation kinetics. Conformation-dependent receptor-ligand stabilization exhibits stereospecific enantiomeric selectivity.
                  </p>
                </div>
                <div className="p-3 bg-slate-950/80 rounded-lg border border-slate-800 space-y-1.5">
                  <span className="font-bold text-cyan-400 flex items-center gap-1">
                    <Microscope className="w-3.5 h-3.5" /> Analytical & ICH Validation Criticals
                  </span>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    Complies with ICH Q2(R2) and Q14 analytical procedure development. Forced degradation stress testing (acid/base hydrolysis, photolysis, thermal stress) confirms stability-indicating specificity.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-950/80 rounded-lg border border-slate-800 space-y-2 text-xs">
                <span className="font-bold text-purple-300 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-purple-400" /> Current Research Gaps & Next-Generation Vectors
                </span>
                <ul className="space-y-1 text-slate-400 text-[11px]">
                  <li className="flex items-start gap-1.5">
                    <span className="text-emerald-400 font-bold">•</span>
                    <span>Transitioning to continuous manufacturing and AI-guided Process Analytical Technology (PAT).</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-emerald-400 font-bold">•</span>
                    <span>Nano-carrier encapsulation (lipid nanoparticles & polymeric micelles) to bypass hepatic first-pass CYP metabolism.</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Tags */}
          <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
              <Tag className="w-3.5 h-3.5" /> Topic Tags:
            </span>
            {activeNote.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
        </div>

        {/* Inline Sponsored Resource inside Study Notes Reader */}
        <AdSlotRenderer placement="notes-inline" currentTab="notes" />

        {/* Related Notes Section */}
        {relatedNotes.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                <span>Related High-Yield Notes in {category?.name || 'this Subject'}</span>
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedNotes.map((relNote) => (
                <div
                  key={relNote.id}
                  onClick={() => handleOpenNote(relNote)}
                  className="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:shadow-md transition cursor-pointer space-y-2 group"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-emerald-700">{relNote.course || 'B.Pharm'}</span>
                    <span>{relNote.readingTimeMinutes} min</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 line-clamp-2 transition leading-snug">
                    {relNote.title}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-2">
                    {relNote.shortDescription || relNote.summary}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span>{relNote.topic}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition group-hover:translate-x-0.5" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ----------------------------------------------------
  // NOTES DIRECTORY (GRID & FILTERS) VIEW
  // ----------------------------------------------------
  if (viewMode === 'ai-generator') {
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex items-center justify-between bg-slate-900 border border-slate-800 p-3 rounded-2xl">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode('directory')}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-950 text-slate-400 hover:text-white border border-slate-800 transition-all flex items-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Standard Notes Directory
            </button>
            <button
              onClick={() => setViewMode('ai-generator')}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Pharmacy Notes Generator
            </button>
          </div>
        </div>

        <PharmacyNotesGeneratorDashboard
          onOpenResearchAcademy={onOpenResearchAcademy}
          onOpenCompoundDb={onOpenCompoundDb}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* View Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 p-3 rounded-xl shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setViewMode('directory')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              viewMode === 'directory'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Standard Notes Directory ({notes.length})
          </button>
          <button
            onClick={() => setViewMode('ai-generator')}
            className="px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            AI Pharmacy Notes Generator (PCI / Syllabus Aligned)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowStudyStudioModal(true)}
          className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-teal-400" />
          <span>AI Study Studio (Notes, Tutorials &amp; Drugs)</span>
        </button>
      </div>

      {/* Header Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>Academic Notes & Syllabus Modules</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Pharmacy Notes Directory
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Comprehensive peer-reviewed pharmacy study sheets, SAR diagrams, and clinical pharmacokinetic modules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-emerald-50 text-emerald-900 px-4 py-2 rounded-xl border border-emerald-200 text-center">
            <div className="text-lg font-extrabold">{filteredNotes.length}</div>
            <div className="text-[10px] font-bold text-emerald-700 uppercase">Available Notes</div>
          </div>
        </div>
      </div>

      {/* Search & Multi-Level Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Box */}
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              id="notes-search-input"
              type="text"
              placeholder="Search by note title, drug class, topic, keyword or author..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800 transition"
            />
          </div>

          {/* Subject Filter */}
          <div className="md:col-span-3">
            <select
              id="notes-subject-filter"
              value={selectedSubjectId || 'all'}
              onChange={(e) => {
                onSelectSubject(e.target.value === 'all' ? null : e.target.value);
                setSelectedTopic('all');
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Subjects (14 Categories)</option>
              {SUBJECT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Filter */}
          <div className="md:col-span-3">
            <select
              id="notes-sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-2 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="latest">Sort: Newest First</option>
              <option value="views">Sort: Most Viewed</option>
              <option value="bookmarks">Sort: Most Saved</option>
              <option value="upvotes">Sort: Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Secondary Filter Row: Course, Semester, Topic */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          {/* Course Selector */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Course Program</label>
            <select
              id="notes-course-filter"
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Courses (B.Pharm, Pharm.D, M.Pharm, D.Pharm)</option>
              {COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Semester Selector */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Semester / Year</label>
            <select
              id="notes-semester-filter"
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Semesters & Years</option>
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Topic Selector */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Specific Topic</label>
            <select
              id="notes-topic-filter"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 font-medium"
            >
              <option value="all">All Topics in Selection</option>
              {availableTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Inline Advertisement inside Notes Directory */}
      <AdSlotRenderer placement="notes-inline" currentTab="notes" />

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No pharmacy notes found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try adjusting your search keywords, clearing topic filters, or selecting "All Subjects".
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              onSelectSubject(null);
              setSelectedCourse('all');
              setSelectedSemester('all');
              setSelectedTopic('all');
            }}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredNotes.map((note) => {
            const category = SUBJECT_CATEGORIES.find((c) => c.id === note.subjectId);
            const bookmarked = isBookmarked(note.id);

            return (
              <div
                key={note.id}
                id={`note-card-${note.id}`}
                onClick={() => handleOpenNote(note)}
                className="bg-white rounded-xl border border-slate-200 hover:border-emerald-400 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 transform-gpu flex flex-col justify-between overflow-hidden group cursor-pointer"
              >
                {/* Optional Cover Image */}
                {note.coverImage && (
                  <div className="relative h-36 w-full bg-slate-100 overflow-hidden">
                    <img
                      src={note.coverImage}
                      alt={note.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white text-slate-900 shadow-xs">
                        {category?.shortName || note.subjectId}
                      </span>
                      {note.course && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white">
                          {note.course}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="p-4 flex-1 space-y-2.5">
                  {!note.coverImage && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {category?.name || note.subjectId}
                      </span>
                      {note.course && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {note.course} • {note.semester || 'All'}
                        </span>
                      )}
                    </div>
                  )}

                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition line-clamp-2 leading-snug">
                    {note.title}
                  </h3>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {note.shortDescription || note.summary}
                  </p>

                  <div className="text-[11px] text-slate-600 flex items-center gap-1 font-medium">
                    <span className="text-slate-400">Topic:</span>
                    <span className="text-slate-800 font-semibold truncate">{note.topic}</span>
                  </div>
                </div>

                {/* Footer Bar */}
                <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-[11px]">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {note.readingTimeMinutes} min
                    </span>
                    <span className="flex items-center gap-1 text-[11px]">
                      <Eye className="w-3 h-3 text-slate-400" />
                      {note.views || 0}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      id={`bookmark-btn-${note.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark({
                          id: `bm-${note.id}`,
                          userId: user?.uid || 'guest',
                          itemType: 'note',
                          itemId: note.id,
                          itemTitle: note.title,
                          itemSubject: note.subjectId,
                          savedAt: new Date().toISOString(),
                        });
                      }}
                      className={`p-1.5 rounded-md hover:bg-slate-200 transition cursor-pointer ${
                        bookmarked ? 'text-amber-500' : 'text-slate-400'
                      }`}
                      title={bookmarked ? 'Remove Bookmark' : 'Save Bookmark'}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-amber-500' : ''}`} />
                    </button>
                    <span className="text-emerald-700 font-bold text-xs flex items-center gap-0.5 group-hover:translate-x-0.5 transition">
                      Read <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showStudyStudioModal && (
        <StudyContentGeneratorModal
          initialMode="pharmacy_note"
          onClose={() => setShowStudyStudioModal(false)}
        />
      )}
    </div>
  );
};

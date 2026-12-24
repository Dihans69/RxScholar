import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  HelpCircle,
  BookOpen,
  Trophy,
  Filter,
  Brain,
  Shuffle,
  Clock,
  ArrowRight,
  Flame,
  Star,
  Check,
  X,
  FileText,
  Lightbulb,
  Calendar,
  Zap,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  FlashcardItem,
  FlashcardDeck,
  FlashcardConfidence,
  NoteItem,
  SubjectId,
} from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { DbService } from '../../services/dbService';
import { SpacedRepetitionService } from '../../services/spacedRepetitionService';

interface FlashcardViewProps {
  notes?: NoteItem[];
  onOpenNote?: (note: NoteItem) => void;
}

export const FlashcardView: React.FC<FlashcardViewProps> = ({
  notes = [],
  onOpenNote,
}) => {
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loading, setLoading] = useState(true);

  // Study Mode State
  const [activeDeck, setActiveDeck] = useState<FlashcardDeck | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedFilterTab, setSelectedFilterTab] = useState<'all' | 'due' | 'learning' | 'mastered'>('all');
  const [studyCards, setStudyCards] = useState<FlashcardItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [sessionRatings, setSessionRatings] = useState<Record<string, FlashcardConfidence>>({});
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [generateFromNoteModalOpen, setGenerateFromNoteModalOpen] = useState(false);
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');

  // Form State for creating custom flashcard
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newHint, setNewHint] = useState('');
  const [newSubject, setNewSubject] = useState<SubjectId>('pharmacology');
  const [newTopic, setNewTopic] = useState('');
  const [newDifficulty, setNewDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');

  // Load Flashcards from DB
  const loadFlashcardsData = async () => {
    try {
      setLoading(true);
      const [cards, deckList] = await Promise.all([
        DbService.getFlashcards(),
        DbService.getFlashcardDecks(),
      ]);
      setFlashcards(cards);
      setDecks(deckList);
    } catch (err) {
      console.warn('Error loading flashcards:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFlashcardsData();
  }, []);

  // Timer for active study session
  useEffect(() => {
    let interval: any;
    if (isTimerRunning && !sessionCompleted) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, sessionCompleted]);

  // Filtered Cards by Subject
  const subjectFilteredCards = useMemo(() => {
    if (selectedSubject === 'all') return flashcards;
    return flashcards.filter((c) => c.subjectId === selectedSubject);
  }, [flashcards, selectedSubject]);

  // Overall Spaced Repetition Stats
  const srStats = useMemo(() => {
    return SpacedRepetitionService.calculateDeckStats(subjectFilteredCards);
  }, [subjectFilteredCards]);

  // Filtered Cards by Subject & Status Filter
  const filteredCards = useMemo(() => {
    let list = subjectFilteredCards;

    if (selectedFilterTab === 'due') {
      list = list.filter((c) => SpacedRepetitionService.isCardDueToday(c));
    } else if (selectedFilterTab === 'learning') {
      list = list.filter((c) => (c.masteryLevel || 0) < 60 || !c.lastReviewedAt);
    } else if (selectedFilterTab === 'mastered') {
      list = list.filter((c) => (c.masteryLevel || 0) >= 80);
    }

    return list;
  }, [subjectFilteredCards, selectedFilterTab]);

  // Total Mastery Calculation
  const totalMasteryPercent = useMemo(() => {
    if (flashcards.length === 0) return 0;
    const sum = flashcards.reduce((acc, c) => acc + (c.masteryLevel || 0), 0);
    return Math.round(sum / flashcards.length);
  }, [flashcards]);

  const masteredCardsCount = useMemo(() => {
    return flashcards.filter((c) => (c.masteryLevel || 0) >= 80).length;
  }, [flashcards]);

  // Current study card and predicted intervals for SM-2 buttons
  const currentStudyCard = studyCards[currentIndex];
  const predictedIntervals = useMemo(() => {
    if (!currentStudyCard) return null;
    return SpacedRepetitionService.predictNextIntervals(currentStudyCard);
  }, [currentStudyCard]);

  const currentIntervalBadge = useMemo(() => {
    if (!currentStudyCard) return null;
    return SpacedRepetitionService.getIntervalBadge(currentStudyCard);
  }, [currentStudyCard]);

  // Start a study session with a specific deck or custom card list
  const startDeckSession = (deck?: FlashcardDeck, customCards?: FlashcardItem[]) => {
    let cardsToStudy: FlashcardItem[] = [];
    if (customCards) {
      cardsToStudy = SpacedRepetitionService.prioritizeCardsForStudy(customCards);
    } else if (deck) {
      const match = flashcards.filter((c) => c.subjectId === deck.subjectId);
      cardsToStudy = SpacedRepetitionService.prioritizeCardsForStudy(match.length > 0 ? match : flashcards);
    } else {
      cardsToStudy = SpacedRepetitionService.prioritizeCardsForStudy(
        filteredCards.length > 0 ? filteredCards : flashcards
      );
    }

    if (cardsToStudy.length === 0) return;

    setStudyCards(cardsToStudy);
    setActiveDeck(deck || {
      id: 'custom-session',
      title: selectedSubject === 'all' ? 'Smart Spaced Repetition Session' : `${selectedSubject.toUpperCase()} Spaced Recall`,
      description: 'Active recall spaced repetition practice session with SM-2 scheduling',
      subjectId: (selectedSubject as SubjectId) || 'pharmacology',
      cardsCount: cardsToStudy.length,
      masteredCount: 0,
    });
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    setSessionCompleted(false);
    setSessionRatings({});
    setTimerSeconds(0);
    setIsTimerRunning(true);
  };

  // 1-Click Spaced Repetition Due Review
  const startDueCardsSession = () => {
    const dueCards = flashcards.filter((c) => SpacedRepetitionService.isCardDueToday(c));
    const targetCards = dueCards.length > 0 ? dueCards : flashcards;
    startDeckSession(
      {
        id: 'spaced-repetition-due-session',
        title: `Spaced Repetition Due Reviews (${targetCards.length} Cards)`,
        description: 'Optimized SM-2 review queue prioritized by review interval and recall difficulty',
        subjectId: 'pharmacology',
        cardsCount: targetCards.length,
        masteredCount: 0,
      },
      targetCards
    );
  };

  const handleShuffleCards = () => {
    setStudyCards((prev) => [...prev].sort(() => Math.random() - 0.5));
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  };

  const handleConfidenceRating = async (confidence: FlashcardConfidence) => {
    const currentCard = studyCards[currentIndex];
    if (!currentCard) return;

    // Record review rating
    setSessionRatings((prev) => ({ ...prev, [currentCard.id]: confidence }));
    const updatedCard = await DbService.recordFlashcardReview(currentCard.id, confidence);

    // Update state locally
    if (updatedCard) {
      setFlashcards((prev) =>
        prev.map((c) => (c.id === updatedCard.id ? { ...c, ...updatedCard } : c))
      );
    }

    // If 'again', optionally re-insert card at end of session queue for immediate reinforcement
    if (confidence === 'again') {
      setStudyCards((prev) => [...prev, currentCard]);
    }

    // Move to next card
    if (currentIndex + 1 < studyCards.length) {
      setCurrentIndex((prev) => prev + 1);
      setIsFlipped(false);
      setShowHint(false);
    } else {
      setSessionCompleted(true);
      setIsTimerRunning(false);
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore
      }
    }
  };

  // Keyboard navigation for active recall
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeDeck || sessionCompleted) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.code === 'ArrowRight' && isFlipped) {
        handleConfidenceRating('good');
      } else if (e.code === 'Digit1' && isFlipped) {
        handleConfidenceRating('again');
      } else if (e.code === 'Digit2' && isFlipped) {
        handleConfidenceRating('hard');
      } else if (e.code === 'Digit3' && isFlipped) {
        handleConfidenceRating('good');
      } else if (e.code === 'Digit4' && isFlipped) {
        handleConfidenceRating('easy');
      } else if (e.code === 'KeyH') {
        setShowHint((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDeck, sessionCompleted, isFlipped, currentIndex, studyCards]);

  // Create Custom Flashcard Submit
  const handleCreateFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;

    const newCard: FlashcardItem = {
      id: `fc-${Date.now()}`,
      front: newFront.trim(),
      back: newBack.trim(),
      hint: newHint.trim() || undefined,
      subjectId: newSubject,
      topic: newTopic.trim() || 'General Pharmacy',
      tags: [newSubject, newDifficulty, 'Spaced Repetition'],
      difficulty: newDifficulty,
      masteryLevel: 0,
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 0,
      reviewCount: 0,
      correctCount: 0,
      createdAt: new Date().toISOString(),
      nextReviewDate: new Date().toISOString(),
    };

    await DbService.addFlashcard(newCard);
    setFlashcards((prev) => [newCard, ...prev]);
    setCreateModalOpen(false);
    setNewFront('');
    setNewBack('');
    setNewHint('');
    setNewTopic('');
  };

  // Transform Note into Flashcards
  const handleGenerateCardsFromNote = async () => {
    const targetNote = notes.find((n) => n.id === selectedNoteId);
    if (!targetNote) return;

    const generatedCards: FlashcardItem[] = [];

    // 1. Card from Key Takeaways
    if (targetNote.keyTakeaways && targetNote.keyTakeaways.length > 0) {
      targetNote.keyTakeaways.forEach((takeaway, idx) => {
        generatedCards.push({
          id: `fc-note-${targetNote.id}-${idx}`,
          front: `Key Concept (${targetNote.title}): Point #${idx + 1}`,
          back: takeaway,
          hint: `Related to ${targetNote.topic} in ${targetNote.subjectId}`,
          subjectId: targetNote.subjectId,
          topic: targetNote.topic,
          sourceNoteId: targetNote.id,
          tags: ['Note Extraction', targetNote.subjectId, 'High-Yield'],
          difficulty: 'Medium',
          masteryLevel: 20,
          intervalDays: 1,
          easeFactor: 2.5,
          repetitions: 0,
          reviewCount: 0,
          correctCount: 0,
          authorName: targetNote.author.name,
          createdAt: new Date().toISOString(),
          nextReviewDate: new Date().toISOString(),
        });
      });
    }

    // 2. Summary Card
    if (targetNote.summary) {
      generatedCards.push({
        id: `fc-note-${targetNote.id}-summary`,
        front: `Clinical & Pharmacological Summary: ${targetNote.title}`,
        back: targetNote.summary,
        hint: `High-yield overview for ${targetNote.topic}`,
        subjectId: targetNote.subjectId,
        topic: targetNote.topic,
        sourceNoteId: targetNote.id,
        tags: ['Summary Pearl', targetNote.subjectId],
        difficulty: 'Easy',
        masteryLevel: 30,
        intervalDays: 2,
        easeFactor: 2.5,
        repetitions: 0,
        reviewCount: 0,
        correctCount: 0,
        authorName: targetNote.author.name,
        createdAt: new Date().toISOString(),
        nextReviewDate: new Date().toISOString(),
      });
    }

    for (const card of generatedCards) {
      await DbService.addFlashcard(card);
    }

    setFlashcards((prev) => [...generatedCards, ...prev]);
    setGenerateFromNoteModalOpen(false);

    // Immediately start studying generated cards
    startDeckSession(undefined, generatedCards);
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xs transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <Brain className="w-3.5 h-3.5" />
              <span>SuperMemo (SM-2) Spaced Repetition Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">
              Pharmacy Flashcard Decks & Spaced Recall
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Master pharmacology mechanisms, drug interactions, medicinal structures, and clinical pearls with adaptive spaced repetition intervals calculated from your recall difficulty scores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={startDueCardsSession}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 dark:bg-emerald-500 hover:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-bold shadow-xs shadow-emerald-600/20 transition"
              title="Start review session prioritized by spaced repetition due dates"
            >
              <Zap className="w-4 h-4" />
              <span>Start Due Reviews ({srStats.dueCount})</span>
            </button>

            <button
              onClick={() => setGenerateFromNoteModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition"
            >
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Transform Note</span>
            </button>

            <button
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              <span>New Card</span>
            </button>
          </div>
        </div>

        {/* Spaced Repetition Metric Strips */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Total Cards
            </span>
            <span className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 block">
              {flashcards.length}
            </span>
          </div>

          <div className="p-3 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-amber-200/60 dark:border-amber-900/40">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider block flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Due for Review
            </span>
            <span className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5 block">
              {srStats.dueCount} <span className="text-xs font-normal opacity-80">cards</span>
            </span>
          </div>

          <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-200/60 dark:border-emerald-900/40">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
              Mastered (≥80%)
            </span>
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 block">
              {masteredCardsCount} <span className="text-xs font-normal opacity-80">cards</span>
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-blue-500" /> Retention Rate
            </span>
            <span className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-0.5 block">
              {srStats.retentionRatePercent}%
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800 col-span-2 sm:col-span-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block flex items-center gap-1">
              <Brain className="w-3.5 h-3.5 text-purple-500" /> Avg Ease Multiplier
            </span>
            <span className="text-xl font-bold text-purple-600 dark:text-purple-400 mt-0.5 block">
              {srStats.avgEaseFactor}x
            </span>
          </div>
        </div>
      </div>

      {/* 2. ACTIVE STUDY SESSION MODE */}
      {activeDeck ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6 transition-colors">
          {/* Header Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveDeck(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Back to Decks"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeDeck.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Card {currentIndex + 1} of {studyCards.length}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>{formatTimer(timerSeconds)}</span>
              </div>
              <button
                onClick={handleShuffleCards}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                title="Shuffle deck"
              >
                <Shuffle className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Shuffle</span>
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
              style={{
                width: `${Math.round(((currentIndex + (sessionCompleted ? 1 : 0)) / studyCards.length) * 100)}%`,
              }}
            />
          </div>

          {/* Session Finished Screen */}
          {sessionCompleted ? (
            <div className="py-12 text-center space-y-6 max-w-md mx-auto">
              <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 rounded-full flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
                <Trophy className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">
                  Spaced Review Completed!
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  You completed {studyCards.length} cards in {formatTimer(timerSeconds)}. Your SM-2 review intervals and ease factors have been dynamically updated.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 text-left">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Session Accuracy</span>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {Math.round(
                      (Object.values(sessionRatings).filter((r) => r === 'easy' || r === 'good').length /
                        Math.max(1, Object.keys(sessionRatings).length)) *
                        100
                    )}
                    %
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Cards Scheduled</span>
                  <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                    {Object.values(sessionRatings).filter((r) => r === 'easy' || r === 'good').length} Cards
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => startDeckSession(activeDeck)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-xs"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Deck</span>
                </button>
                <button
                  onClick={() => setActiveDeck(null)}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Back to All Decks
                </button>
              </div>
            </div>
          ) : currentStudyCard ? (
            /* Interactive Flashcard Card Element */
            <div className="space-y-6 max-w-2xl mx-auto">
              <div
                onClick={() => setIsFlipped((prev) => !prev)}
                className="relative min-h-[300px] sm:min-h-[340px] bg-gradient-to-b from-white to-slate-50 dark:from-slate-800 dark:to-slate-850 border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500 rounded-3xl p-6 sm:p-8 flex flex-col justify-between cursor-pointer transition-all duration-300 shadow-md select-none group"
              >
                {/* Card Top Pill Badge */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {currentStudyCard.subjectId}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                      {currentStudyCard.topic}
                    </span>
                    {currentIntervalBadge && (
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${currentIntervalBadge.colorClass}`}>
                        {currentIntervalBadge.label}
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-bold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center gap-1 transition">
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isFlipped ? 'Answer Side' : 'Click / Space to Flip'}</span>
                  </span>
                </div>

                {/* Card Center Content */}
                <div className="py-6 my-auto text-center space-y-4">
                  {!isFlipped ? (
                    <div className="space-y-3 animate-fade-in">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
                        Prompt / Mechanism / Concept
                      </span>
                      <h3 className="text-lg sm:text-xl font-bold font-serif text-slate-900 dark:text-white leading-relaxed">
                        {currentStudyCard.front}
                      </h3>
                      {currentStudyCard.hint && showHint && (
                        <div className="inline-block p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs text-left max-w-lg mt-2">
                          <span className="font-bold flex items-center gap-1">
                            <Lightbulb className="w-3.5 h-3.5" /> Hint:
                          </span>
                          {currentStudyCard.hint}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 animate-fade-in text-left">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block">
                        Explanation & Clinical Pearls
                      </span>
                      <div className="text-sm sm:text-base text-slate-800 dark:text-slate-200 font-normal leading-relaxed whitespace-pre-line bg-white/70 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                        {currentStudyCard.back}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Bottom: Hint toggle + Mastery Level & Ease Factor */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                  {currentStudyCard.hint ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowHint((prev) => !prev);
                      }}
                      className="text-xs text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 font-medium"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>{showHint ? 'Hide Hint' : 'Show Hint (H)'}</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-400">
                      Ease: <strong className="text-slate-700 dark:text-slate-300">{currentStudyCard.easeFactor || 2.5}x</strong>
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-400">Mastery:</span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {currentStudyCard.masteryLevel || 0}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Spaced Repetition Difficulty Rating Buttons with Dynamic Intervals */}
              {isFlipped ? (
                <div className="space-y-2 animate-fade-in">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block text-center">
                    Rate Recall Difficulty for Spaced Repetition (SM-2):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                    <button
                      onClick={() => handleConfidenceRating('again')}
                      className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span>Again (1)</span>
                      <span className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
                        {predictedIntervals?.again.label || '<10 min'}
                      </span>
                    </button>

                    <button
                      onClick={() => handleConfidenceRating('hard')}
                      className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span>Hard (2)</span>
                      <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                        {predictedIntervals?.hard.label || '1d'}
                      </span>
                    </button>

                    <button
                      onClick={() => handleConfidenceRating('good')}
                      className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span>Good (3)</span>
                      <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400">
                        {predictedIntervals?.good.label || '3d'}
                      </span>
                    </button>

                    <button
                      onClick={() => handleConfidenceRating('easy')}
                      className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span>Easy (4)</span>
                      <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        {predictedIntervals?.easy.label || '7d'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-center">
                  <button
                    onClick={() => setIsFlipped(true)}
                    className="px-6 py-3 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition shadow-xs flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Flip Card (Space)</span>
                  </button>
                </div>
              )}

              {/* Keyboard Shortcut Legend */}
              <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400 dark:text-slate-500 pt-2">
                <span>[Space] Flip</span>
                <span>[H] Hint</span>
                <span>[1-4] Rate Recall Score</span>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* 3. DECK SELECTION & OVERVIEW */
        <div className="space-y-6">
          {/* Subject Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
            <button
              onClick={() => setSelectedSubject('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                selectedSubject === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              All Decks ({flashcards.length})
            </button>
            {SUBJECT_CATEGORIES.map((cat) => {
              const count = flashcards.filter((c) => c.subjectId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedSubject(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
                    selectedSubject === cat.id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{cat.shortName}</span>
                  <span className="text-[10px] opacity-80">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Decks Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Quick Rapid-Fire Study All Card */}
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-6 text-white shadow-md flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold uppercase tracking-wider">
                  Adaptive Spaced Sprint
                </span>
                <h3 className="text-xl font-bold font-serif text-white">
                  SuperMemo (SM-2) Review
                </h3>
                <p className="text-xs text-emerald-100 leading-relaxed">
                  Review cards prioritized by next scheduled review date and recall intervals. Optimize long-term memory retention before exams.
                </p>
              </div>

              <button
                onClick={startDueCardsSession}
                disabled={filteredCards.length === 0}
                className="w-full py-3 bg-white text-emerald-800 hover:bg-emerald-50 rounded-xl text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Zap className="w-4 h-4 text-amber-600" />
                <span>Practice Due Queue ({srStats.dueCount} Cards)</span>
              </button>
            </div>

            {/* Individual Pre-packaged Decks */}
            {decks.map((deck) => {
              const deckCards = flashcards.filter((c) => c.subjectId === deck.subjectId);
              const mastered = deckCards.filter((c) => (c.masteryLevel || 0) >= 80).length;
              const masteryPercent = deckCards.length > 0 ? Math.round((mastered / deckCards.length) * 100) : 0;
              const deckDueCount = deckCards.filter((c) => SpacedRepetitionService.isCardDueToday(c)).length;

              return (
                <div
                  key={deck.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-300 dark:hover:border-emerald-600 transition flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {deck.subjectId}
                      </span>
                      <div className="flex items-center gap-2">
                        {deckDueCount > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            {deckDueCount} Due
                          </span>
                        )}
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {masteryPercent}%
                        </span>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                      {deck.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {deck.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{deckCards.length} Cards</span>
                      <span>{mastered} Mastered</span>
                    </div>

                    <button
                      onClick={() => startDeckSession(deck, deckCards)}
                      className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 group-hover:bg-emerald-600 group-hover:text-white cursor-pointer"
                    >
                      <Layers className="w-4 h-4" />
                      <span>Study Deck</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Flashcard Repository List with Spaced Repetition Tabs */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Flashcard Repository ({filteredCards.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Track individual recall schedules, SM-2 intervals, and mastery scores.
                </p>
              </div>

              {/* Status Filter Chips */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSelectedFilterTab('all')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    selectedFilterTab === 'all'
                      ? 'bg-white dark:bg-slate-750 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All ({subjectFilteredCards.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFilterTab('due')}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1 ${
                    selectedFilterTab === 'due'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-amber-600 dark:text-amber-400 hover:text-amber-700'
                  }`}
                >
                  <span>Due Today</span>
                  <span className="text-[10px] px-1 py-0.2 bg-black/10 rounded-full">
                    {srStats.dueCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFilterTab('learning')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    selectedFilterTab === 'learning'
                      ? 'bg-white dark:bg-slate-750 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Learning
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFilterTab('mastered')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    selectedFilterTab === 'mastered'
                      ? 'bg-white dark:bg-slate-750 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Mastered
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCards.map((card) => {
                const intervalBadge = SpacedRepetitionService.getIntervalBadge(card);

                return (
                  <div
                    key={card.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 p-2 rounded-xl transition"
                  >
                    <div className="space-y-1 max-w-xl">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                          {card.subjectId}
                        </span>
                        <span className="text-xs text-slate-400">{card.topic}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${intervalBadge.colorClass}`}>
                          {intervalBadge.label}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {card.front}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {card.back}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right text-xs">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Interval: {card.intervalDays || 1}d
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {card.masteryLevel || 0}%
                        </span>
                      </div>
                      <button
                        onClick={() => startDeckSession(undefined, [card])}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 transition cursor-pointer"
                      >
                        Practice
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL: Create Custom Flashcard */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-600" />
                <span>Create New Flashcard</span>
              </h3>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateFlashcard} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Card Front (Question / Clinical Pearl Prompt)*
                </label>
                <textarea
                  required
                  rows={2}
                  value={newFront}
                  onChange={(e) => setNewFront(e.target.value)}
                  placeholder="e.g. What is the rate-limiting enzyme in cholesterol biosynthesis?"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Card Back (Explanation & Answer)*
                </label>
                <textarea
                  required
                  rows={3}
                  value={newBack}
                  onChange={(e) => setNewBack(e.target.value)}
                  placeholder="e.g. HMG-CoA reductase, inhibited by statins like Atorvastatin..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Optional Hint
                </label>
                <input
                  type="text"
                  value={newHint}
                  onChange={(e) => setNewHint(e.target.value)}
                  placeholder="e.g. Target of statin drugs"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Subject
                  </label>
                  <select
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value as SubjectId)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    {SUBJECT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Difficulty
                  </label>
                  <select
                    value={newDifficulty}
                    onChange={(e) => setNewDifficulty(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                >
                  Save Flashcard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL: Transform Note to Flashcards */}
      {generateFromNoteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <span>Transform Note to Study Cards</span>
              </h3>
              <button
                onClick={() => setGenerateFromNoteModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Select any verified RxScholar note to automatically generate active recall flashcards from its Key Takeaways and Clinical Pearls:
              </p>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Select Note from Repository:
                </label>
                <select
                  value={selectedNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                >
                  <option value="">-- Choose a Note --</option>
                  {notes.map((note) => (
                    <option key={note.id} value={note.id}>
                      [{note.subjectId}] {note.title} ({note.keyTakeaways?.length || 0} takeaways)
                    </option>
                  ))}
                </select>
              </div>

              {selectedNoteId && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                  <span className="font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready for extraction
                  </span>
                  <p className="text-[11px]">
                    This note contains structured key takeaways ready for active recall spaced repetition.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setGenerateFromNoteModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  disabled={!selectedNoteId}
                  onClick={handleGenerateCardsFromNote}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate & Practice</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import { FlashcardItem, FlashcardConfidence } from '../types';

export interface SpacedRepetitionResult {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  masteryLevel: number;
  nextReviewDate: string;
  reviewCount: number;
  correctCount: number;
}

export interface PredictedIntervals {
  again: { days: number; label: string };
  hard: { days: number; label: string };
  good: { days: number; label: string };
  easy: { days: number; label: string };
}

export interface DeckSpacedRepetitionStats {
  dueCount: number;
  overdueCount: number;
  learningCount: number;
  reviewCount: number;
  masteredCount: number;
  avgEaseFactor: number;
  retentionRatePercent: number;
  nextScheduledDate?: string;
}

/**
 * Modern SuperMemo (SM-2) Spaced Repetition Algorithm customized for Pharmacy & Medical Education
 */
export class SpacedRepetitionService {
  public static readonly DEFAULT_EASE_FACTOR = 2.5;
  public static readonly MIN_EASE_FACTOR = 1.3;

  /**
   * Convert FlashcardConfidence rating to standard 0-5 SM-2 quality grade
   */
  public static confidenceToGrade(confidence: FlashcardConfidence): number {
    switch (confidence) {
      case 'again':
        return 1; // Blackout / incorrect recall
      case 'hard':
        return 2; // Correct response with significant hesitation or effort
      case 'good':
        return 4; // Correct response after moderate hesitation
      case 'easy':
        return 5; // Perfect recall without hesitation
      default:
        return 3;
    }
  }

  /**
   * Calculate next review schedule according to SM-2 formula with adaptive difficulty
   */
  public static calculateNextReview(
    card: FlashcardItem,
    confidence: FlashcardConfidence
  ): SpacedRepetitionResult {
    const grade = this.confidenceToGrade(confidence);
    const prevEase = card.easeFactor || this.DEFAULT_EASE_FACTOR;
    const prevReps = card.repetitions || (card.reviewCount > 0 && (card.correctCount || 0) > 0 ? 1 : 0);
    const prevInterval = card.intervalDays || 1;
    const currentMastery = card.masteryLevel || 0;

    let newEase = prevEase;
    let newReps = prevReps;
    let newInterval = prevInterval;
    let newMastery = currentMastery;

    if (grade < 3) {
      // Failed recall ('again' or struggling 'hard')
      if (confidence === 'again') {
        newReps = 0;
        newInterval = 0; // Same-day / immediate review
        newEase = Math.max(this.MIN_EASE_FACTOR, prevEase - 0.20);
        newMastery = Math.max(0, currentMastery - 25);
      } else {
        // 'hard'
        newReps = Math.max(1, prevReps);
        newInterval = Math.max(1, Math.round(prevInterval * 1.2));
        newEase = Math.max(this.MIN_EASE_FACTOR, prevEase - 0.15);
        newMastery = Math.min(100, Math.max(10, currentMastery + 5));
      }
    } else {
      // Successful recall ('good' or 'easy')
      newReps = prevReps + 1;

      // Update Ease Factor: EF' = EF + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))
      const deltaEase = 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02);
      newEase = Math.max(this.MIN_EASE_FACTOR, prevEase + deltaEase);

      // Interval calculation
      if (newReps === 1) {
        newInterval = confidence === 'easy' ? 2 : 1;
      } else if (newReps === 2) {
        newInterval = confidence === 'easy' ? 6 : 3;
      } else {
        const bonus = confidence === 'easy' ? 1.3 : 1.0;
        newInterval = Math.round(prevInterval * newEase * bonus);
      }

      // Mastery bonus
      if (confidence === 'easy') {
        newMastery = Math.min(100, currentMastery + 25);
      } else {
        newMastery = Math.min(100, currentMastery + 15);
      }
    }

    // Next review timestamp
    const now = new Date();
    const nextDate = new Date(now.getTime() + newInterval * 24 * 60 * 60 * 1000);

    const isCorrect = grade >= 3;

    return {
      intervalDays: newInterval,
      easeFactor: Number(newEase.toFixed(2)),
      repetitions: newReps,
      masteryLevel: Math.round(newMastery),
      nextReviewDate: nextDate.toISOString(),
      reviewCount: (card.reviewCount || 0) + 1,
      correctCount: isCorrect ? (card.correctCount || 0) + 1 : (card.correctCount || 0),
    };
  }

  /**
   * Preview exact next interval labels for UI buttons before user selects confidence
   */
  public static predictNextIntervals(card: FlashcardItem): PredictedIntervals {
    const againRes = this.calculateNextReview(card, 'again');
    const hardRes = this.calculateNextReview(card, 'hard');
    const goodRes = this.calculateNextReview(card, 'good');
    const easyRes = this.calculateNextReview(card, 'easy');

    return {
      again: {
        days: againRes.intervalDays,
        label: againRes.intervalDays === 0 ? '<10 min' : `${againRes.intervalDays}d`,
      },
      hard: {
        days: hardRes.intervalDays,
        label: `${hardRes.intervalDays}d`,
      },
      good: {
        days: goodRes.intervalDays,
        label: `${goodRes.intervalDays}d`,
      },
      easy: {
        days: easyRes.intervalDays,
        label: `${easyRes.intervalDays}d`,
      },
    };
  }

  /**
   * Checks if a card is currently due for review
   */
  public static isCardDue(card: FlashcardItem): boolean {
    if (!card.nextReviewDate) return true; // Never reviewed or unassigned => due immediately
    const dueDate = new Date(card.nextReviewDate).getTime();
    const now = Date.now();
    return dueDate <= now;
  }

  /**
   * Checks if a card is due today (within 24h)
   */
  public static isCardDueToday(card: FlashcardItem): boolean {
    if (!card.nextReviewDate) return true;
    const dueDate = new Date(card.nextReviewDate);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    return dueDate.getTime() <= todayEnd.getTime();
  }

  /**
   * Get human-readable interval status label
   */
  public static getIntervalBadge(card: FlashcardItem): {
    label: string;
    status: 'due' | 'due_today' | 'learning' | 'scheduled' | 'mastered';
    colorClass: string;
  } {
    if ((card.masteryLevel || 0) >= 90 && (card.repetitions || 0) >= 4) {
      return {
        label: 'Mastered',
        status: 'mastered',
        colorClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    }

    if (!card.nextReviewDate || !card.lastReviewedAt) {
      return {
        label: 'New Card',
        status: 'learning',
        colorClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
    }

    const now = Date.now();
    const dueDate = new Date(card.nextReviewDate).getTime();
    const diffHours = (dueDate - now) / (1000 * 60 * 60);

    if (diffHours <= 0) {
      const overdueDays = Math.abs(Math.floor(diffHours / 24));
      return {
        label: overdueDays > 0 ? `Due (${overdueDays}d overdue)` : 'Due Now',
        status: 'due',
        colorClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    }

    if (diffHours <= 24) {
      return {
        label: 'Due Today',
        status: 'due_today',
        colorClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    }

    const daysLeft = Math.ceil(diffHours / 24);
    return {
      label: `In ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`,
      status: 'scheduled',
      colorClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    };
  }

  /**
   * Sort flashcards prioritizing:
   * 1. Overdue / Due Now
   * 2. New / Learning cards
   * 3. Lowest mastery
   * 4. Scheduled in future
   */
  public static prioritizeCardsForStudy(cards: FlashcardItem[]): FlashcardItem[] {
    const now = Date.now();
    return [...cards].sort((a, b) => {
      const aDue = !a.nextReviewDate ? 0 : new Date(a.nextReviewDate).getTime();
      const bDue = !b.nextReviewDate ? 0 : new Date(b.nextReviewDate).getTime();

      const aIsOverdue = aDue <= now;
      const bIsOverdue = bDue <= now;

      if (aIsOverdue && !bIsOverdue) return -1;
      if (!aIsOverdue && bIsOverdue) return 1;

      // Both overdue or both future -> sort by due date ascending
      if (aDue !== bDue) return aDue - bDue;

      // Fallback to lowest mastery
      return (a.masteryLevel || 0) - (b.masteryLevel || 0);
    });
  }

  /**
   * Compute comprehensive Spaced Repetition deck stats
   */
  public static calculateDeckStats(cards: FlashcardItem[]): DeckSpacedRepetitionStats {
    if (cards.length === 0) {
      return {
        dueCount: 0,
        overdueCount: 0,
        learningCount: 0,
        reviewCount: 0,
        masteredCount: 0,
        avgEaseFactor: this.DEFAULT_EASE_FACTOR,
        retentionRatePercent: 0,
      };
    }

    let dueCount = 0;
    let overdueCount = 0;
    let learningCount = 0;
    let reviewCount = 0;
    let masteredCount = 0;
    let totalEase = 0;
    let totalReviews = 0;
    let totalCorrect = 0;
    let earliestFutureDate: number | null = null;

    const now = Date.now();

    cards.forEach((card) => {
      totalEase += card.easeFactor || this.DEFAULT_EASE_FACTOR;
      totalReviews += card.reviewCount || 0;
      totalCorrect += card.correctCount || 0;

      if ((card.masteryLevel || 0) >= 90 && (card.repetitions || 0) >= 4) {
        masteredCount++;
      } else if (!card.lastReviewedAt || (card.reviewCount || 0) === 0) {
        learningCount++;
        dueCount++;
      } else {
        const dueDate = card.nextReviewDate ? new Date(card.nextReviewDate).getTime() : 0;
        if (dueDate <= now) {
          dueCount++;
          if (now - dueDate > 24 * 60 * 60 * 1000) {
            overdueCount++;
          }
        } else {
          reviewCount++;
          if (!earliestFutureDate || dueDate < earliestFutureDate) {
            earliestFutureDate = dueDate;
          }
        }
      }
    });

    const retentionRate = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : 100;

    return {
      dueCount,
      overdueCount,
      learningCount,
      reviewCount,
      masteredCount,
      avgEaseFactor: Number((totalEase / cards.length).toFixed(2)),
      retentionRatePercent: retentionRate,
      nextScheduledDate: earliestFutureDate ? new Date(earliestFutureDate).toISOString() : undefined,
    };
  }
}

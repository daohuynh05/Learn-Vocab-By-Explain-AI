import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { StudyStage, VocabWord } from '@/lib/types';

const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 180,
    enable_fuzz: true,
  })
);

export type FsrsRating = 1 | 2 | 3 | 4;

/**
 * Convert a VocabWord's stored FSRS fields into a ts-fsrs Card object.
 */
export function wordToFsrsCard(word: VocabWord): Card {
  if (word.fsrsReps === 0 && !word.lastReviewAt) {
    return createEmptyCard(new Date(word.createdAt));
  }

  return {
    due: new Date(word.nextReviewAt),
    stability: word.fsrsStability || 0,
    difficulty: word.fsrsDifficulty || 0,
    elapsed_days: word.fsrsElapsedDays || 0,
    scheduled_days: word.fsrsScheduledDays || 0,
    learning_steps: 0,
    reps: word.fsrsReps || 0,
    lapses: word.fsrsLapses || 0,
    state: (word.fsrsState as State) ?? State.New,
    last_review: word.lastReviewAt ? new Date(word.lastReviewAt) : undefined,
  };
}

/**
 * Map FSRS memory stability & reps into Mochi-style 5 intuitive mastery levels (1..5).
 */
export function computeMasteryLevel(card: Card): 1 | 2 | 3 | 4 | 5 {
  if (card.reps === 0 || card.state === State.New || card.state === State.Relearning) {
    return 1;
  }
  const stabilityDays = card.stability || 0;
  if (stabilityDays < 2) return 1;
  if (stabilityDays < 6) return 2;
  if (stabilityDays < 15) return 3;
  if (stabilityDays < 35) return 4;
  return 5;
}

/**
 * Pick the scientifically appropriate stage based on the word's current mastery level:
 * - Level 1 (New / Recognition): Flashcard + Active Recall Typing
 * - Level 2 (Comprehension): Explain-to-AI (Feynman Technique)
 * - Level 3 (Application): Sentence Building with Naturalness feedback
 * - Level 4-5 (Mastery): Explain-to-AI or Sentence Synthesis (plus Daily 5-word challenges)
 */
export function recommendedStageForWord(word: VocabWord): StudyStage {
  if (word.fsrsReps === 0 || word.masteryLevel <= 1) {
    return 'flashcard_recall';
  }
  if (word.masteryLevel === 2) {
    return 'explain_ai';
  }
  if (word.masteryLevel === 3) {
    return 'sentence';
  }
  return word.fsrsReps % 2 === 0 ? 'sentence' : 'explain_ai';
}

export function scheduleNextReview(word: VocabWord, rating: FsrsRating, now = new Date()) {
  const card = wordToFsrsCard(word);
  const grade = rating as Grade;
  const result = scheduler.next(card, now, grade);
  const nextCard = result.card;
  const masteryLevel = computeMasteryLevel(nextCard);

  return {
    masteryLevel,
    fsrsState: Number(nextCard.state),
    fsrsStability: Number(nextCard.stability.toFixed(4)),
    fsrsDifficulty: Number(nextCard.difficulty.toFixed(4)),
    fsrsElapsedDays: nextCard.elapsed_days,
    fsrsScheduledDays: nextCard.scheduled_days,
    fsrsReps: nextCard.reps,
    fsrsLapses: nextCard.lapses,
    lastReviewAt: now.toISOString(),
    nextReviewAt: nextCard.due.toISOString(),
  };
}

export function previewIntervals(word: VocabWord, now = new Date()): Record<FsrsRating, string> {
  const card = wordToFsrsCard(word);
  const ratings: FsrsRating[] = [1, 2, 3, 4];
  const output = {} as Record<FsrsRating, string>;

  for (const r of ratings) {
    const nextDue = scheduler.next(card, now, r as Grade).card.due;
    output[r] = formatRelativeInterval(nextDue.getTime() - now.getTime());
  }
  return output;
}

export function formatRelativeInterval(diffMs: number): string {
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `${mins} phút`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ngày`;
  const months = Math.round(days / 30);
  return `${months} tháng`;
}

export function isWordDue(word: VocabWord, now = new Date()): boolean {
  if (word.archived) return false;
  return new Date(word.nextReviewAt).getTime() <= now.getTime();
}

export function ratingFromVerdict(verdict: 'accurate' | 'partial' | 'incorrect'): FsrsRating {
  if (verdict === 'accurate') return Rating.Good as FsrsRating;
  if (verdict === 'partial') return Rating.Hard as FsrsRating;
  return Rating.Again as FsrsRating;
}

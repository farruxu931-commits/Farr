import type { MistakeRecord, ReviewRating, VocabItem } from "@/src/types/ielts";
import { clampNum, getTodayDateKey } from "@/src/lib/validation";

const DAY_MS = 24 * 60 * 60 * 1000;

export const MASTERY_LABELS: Record<number, string> = {
  0: "New",
  1: "Seen",
  2: "Familiar",
  3: "Developing",
  4: "Active",
  5: "Mastered",
};

export const ACADEMIC_TOPICS = [
  "Environment & Climate",
  "Urban Architecture",
  "Cognitive Psychology",
  "Education & Learning",
  "Public Health",
  "Technology & Society",
  "Cultural Heritage",
  "Economics & Work",
] as const;

export const MISTAKE_CATEGORY_LABELS: Record<string, string> = {
  vocabulary: "Vocabulary",
  spelling: "Spelling",
  grammar: "Grammar",
  reading_inference: "Reading Inference",
  collocation: "Collocation",
};

export interface SrsResult {
  masteryLevel: number;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  timesCorrect: number;
  timesIncorrect: number;
  nextReviewAtMs: number;
  lastReviewedAtMs: number;
}

/**
 * SM-2 inspired adaptive scheduler.
 * Keeps frequently forgotten words cycling closely until active recall stabilizes.
 */
export function computeNextReview(item: VocabItem, rating: ReviewRating, nowMs: number = Date.now()): SrsResult {
  let ef = item.easeFactor || 2.5;
  let interval = item.intervalDays || 0;
  let reps = item.repetitions || 0;
  let lapses = item.lapses || 0;
  let mastery = item.masteryLevel || 0;
  let correct = item.timesCorrect || 0;
  let incorrect = item.timesIncorrect || 0;

  if (rating === "again" || rating === "incorrect") {
    reps = 0;
    interval = 0; // Review again soon (10 min cooldown or tomorrow in queue)
    lapses += 1;
    incorrect += 1;
    ef = clampNum(ef - 0.2, 1.3, 3.5);
    mastery = Math.max(1, mastery - 1);
    return {
      masteryLevel: mastery,
      easeFactor: Number(ef.toFixed(2)),
      intervalDays: interval,
      repetitions: reps,
      lapses,
      timesCorrect: correct,
      timesIncorrect: incorrect,
      nextReviewAtMs: nowMs + 10 * 60 * 1000,
      lastReviewedAtMs: nowMs,
    };
  }

  correct += 1;
  if (rating === "hard") {
    ef = clampNum(ef - 0.12, 1.3, 3.5);
    interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    reps += 1;
    mastery = Math.min(5, Math.max(1, mastery));
  } else if (rating === "good" || rating === "correct") {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 3;
    else if (reps === 2) interval = 6;
    else interval = Math.max(2, Math.round(interval * ef));
    reps += 1;
    mastery = Math.min(5, mastery + 1);
  } else if (rating === "easy") {
    ef = clampNum(ef + 0.15, 1.3, 3.5);
    if (reps === 0) interval = 3;
    else if (reps === 1) interval = 6;
    else interval = Math.max(4, Math.round(interval * ef * 1.3));
    reps += 1;
    mastery = Math.min(5, mastery + (mastery < 4 ? 2 : 1));
  }

  return {
    masteryLevel: mastery,
    easeFactor: Number(ef.toFixed(2)),
    intervalDays: clampNum(interval, 0, 3650),
    repetitions: clampNum(reps, 0, 10000),
    lapses: clampNum(lapses, 0, 10000),
    timesCorrect: clampNum(correct, 0, 10000),
    timesIncorrect: clampNum(incorrect, 0, 10000),
    nextReviewAtMs: nowMs + interval * DAY_MS,
    lastReviewedAtMs: nowMs,
  };
}

export function isDueForReview(item: VocabItem, nowMs: number = Date.now()): boolean {
  return item.nextReviewAtMs <= nowMs || item.masteryLevel === 0;
}

export function getDueWords(vocab: VocabItem[], nowMs: number = Date.now()): VocabItem[] {
  return vocab
    .filter((w) => isDueForReview(w, nowMs))
    .sort((a, b) => {
      // Prioritize frequently forgotten words, then overdue timestamp
      if (b.lapses !== a.lapses) return b.lapses - a.lapses;
      return a.nextReviewAtMs - b.nextReviewAtMs;
    });
}

export function getAdaptiveTargetWords(vocab: VocabItem[], count = 5): VocabItem[] {
  const nowMs = Date.now();
  const sorted = [...vocab].sort((a, b) => {
    const aDue = isDueForReview(a, nowMs) ? 1 : 0;
    const bDue = isDueForReview(b, nowMs) ? 1 : 0;
    if (bDue !== aDue) return bDue - aDue;
    if (b.lapses !== a.lapses) return b.lapses - a.lapses;
    if (a.masteryLevel !== b.masteryLevel) return a.masteryLevel - b.masteryLevel;
    return a.timesSeenInReading - b.timesSeenInReading;
  });
  return sorted.slice(0, count);
}

export function getForgottenWords(vocab: VocabItem[]): VocabItem[] {
  return vocab
    .filter((w) => w.lapses > 0 || w.timesIncorrect > 0)
    .sort((a, b) => b.lapses * 2 + b.timesIncorrect - (a.lapses * 2 + a.timesIncorrect));
}

export function computeNextStreak(lastStudyDate: string, currentStreak: number): {
  streakDays: number;
  lastStudyDate: string;
} {
  const today = getTodayDateKey();
  if (lastStudyDate === today) {
    return { streakDays: Math.max(1, currentStreak), lastStudyDate: today };
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getTodayDateKey(yesterday);
  if (lastStudyDate === yesterdayKey) {
    return { streakDays: currentStreak + 1, lastStudyDate: today };
  }
  return { streakDays: 1, lastStudyDate: today };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 0) return "Today";
  if (days === 1) return "In 1 day";
  return `In ${days} days`;
}

export function getActiveMistakes(mistakes: MistakeRecord[]): MistakeRecord[] {
  return mistakes
    .filter((m) => m.status === "active")
    .sort((a, b) => {
      if (b.occurrences !== a.occurrences) return b.occurrences - a.occurrences;
      return b.lastOccurredAtMs - a.lastOccurredAtMs;
    });
}

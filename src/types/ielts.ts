export type AppRoute = "dashboard" | "reading" | "vocabulary" | "review" | "mistakes" | "account";

export type VocabSource = "starter" | "reading" | "manual";

export type MistakeCategory =
  | "vocabulary"
  | "spelling"
  | "grammar"
  | "reading_inference"
  | "collocation";

export type ReviewActivityType =
  | "vocab_review"
  | "spelling_check"
  | "reading_exposure"
  | "reading_answer";

export type ReviewRating = "again" | "hard" | "good" | "easy" | "correct" | "incorrect";

export type QuestionType =
  | "true_false_ng"
  | "multiple_choice"
  | "vocab_context"
  | "sentence_completion";

export interface UserProfile {
  uid: string;
  displayName: string;
  targetBand: number;
  examDate: string;
  dailyWordGoal: number;
  preferredTopics: string[];
  starterSeeded: boolean;
  streakDays: number;
  lastStudyDate: string;
  totalReadingCompleted: number;
  totalReviewsCompleted: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VocabItem {
  id: string;
  ownerId: string;
  word: string;
  partOfSpeech: string;
  definition: string;
  exampleSentence: string;
  collocations: string[];
  synonyms: string[];
  commonMistake: string;
  memoryHook: string;
  topic: string;
  bandLevel: string;
  masteryLevel: number; // 0..5
  easeFactor: number; // 1.3..3.5
  intervalDays: number;
  repetitions: number;
  lapses: number;
  timesSeenInReading: number;
  timesCorrect: number;
  timesIncorrect: number;
  nextReviewAtMs: number;
  lastReviewedAtMs: number;
  source: VocabSource;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MistakeRecord {
  id: string;
  ownerId: string;
  category: MistakeCategory;
  targetWord: string;
  promptContext: string;
  studentAnswer: string;
  correctAnswer: string;
  patternSummary: string;
  memoryTip: string;
  occurrences: number;
  lastOccurredAtMs: number;
  status: "active" | "resolved";
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReadingQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  targetWord: string;
  evidenceQuote: string;
}

export interface ReadingSession {
  id: string;
  ownerId: string;
  title: string;
  topic: string;
  bandTarget: number;
  passage: string;
  recycledWords: string[];
  targetMistakeNote: string;
  questionsCount: number;
  correctCount: number;
  status: "in_progress" | "completed";
  completedAtMs: number;
  questions: ReadingQuestion[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReviewLog {
  id: string;
  ownerId: string;
  wordId: string;
  word: string;
  activityType: ReviewActivityType;
  rating: ReviewRating;
  dateKey: string;
  createdAt?: unknown;
}

export interface AiExplanation {
  verdictSummary: string;
  whyExplanation: string;
  correctAnswer: string;
  evidenceQuote: string;
  howToRemember: string;
  similarVocabulary: string[];
  commonMistakePattern: string;
  historyConnection: string;
  suggestedMistakeCategory: MistakeCategory;
  patternSummary: string;
}

export interface EnrichedWordDraft {
  word: string;
  partOfSpeech: string;
  definition: string;
  exampleSentence: string;
  collocations: string[];
  synonyms: string[];
  commonMistake: string;
  memoryHook: string;
  topic: string;
  bandLevel: string;
}

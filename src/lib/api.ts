import type { AiExplanation, EnrichedWordDraft, ReadingQuestion } from "@/src/types/ielts";

export interface GeneratedReadingPayload {
  title: string;
  topic: string;
  bandTarget: number;
  passage: string;
  recycledWords: string[];
  targetMistakeNote: string;
  questions: ReadingQuestion[];
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function generateAdaptiveReading(params: {
  targetBand: number;
  topic: string;
  targetWords: string[];
  recentMistakes: string[];
}): Promise<GeneratedReadingPayload> {
  return postJson<GeneratedReadingPayload>("/api/coach/reading", params);
}

export async function requestAiExplanation(params: {
  questionPrompt: string;
  passageExcerpt?: string;
  studentAnswer: string;
  correctAnswer: string;
  targetWord?: string;
  isCorrect: boolean;
  mode: "reading" | "review" | "spelling";
  pastMistakes: string[];
}): Promise<AiExplanation> {
  return postJson<AiExplanation>("/api/coach/explain", params);
}

export async function enrichVocabularyWord(params: {
  word: string;
  contextSentence?: string;
}): Promise<EnrichedWordDraft> {
  return postJson<EnrichedWordDraft>("/api/coach/enrich-word", params);
}

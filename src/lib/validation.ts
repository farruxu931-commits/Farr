// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const FIELD_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  dateKeyPattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  optionalDateKeyPattern: /^$|^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  displayNameMax: 100,
  emailMax: 200,
  examDateMax: 32,
  preferredTopicsMax: 8,
  wordMax: 60,
  partOfSpeechMax: 30,
  definitionMax: 400,
  exampleSentenceMax: 400,
  listTagsMax: 6,
  commonMistakeMax: 400,
  memoryHookMax: 400,
  topicMax: 80,
  vocabTopicMax: 60,
  bandLevelMax: 16,
  targetWordMax: 80,
  promptContextMax: 500,
  answerMax: 300,
  patternSummaryMax: 300,
  memoryTipMax: 500,
  sessionTitleMax: 180,
  passageMax: 6000,
  recycledWordsMax: 12,
  targetMistakeNoteMax: 300,
  questionsMax: 8,
  logWordMax: 80,
} as const;

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function clampStrList(items: string[], maxItems: number, maxLen: number): string[] {
  return items
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function slugifyWordId(word: string): string {
  const slug = word
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return slug || `word_${Date.now()}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getPastDateKeys(days: number): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    out.push(getTodayDateKey(d));
  }
  return out;
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { requestAiExplanation } from "@/src/lib/api";
import {
  getActiveMistakes,
  getDueWords,
  MASTERY_LABELS,
} from "@/src/lib/srs";
import { ExplanationCard } from "@/src/components/ExplanationCard";
import type { AiExplanation, ReviewRating, VocabItem } from "@/src/types/ielts";

type ReviewMode = "meaning" | "spelling";

function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\b${escaped}\\w*\\b`, "gi");
  if (regex.test(sentence)) {
    return sentence.replace(regex, "________");
  }
  return `${sentence} (Target word: ________)`;
}

export function ReviewView() {
  const {
    vocab,
    mistakes,
    recordVocabReview,
    logOrIncrementMistake,
    setActiveRoute,
    loadStarterPack,
  } = useApp();

  const [mode, setMode] = useState<ReviewMode>("meaning");
  const [practiceAll, setPracticeAll] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [spellingInput, setSpellingInput] = useState("");
  const [spellingResult, setSpellingResult] = useState<"idle" | "correct" | "incorrect">("idle");
  const [completedCount, setCompletedCount] = useState(0);
  const [savingRating, setSavingRating] = useState(false);

  const [aiExplanation, setAiExplanation] = useState<AiExplanation | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const queue: VocabItem[] = useMemo(() => {
    const due = getDueWords(vocab);
    if (practiceAll) {
      return [...due, ...vocab.filter((w) => !due.some((d) => d.id === w.id))];
    }
    return due;
  }, [vocab, practiceAll]);

  const activeMistakes = useMemo(() => getActiveMistakes(mistakes), [mistakes]);
  const currentCard = queue[currentIndex] || null;

  function resetCardState() {
    setRevealed(false);
    setSpellingInput("");
    setSpellingResult("idle");
    setAiExplanation(null);
    setExplainError(null);
  }

  async function handleAskAiExplain(isCorrect: boolean, studentAns: string) {
    if (!currentCard) return;
    setExplaining(true);
    setExplainError(null);
    try {
      const result = await requestAiExplanation({
        questionPrompt:
          mode === "spelling"
            ? `Spell the word meaning: "${currentCard.definition}"`
            : `Recall the meaning and academic usage of "${currentCard.word}"`,
        passageExcerpt: currentCard.exampleSentence,
        studentAnswer: studentAns || "(Asked for coach guidance)",
        correctAnswer:
          mode === "spelling" ? currentCard.word : currentCard.definition,
        targetWord: currentCard.word,
        isCorrect,
        mode: mode === "spelling" ? "spelling" : "review",
        pastMistakes: activeMistakes
          .slice(0, 5)
          .map((m) => `${m.category} (${m.occurrences}x): ${m.patternSummary}`),
      });
      setAiExplanation(result);
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : "Could not load explanation.");
    } finally {
      setExplaining(false);
    }
  }

  async function handleCheckSpelling(e: React.FormEvent) {
    e.preventDefault();
    if (!currentCard || !spellingInput.trim()) return;
    const isCorrect =
      spellingInput.trim().toLowerCase() === currentCard.word.trim().toLowerCase();
    setSpellingResult(isCorrect ? "correct" : "incorrect");
    setRevealed(true);
    if (!isCorrect) {
      await logOrIncrementMistake({
        category: "spelling",
        targetWord: currentCard.word,
        promptContext: currentCard.definition,
        studentAnswer: spellingInput.trim(),
        correctAnswer: currentCard.word,
        patternSummary: `Spelling slip on "${currentCard.word}" (wrote "${spellingInput.trim()}")`,
        memoryTip: currentCard.commonMistake || currentCard.memoryHook,
      });
      void handleAskAiExplain(false, spellingInput.trim());
    }
  }

  async function handleRate(rating: ReviewRating) {
    if (!currentCard) return;
    setSavingRating(true);
    try {
      await recordVocabReview(
        currentCard,
        rating,
        mode === "spelling" ? "spelling_check" : "vocab_review"
      );
      if (rating === "again") {
        await logOrIncrementMistake({
          category: "vocabulary",
          targetWord: currentCard.word,
          promptContext: currentCard.exampleSentence,
          studentAnswer: "Forgot during daily review",
          correctAnswer: currentCard.definition,
          patternSummary: `Repeatedly forgetting "${currentCard.word}"`,
          memoryTip: currentCard.memoryHook || currentCard.commonMistake,
        });
      }
      setCompletedCount((c) => c + 1);
      resetCardState();
      // When reviewing due queue, the updated item leaves the due queue automatically
      if (practiceAll) {
        setCurrentIndex((idx) => idx + 1);
      } else {
        setCurrentIndex(0);
      }
    } finally {
      setSavingRating(false);
    }
  }

  return (
    <main className="max-w-[900px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header + Mode Switch */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
            Daily Personalized Review · {queue.length} in queue · {completedCount} reviewed this session
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Active recall session
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setMode("meaning");
              resetCardState();
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === "meaning"
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Context &amp; meaning
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("spelling");
              resetCardState();
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === "spelling"
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Spelling check
          </button>
        </div>
      </section>

      {vocab.length === 0 ? (
        <section className="bg-surface border border-hairline rounded-xl p-10 text-center">
          <h2 className="font-display text-2xl font-medium text-ink mb-2">
            No vocabulary words to review yet
          </h2>
          <p className="text-sm text-ink-secondary mb-6 max-w-md mx-auto">
            Load the starter academic pack or add words in your Memory Vault to activate daily spaced reviews.
          </p>
          <button
            type="button"
            onClick={() => void loadStarterPack()}
            className="px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors"
          >
            Load 8 starter words
          </button>
        </section>
      ) : !currentCard ? (
        <section className="bg-surface border border-hairline rounded-xl p-10 text-center">
          <CheckCircle2 className="w-9 h-9 text-accent mx-auto mb-3" strokeWidth={1.6} />
          <h2 className="font-display text-2xl font-medium text-ink mb-2">
            All due reviews complete
          </h2>
          <p className="text-sm text-ink-secondary mb-6 max-w-md mx-auto">
            Your next review dates have been scheduled automatically based on your recall confidence. Now put these words to work in an adaptive reading passage.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveRoute("reading")}
              className="px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors"
            >
              Read adaptive passage
            </button>
            <button
              type="button"
              onClick={() => {
                setPracticeAll(true);
                setCurrentIndex(0);
                resetCardState();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-hairline rounded-lg text-ink hover:bg-surface-muted transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Practice full vault</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-surface border border-hairline rounded-xl p-6 sm:p-10 space-y-6">
          {/* Card Meta */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline text-xs font-mono text-ink-muted tabular-nums">
            <span>
              {currentCard.topic} · Band {currentCard.bandLevel} ·{" "}
              {MASTERY_LABELS[currentCard.masteryLevel]}
            </span>
            <span>
              Read {currentCard.timesSeenInReading}× · Lapses {currentCard.lapses}
            </span>
          </div>

          {/* Prompt */}
          {mode === "meaning" ? (
            <div className="space-y-4">
              <p className="text-xs text-ink-muted">
                Recall the meaning and one collocation before revealing
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-ink tracking-tight">
                {currentCard.word}
              </h2>
              <p className="text-sm text-ink-secondary">
                {currentCard.partOfSpeech}
              </p>
              {!revealed && (
                <p className="text-sm italic text-ink-secondary leading-relaxed pt-2">
                  Context: &ldquo;{currentCard.exampleSentence}&rdquo;
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-ink-muted">
                Type the exact academic word that fits this definition and context
              </p>
              <p className="font-display text-2xl font-medium text-ink leading-snug">
                {currentCard.definition}
              </p>
              <p className="text-sm italic text-ink-secondary leading-relaxed">
                &ldquo;{maskWordInSentence(currentCard.exampleSentence, currentCard.word)}&rdquo;
              </p>
              {spellingResult === "idle" && (
                <form onSubmit={(e) => void handleCheckSpelling(e)} className="flex flex-wrap gap-3 pt-2">
                  <input
                    type="text"
                    value={spellingInput}
                    onChange={(e) => setSpellingInput(e.target.value)}
                    placeholder="Type spelling..."
                    autoFocus
                    className="h-11 px-4 text-base bg-paper border border-hairline rounded-lg text-ink flex-1 min-w-[200px]"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap"
                  >
                    Check spelling
                  </button>
                </form>
              )}
              {spellingResult === "correct" && (
                <p className="text-sm font-medium text-accent">
                  Exact match: {currentCard.word}
                </p>
              )}
              {spellingResult === "incorrect" && (
                <p className="text-sm font-medium text-crimson-signal">
                  You typed &ldquo;{spellingInput}&rdquo; — correct spelling is &ldquo;{currentCard.word}&rdquo;. Logged to your spelling watchlist.
                </p>
              )}
            </div>
          )}

          {/* Reveal Button */}
          {!revealed && mode === "meaning" && (
            <div className="pt-4">
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="px-6 py-3 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors"
              >
                Show answer
              </button>
            </div>
          )}

          {/* Revealed Answer & Rating Controls */}
          {revealed && (
            <div className="pt-6 border-t border-hairline space-y-6">
              <div className="grid md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-2">
                  <p className="text-xs font-mono text-ink-muted">Definition</p>
                  <p className="text-ink leading-relaxed font-medium">
                    {currentCard.definition}
                  </p>
                  <p className="italic text-ink-secondary leading-relaxed pt-1">
                    &ldquo;{currentCard.exampleSentence}&rdquo;
                  </p>
                </div>
                <div className="space-y-2">
                  {currentCard.memoryHook && (
                    <>
                      <p className="text-xs font-mono text-ink-muted">Memory hook</p>
                      <p className="text-ink leading-relaxed">{currentCard.memoryHook}</p>
                    </>
                  )}
                  {currentCard.collocations.length > 0 && (
                    <p className="text-xs text-ink-secondary pt-2">
                      Collocations: {currentCard.collocations.join(" · ")}
                    </p>
                  )}
                  {currentCard.commonMistake && (
                    <p className="text-xs text-amber-signal pt-1">
                      Watch out: {currentCard.commonMistake}
                    </p>
                  )}
                </div>
              </div>

              {/* AI deep hint button */}
              {!aiExplanation && !explaining && (
                <button
                  type="button"
                  onClick={() =>
                    void handleAskAiExplain(
                      spellingResult === "correct",
                      spellingResult === "incorrect" ? spellingInput : ""
                    )
                  }
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Ask coach for a deeper explanation &amp; memory link
                </button>
              )}

              {explaining && (
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                  <span>Preparing personalized memory explanation...</span>
                </div>
              )}

              {explainError && (
                <p className="text-xs text-crimson-signal">{explainError}</p>
              )}

              {aiExplanation && (
                <ExplanationCard
                  explanation={aiExplanation}
                  isCorrect={spellingResult !== "incorrect"}
                  studentAnswer={spellingInput}
                />
              )}

              {/* SM-2 Rating Row */}
              <div className="pt-4 border-t border-hairline">
                <p className="text-xs font-mono text-ink-muted mb-3">
                  How easily did you recall this word?
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { rating: "again" as const, label: "Again", sub: "Review soon", tone: "hover:border-crimson-signal hover:text-crimson-signal" },
                    { rating: "hard" as const, label: "Hard", sub: "Shorter interval", tone: "hover:border-amber-signal hover:text-amber-signal" },
                    { rating: "good" as const, label: "Good", sub: "Standard pace", tone: "hover:border-accent hover:text-accent" },
                    { rating: "easy" as const, label: "Easy", sub: "Longer interval", tone: "hover:border-accent hover:text-accent" },
                  ].map((btn) => (
                    <button
                      key={btn.rating}
                      type="button"
                      disabled={savingRating}
                      onClick={() => void handleRate(btn.rating)}
                      className={`p-3 text-left rounded-lg border border-hairline bg-paper transition-colors disabled:opacity-50 ${btn.tone}`}
                    >
                      <p className="text-sm font-semibold">{btn.label}</p>
                      <p className="text-xs text-ink-muted mt-0.5">{btn.sub}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

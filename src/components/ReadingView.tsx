import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import {
  enrichVocabularyWord,
  generateAdaptiveReading,
  requestAiExplanation,
} from "@/src/lib/api";
import {
  ACADEMIC_TOPICS,
  getActiveMistakes,
  getAdaptiveTargetWords,
  MASTERY_LABELS,
} from "@/src/lib/srs";
import { ExplanationCard } from "@/src/components/ExplanationCard";
import type {
  AiExplanation,
  EnrichedWordDraft,
  ReadingQuestion,
  ReadingSession,
} from "@/src/types/ielts";

const QUESTION_TYPE_LABELS: Record<string, string> = {
  true_false_ng: "True / False / Not Given",
  multiple_choice: "Multiple Choice",
  vocab_context: "Vocabulary in Context",
  sentence_completion: "Sentence Completion",
};

function cleanClickedToken(raw: string): string {
  return raw.replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, "").trim();
}

export function ReadingView() {
  const {
    profile,
    vocab,
    mistakes,
    sessions,
    createReadingSession,
    completeReadingSession,
    addVocabWord,
    logOrIncrementMistake,
    notify,
  } = useApp();

  const [selectedTopic, setSelectedTopic] = useState<string>(
    profile?.preferredTopics?.[0] || ACADEMIC_TOPICS[0]
  );
  const [selectedBand, setSelectedBand] = useState<number>(profile?.targetBand || 7.5);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [activeSession, setActiveSession] = useState<ReadingSession | null>(null);
  const [highlightRecycled, setHighlightRecycled] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [explanations, setExplanations] = useState<Record<string, AiExplanation>>({});
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explainErrors, setExplainErrors] = useState<Record<string, string>>({});
  const [completing, setCompleting] = useState(false);

  // Word lookup drawer state
  const [selectedWordText, setSelectedWordText] = useState<string | null>(null);
  const [lookupDraft, setLookupDraft] = useState<EnrichedWordDraft | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [savingWord, setSavingWord] = useState(false);

  const adaptiveTargets = useMemo(() => getAdaptiveTargetWords(vocab, 5), [vocab]);
  const activeMistakes = useMemo(() => getActiveMistakes(mistakes).slice(0, 3), [mistakes]);

  const vocabByLower = useMemo(() => {
    const map = new Map<string, (typeof vocab)[number]>();
    for (const w of vocab) map.set(w.word.toLowerCase(), w);
    return map;
  }, [vocab]);

  const recycledLowerSet = useMemo(() => {
    if (!activeSession) return new Set<string>();
    return new Set(activeSession.recycledWords.map((w) => w.toLowerCase()));
  }, [activeSession]);

  async function handleGeneratePassage() {
    setGenerating(true);
    setGenError(null);
    try {
      const targetWords = adaptiveTargets.map((w) => w.word);
      const recentMistakeSummaries = activeMistakes.map(
        (m) => `${m.category}: ${m.patternSummary}${m.targetWord ? ` (${m.targetWord})` : ""}`
      );
      const generated = await generateAdaptiveReading({
        targetBand: selectedBand,
        topic: selectedTopic,
        targetWords,
        recentMistakes: recentMistakeSummaries,
      });
      const saved = await createReadingSession({
        title: generated.title,
        topic: generated.topic,
        bandTarget: generated.bandTarget,
        passage: generated.passage,
        recycledWords: generated.recycledWords,
        targetMistakeNote: generated.targetMistakeNote,
        questionsCount: generated.questions.length,
        questions: generated.questions,
      });
      setActiveSession(saved);
      setAnswers({});
      setCheckedMap({});
      setExplanations({});
      setExplainErrors({});
      setSelectedWordText(null);
      setLookupDraft(null);
      notify("Generated an adaptive reading passage using your learning memory.", "success");
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate reading passage.");
    } finally {
      setGenerating(false);
    }
  }

  function handleOpenSavedSession(session: ReadingSession) {
    setActiveSession(session);
    setAnswers({});
    setCheckedMap({});
    setExplanations({});
    setExplainErrors({});
    setSelectedWordText(null);
    setLookupDraft(null);
  }

  async function handleCheckQuestion(q: ReadingQuestion) {
    if (!activeSession) return;
    const chosen = answers[q.id];
    if (!chosen) return;
    const isCorrect = chosen.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
    setCheckedMap((prev) => ({ ...prev, [q.id]: true }));
    setExplainErrors((prev) => ({ ...prev, [q.id]: "" }));
    setExplainingId(q.id);

    try {
      const pastMistakeLines = activeMistakes.map(
        (m) => `${m.category} (${m.occurrences}x): ${m.patternSummary}`
      );
      const explanation = await requestAiExplanation({
        questionPrompt: q.prompt,
        passageExcerpt: activeSession.passage.slice(0, 1800),
        studentAnswer: chosen,
        correctAnswer: q.correctAnswer,
        targetWord: q.targetWord || activeSession.recycledWords[0] || "",
        isCorrect,
        mode: "reading",
        pastMistakes: pastMistakeLines,
      });
      setExplanations((prev) => ({ ...prev, [q.id]: explanation }));

      if (!isCorrect) {
        await logOrIncrementMistake({
          category: explanation.suggestedMistakeCategory,
          targetWord: q.targetWord || "",
          promptContext: q.prompt,
          studentAnswer: chosen,
          correctAnswer: q.correctAnswer,
          patternSummary: explanation.patternSummary,
          memoryTip: explanation.howToRemember,
        });
      }
    } catch (err) {
      setExplainErrors((prev) => ({
        ...prev,
        [q.id]:
          err instanceof Error
            ? err.message
            : "Could not load the tutor explanation right now.",
      }));
    } finally {
      setExplainingId(null);
    }
  }

  async function handleFinishSession() {
    if (!activeSession || activeSession.status === "completed") return;
    setCompleting(true);
    try {
      let correctCount = 0;
      for (const q of activeSession.questions) {
        const chosen = answers[q.id] || "";
        if (chosen.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
          correctCount += 1;
        }
      }
      await completeReadingSession({
        session: activeSession,
        correctCount,
        recycledWordsSeen: activeSession.recycledWords,
      });
      setActiveSession({
        ...activeSession,
        status: "completed",
        correctCount,
        completedAtMs: Date.now(),
      });
      notify(
        `Session complete: ${correctCount}/${activeSession.questions.length}. Word exposure counts updated.`,
        "success"
      );
    } finally {
      setCompleting(false);
    }
  }

  async function handleWordClick(rawToken: string, sentenceContext: string) {
    const cleaned = cleanClickedToken(rawToken);
    if (!cleaned || cleaned.length < 3) return;
    setSelectedWordText(cleaned);
    setLookupError(null);
    const existing = vocabByLower.get(cleaned.toLowerCase());
    if (existing) {
      setLookupDraft(null);
      return;
    }
    setLookupDraft(null);
    setLookupLoading(true);
    try {
      const draft = await enrichVocabularyWord({
        word: cleaned,
        contextSentence: sentenceContext.slice(0, 320),
      });
      setLookupDraft(draft);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Could not look up this word.");
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleSaveLookupWord() {
    if (!lookupDraft) return;
    setSavingWord(true);
    try {
      await addVocabWord(lookupDraft, "reading");
      setLookupDraft(null);
    } finally {
      setSavingWord(false);
    }
  }

  const allChecked =
    activeSession !== null &&
    activeSession.questions.length > 0 &&
    activeSession.questions.every((q) => Boolean(checkedMap[q.id]));

  const currentScore = useMemo(() => {
    if (!activeSession) return 0;
    return activeSession.questions.filter((q) => {
      const chosen = answers[q.id] || "";
      return checkedMap[q.id] && chosen.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
    }).length;
  }, [activeSession, answers, checkedMap]);

  const existingSelectedWord = selectedWordText
    ? vocabByLower.get(selectedWordText.toLowerCase()) || null
    : null;

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Top Studio Header */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-6 border-b border-hairline">
        <div className="max-w-2xl">
          <p className="text-xs font-mono text-ink-muted mb-2">
            Adaptive Reading Studio · Powered by your memory vault
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink mb-2">
            Reading exercises written for you
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            {adaptiveTargets.length > 0
              ? `Your next passage naturally weaves in ${adaptiveTargets.map((w) => w.word).join(", ")}${activeMistakes.length > 0 ? ` and quietly tests past mistakes like "${activeMistakes[0].patternSummary}".` : "."}`
              : "Add vocabulary words in your vault first—or generate a Band-calibrated passage now and click any word inside it to save it."}
          </p>
        </div>

        {/* Generation controls */}
        <div className="flex flex-wrap items-end gap-3 shrink-0">
          <label className="flex flex-col gap-1 text-xs text-ink-muted">
            Topic
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="h-10 px-3 text-sm text-ink bg-surface border border-hairline rounded-lg min-w-[190px]"
            >
              {ACADEMIC_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-muted">
            Band target
            <select
              value={selectedBand}
              onChange={(e) => setSelectedBand(Number(e.target.value))}
              className="h-10 px-3 text-sm font-mono text-ink bg-surface border border-hairline rounded-lg"
            >
              {[6.0, 6.5, 7.0, 7.5, 8.0, 8.5].map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGeneratePassage()}
            className="h-10 inline-flex items-center gap-2 px-5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Writing passage...</span>
              </>
            ) : (
              <span>Generate passage</span>
            )}
          </button>
        </div>
      </section>

      {genError && (
        <div className="rounded-xl border border-crimson-signal/30 bg-crimson-soft p-4 text-sm text-crimson-signal">
          {genError}
        </div>
      )}

      {/* Active Reading Session Workspace */}
      {activeSession ? (
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 cols: Passage + Word Inspector */}
          <div className="lg:col-span-7 space-y-5">
            <article className="bg-surface border border-hairline rounded-xl p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-hairline">
                <div>
                  <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
                    {activeSession.topic} · Band {activeSession.bandTarget.toFixed(1)} ·{" "}
                    {activeSession.status === "completed"
                      ? `Completed (${activeSession.correctCount}/${activeSession.questionsCount})`
                      : "In progress"}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                    {activeSession.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setHighlightRecycled((h) => !h)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-paper border border-hairline rounded-lg text-ink-secondary hover:text-ink transition-colors whitespace-nowrap shrink-0"
                >
                  {highlightRecycled ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>{highlightRecycled ? "Hide anchors" : "Show anchors"}</span>
                </button>
              </div>

              {activeSession.recycledWords.length > 0 && (
                <p className="mt-4 text-xs text-ink-muted leading-relaxed">
                  Memory words woven in:{" "}
                  <span className="text-ink font-medium">
                    {activeSession.recycledWords.join(" · ")}
                  </span>
                  . Click any word in the passage to inspect or save it.
                </p>
              )}

              <div className="mt-6 space-y-5 font-display text-[17px] leading-[1.78] text-ink max-w-[68ch]">
                {activeSession.passage
                  .split(/\n{2,}/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((paragraph, pIdx) => (
                    <p key={pIdx}>
                      {paragraph.split(/(\s+)/).map((part, tIdx) => {
                        if (/^\s+$/.test(part)) return part;
                        const cleaned = cleanClickedToken(part).toLowerCase();
                        const isRecycled =
                          highlightRecycled &&
                          cleaned.length > 0 &&
                          Array.from(recycledLowerSet).some(
                            (rw) =>
                              cleaned === rw ||
                              (rw.length >= 5 && cleaned.startsWith(rw.slice(0, rw.length - 1)))
                          );
                        const isSelected =
                          selectedWordText &&
                          cleaned === selectedWordText.toLowerCase();
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => void handleWordClick(part, paragraph)}
                            className={`inline text-left rounded-[3px] px-[1px] transition-colors ${
                              isSelected
                                ? "bg-accent text-white"
                                : isRecycled
                                ? "bg-accent-soft text-accent underline decoration-accent/50 underline-offset-4"
                                : "hover:bg-surface-muted"
                            }`}
                          >
                            {part}
                          </button>
                        );
                      })}
                    </p>
                  ))}
              </div>

              {activeSession.targetMistakeNote && (
                <p className="mt-6 pt-4 border-t border-hairline text-xs text-ink-secondary">
                  Coach focus: {activeSession.targetMistakeNote}
                </p>
              )}
            </article>

            {/* Word Inspector Panel */}
            {selectedWordText && (
              <div className="bg-surface border border-hairline rounded-xl p-6">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <p className="text-xs font-mono text-ink-muted mb-1">
                      {existingSelectedWord ? "In your memory vault" : "Word lookup"}
                    </p>
                    <h3 className="font-display text-2xl font-medium text-ink">
                      {selectedWordText}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close word lookup"
                    onClick={() => setSelectedWordText(null)}
                    className="p-1.5 text-ink-muted hover:text-ink rounded-md hover:bg-surface-muted"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {existingSelectedWord ? (
                  <div className="space-y-3 text-sm">
                    <p className="text-xs font-mono text-accent tabular-nums">
                      {existingSelectedWord.partOfSpeech} · Band {existingSelectedWord.bandLevel} ·{" "}
                      {MASTERY_LABELS[existingSelectedWord.masteryLevel]} · Seen{" "}
                      {existingSelectedWord.timesSeenInReading}× in reading
                    </p>
                    <p className="text-ink leading-relaxed">{existingSelectedWord.definition}</p>
                    <p className="text-ink-secondary italic">
                      &ldquo;{existingSelectedWord.exampleSentence}&rdquo;
                    </p>
                    {existingSelectedWord.memoryHook && (
                      <p className="text-xs text-ink-secondary pt-2 border-t border-hairline">
                        Memory hook: {existingSelectedWord.memoryHook}
                      </p>
                    )}
                  </div>
                ) : lookupLoading ? (
                  <div className="flex items-center gap-2 text-sm text-ink-secondary py-3">
                    <Loader2 className="w-4 h-4 animate-spin text-accent" />
                    <span>Building vocabulary card with collocations and memory hook...</span>
                  </div>
                ) : lookupError ? (
                  <p className="text-sm text-crimson-signal">{lookupError}</p>
                ) : lookupDraft ? (
                  <div className="space-y-3 text-sm">
                    <p className="text-xs font-mono text-ink-muted">
                      {lookupDraft.partOfSpeech} · Band {lookupDraft.bandLevel} · {lookupDraft.topic}
                    </p>
                    <p className="text-ink leading-relaxed">{lookupDraft.definition}</p>
                    <p className="text-ink-secondary italic">
                      &ldquo;{lookupDraft.exampleSentence}&rdquo;
                    </p>
                    {lookupDraft.collocations.length > 0 && (
                      <p className="text-xs text-ink-secondary">
                        Collocations: {lookupDraft.collocations.join(" · ")}
                      </p>
                    )}
                    {lookupDraft.commonMistake && (
                      <p className="text-xs text-amber-signal">
                        Watch out: {lookupDraft.commonMistake}
                      </p>
                    )}
                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={savingWord}
                        onClick={() => void handleSaveLookupWord()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors disabled:opacity-60"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{savingWord ? "Saving..." : "Save to memory vault"}</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Right 5 cols: Interactive IELTS Questions + 6-Part AI Explanations */}
          <div className="lg:col-span-5 space-y-5">
            {activeSession.questions.map((q, idx) => {
              const selected = answers[q.id] || "";
              const checked = Boolean(checkedMap[q.id]);
              const isCorrect =
                checked &&
                selected.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
              const explanation = explanations[q.id];
              const isExplaining = explainingId === q.id;
              const explainError = explainErrors[q.id];

              return (
                <div
                  key={q.id}
                  className="bg-surface border border-hairline rounded-xl p-6"
                >
                  <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
                    Question {idx + 1} · {QUESTION_TYPE_LABELS[q.type] || q.type}
                    {q.targetWord ? ` · ${q.targetWord}` : ""}
                  </p>
                  <p className="text-sm font-medium text-ink leading-relaxed mb-4">
                    {q.prompt}
                  </p>

                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const isChosen = selected === opt;
                      const isRightOpt =
                        opt.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                      let style =
                        "border-hairline bg-paper/50 text-ink hover:bg-surface-muted";
                      if (checked) {
                        if (isRightOpt) {
                          style = "border-accent bg-accent-soft text-accent font-medium";
                        } else if (isChosen && !isRightOpt) {
                          style =
                            "border-crimson-signal bg-crimson-soft text-crimson-signal font-medium";
                        } else {
                          style = "border-hairline bg-surface text-ink-muted";
                        }
                      } else if (isChosen) {
                        style = "border-accent bg-accent-soft text-ink font-medium";
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={checked}
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                          }
                          className={`w-full text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {!checked ? (
                    <button
                      type="button"
                      disabled={!selected}
                      onClick={() => void handleCheckQuestion(q)}
                      className="mt-4 px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors disabled:opacity-40"
                    >
                      Check &amp; explain
                    </button>
                  ) : (
                    <>
                      {isExplaining && (
                        <div className="mt-4 flex items-center gap-2 text-xs text-ink-secondary">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                          <span>
                            Connecting this answer to your past learning history...
                          </span>
                        </div>
                      )}
                      {explainError && (
                        <p className="mt-4 text-xs text-crimson-signal">{explainError}</p>
                      )}
                      {explanation && (
                        <ExplanationCard
                          explanation={explanation}
                          isCorrect={isCorrect}
                          studentAnswer={selected}
                        />
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {/* Session Finish Bar */}
            {activeSession.status !== "completed" && (
              <div className="bg-surface border border-hairline rounded-xl p-5 flex items-center justify-between gap-4">
                <div className="text-sm text-ink-secondary tabular-nums">
                  {allChecked
                    ? `Score so far: ${currentScore}/${activeSession.questions.length}`
                    : `Check all ${activeSession.questions.length} answers to complete this session.`}
                </div>
                <button
                  type="button"
                  disabled={!allChecked || completing}
                  onClick={() => void handleFinishSession()}
                  className="px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  {completing ? "Saving..." : "Complete mission"}
                </button>
              </div>
            )}

            {activeSession.status === "completed" && (
              <div className="bg-accent-soft border border-accent/25 rounded-xl p-5 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-accent shrink-0" />
                <p className="text-sm text-ink">
                  Reading completed ({activeSession.correctCount}/{activeSession.questionsCount}).
                  Recycled word exposures have been saved to your memory profile.
                </p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-surface border border-hairline rounded-xl p-10 text-center">
          <BookOpen className="w-8 h-8 text-accent mx-auto mb-3" strokeWidth={1.5} />
          <h2 className="font-display text-2xl font-medium text-ink mb-2">
            Ready to read your next adaptive passage
          </h2>
          <p className="text-sm text-ink-secondary max-w-lg mx-auto mb-6">
            Select a topic and band target above, then click &ldquo;Generate passage.&rdquo; We will pull your due and frequently forgotten words straight into an authentic Academic reading test.
          </p>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGeneratePassage()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors disabled:opacity-60"
          >
            {generating ? "Writing passage..." : "Generate my passage"}
          </button>
        </section>
      )}

      {/* Past Reading Sessions Archive */}
      {sessions.length > 0 && (
        <section className="pt-4">
          <h2 className="font-display text-xl font-medium text-ink mb-4">
            Recent adaptive passages
          </h2>
          <div className="bg-surface border border-hairline rounded-xl divide-y divide-hairline">
            {sessions.slice(0, 8).map((s) => (
              <div
                key={s.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm text-ink truncate">{s.title}</p>
                  <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                    {s.topic} · Band {s.bandTarget.toFixed(1)} ·{" "}
                    {s.status === "completed"
                      ? `Score ${s.correctCount}/${s.questionsCount}`
                      : "In progress"}
                    {s.recycledWords.length > 0
                      ? ` · Recycled: ${s.recycledWords.slice(0, 3).join(", ")}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenSavedSession(s)}
                  className="px-3.5 py-1.5 text-xs font-medium border border-hairline rounded-lg text-ink hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Open passage
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

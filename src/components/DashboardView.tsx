import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, CheckCircle2, RotateCcw } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import {
  getActiveMistakes,
  getAdaptiveTargetWords,
  getDueWords,
  getForgottenWords,
  MASTERY_LABELS,
  MISTAKE_CATEGORY_LABELS,
} from "@/src/lib/srs";
import { formatShortDate, getPastDateKeys, getTodayDateKey } from "@/src/lib/validation";

export function DashboardView() {
  const {
    profile,
    vocab,
    mistakes,
    sessions,
    reviewLogs,
    loadingData,
    setActiveRoute,
    loadStarterPack,
  } = useApp();
  const [seeding, setSeeding] = useState(false);

  const todayKey = getTodayDateKey();
  const dueWords = useMemo(() => getDueWords(vocab), [vocab]);
  const forgottenWords = useMemo(() => getForgottenWords(vocab).slice(0, 5), [vocab]);
  const activeMistakes = useMemo(() => getActiveMistakes(mistakes), [mistakes]);
  const adaptiveTargets = useMemo(() => getAdaptiveTargetWords(vocab, 4), [vocab]);

  const masteredCount = useMemo(
    () => vocab.filter((w) => w.masteryLevel >= 4).length,
    [vocab]
  );

  const reviewsToday = useMemo(
    () =>
      reviewLogs.filter(
        (log) =>
          log.dateKey === todayKey &&
          (log.activityType === "vocab_review" || log.activityType === "spelling_check")
      ).length,
    [reviewLogs, todayKey]
  );

  const readingCompletedToday = useMemo(
    () =>
      sessions.some((s) => {
        if (s.status !== "completed" || !s.completedAtMs) return false;
        return getTodayDateKey(new Date(s.completedAtMs)) === todayKey;
      }),
    [sessions, todayKey]
  );

  const readingAccuracy = useMemo(() => {
    const completed = sessions.filter((s) => s.status === "completed" && s.questionsCount > 0);
    if (completed.length === 0) return null;
    const totalQ = completed.reduce((acc, s) => acc + s.questionsCount, 0);
    const totalC = completed.reduce((acc, s) => acc + s.correctCount, 0);
    return Math.round((totalC / totalQ) * 100);
  }, [sessions]);

  // 7-day activity chart data
  const sevenDayData = useMemo(() => {
    const keys = getPastDateKeys(7);
    const map = new Map<string, number>();
    for (const k of keys) map.set(k, 0);
    for (const log of reviewLogs) {
      if (map.has(log.dateKey)) {
        map.set(log.dateKey, (map.get(log.dateKey) || 0) + 1);
      }
    }
    return keys.map((k) => ({ key: k, label: formatShortDate(k), count: map.get(k) || 0 }));
  }, [reviewLogs]);

  const maxDayCount = Math.max(4, ...sevenDayData.map((d) => d.count));

  // Mastery distribution
  const masteryBuckets = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const w of vocab) {
      const idx = Math.min(5, Math.max(0, Math.round(w.masteryLevel)));
      counts[idx] += 1;
    }
    return counts.map((count, level) => ({
      level,
      label: MASTERY_LABELS[level],
      count,
    }));
  }, [vocab]);

  const spotlightWord = adaptiveTargets[0] || null;
  const reviewGoal = Math.min(profile?.dailyWordGoal || 12, Math.max(1, dueWords.length || profile?.dailyWordGoal || 12));
  const reviewMissionDone = vocab.length > 0 && dueWords.length === 0;

  async function handleSeedStarter() {
    setSeeding(true);
    try {
      await loadStarterPack();
    } finally {
      setSeeding(false);
    }
  }

  if (loadingData && vocab.length === 0 && !profile) {
    return (
      <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12">
        <div className="h-8 w-64 bg-surface-muted rounded animate-pulse mb-4" />
        <div className="h-4 w-96 bg-surface-muted rounded animate-pulse mb-10" />
        <div className="grid sm:grid-cols-4 gap-4 mb-10">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-surface border border-hairline rounded-xl animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 space-y-10">
      {/* Header Greeting */}
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
            Target Band {(profile?.targetBand ?? 7.5).toFixed(1)} ·{" "}
            {profile?.examDate ? `Exam ${profile.examDate}` : "No exam date set"} ·{" "}
            {profile?.streakDays ?? 0} day streak
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Welcome back, {profile?.displayName || "Student"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!profile?.starterSeeded && vocab.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedStarter()}
              className="px-4 py-2.5 text-sm font-medium bg-surface border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {seeding ? "Loading pack..." : "Load 8 starter words"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveRoute("reading")}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <span>Start adaptive reading</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Starter onboarding strip when vault is empty */}
      {vocab.length === 0 && (
        <section className="bg-surface border border-hairline rounded-xl p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-mono text-accent mb-2">First step</p>
            <h2 className="font-display text-2xl font-medium text-ink mb-2">
              Seed your personal vocabulary memory
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Load 8 curated Band 7.0–8.0 academic words (including &ldquo;breathtaking&rdquo;, &ldquo;mitigate&rdquo;, and &ldquo;resilient&rdquo;), or add your own words inside Vocabulary. Every adaptive reading passage you generate will pull from this vault.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedStarter()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {seeding ? "Loading..." : "Load starter pack (8 words)"}
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute("vocabulary")}
              className="px-4 py-2.5 text-sm font-medium bg-surface border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap"
            >
              Add custom words
            </button>
          </div>
        </section>
      )}

      {/* 4-column Progress Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-hairline rounded-xl p-5">
          <p className="text-xs text-ink-muted mb-2">Words in memory</p>
          <p className="font-mono text-3xl font-semibold text-ink tabular-nums">{vocab.length}</p>
          <p className="text-xs text-ink-secondary mt-1.5 tabular-nums">
            {masteredCount} active or mastered
          </p>
        </div>

        <div className="bg-surface border border-hairline rounded-xl p-5">
          <p className="text-xs text-ink-muted mb-2">Due for review today</p>
          <p className="font-mono text-3xl font-semibold text-accent tabular-nums">
            {dueWords.length}
          </p>
          <p className="text-xs text-ink-secondary mt-1.5 tabular-nums">
            {reviewsToday} completed today
          </p>
        </div>

        <div className="bg-surface border border-hairline rounded-xl p-5">
          <p className="text-xs text-ink-muted mb-2">Reading accuracy</p>
          <p className="font-mono text-3xl font-semibold text-ink tabular-nums">
            {readingAccuracy !== null ? `${readingAccuracy}%` : "—"}
          </p>
          <p className="text-xs text-ink-secondary mt-1.5 tabular-nums">
            {profile?.totalReadingCompleted ?? 0} passages finished
          </p>
        </div>

        <div className="bg-surface border border-hairline rounded-xl p-5">
          <p className="text-xs text-ink-muted mb-2">Active mistake patterns</p>
          <p className="font-mono text-3xl font-semibold text-amber-signal tabular-nums">
            {activeMistakes.length}
          </p>
          <p className="text-xs text-ink-secondary mt-1.5 tabular-nums">
            Tracked for future lessons
          </p>
        </div>
      </section>

      {/* Main Split: Today's Personalized Mission + Activity Charts */}
      <section className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Today's Mission */}
        <div className="lg:col-span-7 bg-surface border border-hairline rounded-xl p-6 sm:p-7">
          <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-hairline">
            <div>
              <p className="text-xs font-mono text-ink-muted mb-1">Daily personalized plan</p>
              <h2 className="font-display text-2xl font-medium text-ink">
                Today&apos;s mission
              </h2>
            </div>
            <p className="text-xs font-mono text-ink-muted tabular-nums">
              ~20 min total
            </p>
          </div>

          <div className="divide-y divide-hairline">
            {/* Mission Item 1: Adaptive Reading */}
            <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-ink-muted">
                  {readingCompletedToday ? (
                    <CheckCircle2 className="w-5 h-5 text-accent" />
                  ) : (
                    <BookOpen className="w-5 h-5" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Adaptive reading exercise
                  </p>
                  <p className="text-sm text-ink-secondary mt-0.5">
                    {adaptiveTargets.length > 0
                      ? `Weaves in: ${adaptiveTargets.map((w) => w.word).join(", ")}`
                      : "Generate an Academic passage tailored to your band target."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoute("reading")}
                className="px-4 py-2 text-xs font-medium bg-surface border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                {readingCompletedToday ? "Read another" : "Start reading"}
              </button>
            </div>

            {/* Mission Item 2: Spaced Vocabulary Review */}
            <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-ink-muted">
                  {reviewMissionDone ? (
                    <CheckCircle2 className="w-5 h-5 text-accent" />
                  ) : (
                    <RotateCcw className="w-5 h-5" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Review {dueWords.length > 0 ? `${dueWords.length} due` : reviewGoal} vocabulary words
                  </p>
                  <p className="text-sm text-ink-secondary mt-0.5">
                    {forgottenWords.length > 0
                      ? `Prioritizing frequently missed: ${forgottenWords.slice(0, 3).map((w) => w.word).join(", ")}`
                      : "Context recall and spelling checks scheduled by your forgetting curve."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoute("review")}
                className="px-4 py-2 text-xs font-medium bg-surface border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                {dueWords.length > 0 ? "Start review" : "Practice vault"}
              </button>
            </div>

            {/* Mission Item 3: Mistake Watchlist Check */}
            <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-xs font-mono text-ink-muted w-5 text-center tabular-nums">
                  {activeMistakes.length}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Address recurring mistake patterns
                  </p>
                  <p className="text-sm text-ink-secondary mt-0.5">
                    {activeMistakes.length > 0
                      ? activeMistakes[0].patternSummary
                      : "No active mistake patterns logged yet. Answer a reading quiz to populate your coach memory."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoute("mistakes")}
                className="px-4 py-2 text-xs font-medium bg-surface border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Open watchlist
              </button>
            </div>
          </div>

          {/* Real-word reinforcement preview */}
          {spotlightWord && (
            <div className="mt-2 pt-5 border-t border-hairline">
              <p className="text-xs font-mono text-ink-muted mb-2">
                Word currently in your memory loop
              </p>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <span className="font-display text-xl font-medium text-ink">
                  {spotlightWord.word}
                </span>
                <span className="text-xs font-mono text-ink-secondary tabular-nums">
                  {MASTERY_LABELS[spotlightWord.masteryLevel] || "New"} · Seen in reading{" "}
                  {spotlightWord.timesSeenInReading}× · Lapses {spotlightWord.lapses}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                {[
                  { label: "Saved", done: true },
                  { label: "Read in context", done: spotlightWord.timesSeenInReading > 0 },
                  { label: "Active recall", done: spotlightWord.timesCorrect > 0 },
                  { label: "Mastered", done: spotlightWord.masteryLevel >= 4 },
                ].map((stage) => (
                  <div key={stage.label} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-full ${
                        stage.done ? "bg-accent" : "bg-surface-muted"
                      }`}
                    />
                    <p className={stage.done ? "text-ink font-medium" : "text-ink-muted"}>
                      {stage.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Retention Visuals */}
        <div className="lg:col-span-5 space-y-6">
          {/* 7-Day Review Activity SVG Chart */}
          <div className="bg-surface border border-hairline rounded-xl p-6">
            <div className="flex items-baseline justify-between mb-5">
              <h2 className="font-display text-lg font-medium text-ink">
                7-day recall activity
              </h2>
              <span className="text-xs font-mono text-ink-muted tabular-nums">
                {sevenDayData.reduce((a, b) => a + b.count, 0)} events
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
              {sevenDayData.map((d) => {
                const pct = d.count === 0 ? 4 : Math.max(12, Math.round((d.count / maxDayCount) * 100));
                const isToday = d.key === todayKey;
                return (
                  <div key={d.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                      {d.count > 0 ? d.count : ""}
                    </span>
                    <div className="w-full flex items-end justify-center flex-1">
                      <div
                        className={`w-full max-w-[28px] rounded-t-sm transition-all ${
                          d.count === 0
                            ? "bg-surface-muted"
                            : isToday
                            ? "bg-accent"
                            : "bg-accent/65"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] ${
                        isToday ? "font-semibold text-ink" : "text-ink-muted"
                      }`}
                    >
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mastery Stage Distribution */}
          <div className="bg-surface border border-hairline rounded-xl p-6">
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="font-display text-lg font-medium text-ink">
                Vocabulary mastery spread
              </h2>
              <span className="text-xs font-mono text-ink-muted tabular-nums">
                {vocab.length} total
              </span>
            </div>
            <div className="space-y-3">
              {masteryBuckets.map((b) => {
                const pct = vocab.length > 0 ? Math.round((b.count / vocab.length) * 100) : 0;
                return (
                  <div key={b.level} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-secondary">
                        {b.level}. {b.label}
                      </span>
                      <span className="font-mono text-ink tabular-nums">
                        {b.count} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          b.level >= 4
                            ? "bg-accent"
                            : b.level >= 2
                            ? "bg-accent/60"
                            : "bg-ink-muted/45"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Split: Frequently Forgotten Words + Recurring Mistakes */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-hairline rounded-xl p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display text-lg font-medium text-ink">
              Frequently forgotten words
            </h2>
            <button
              type="button"
              onClick={() => setActiveRoute("vocabulary")}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap"
            >
              View vault
            </button>
          </div>
          {forgottenWords.length === 0 ? (
            <p className="text-sm text-ink-secondary py-6">
              Words you miss during reviews or spelling checks will automatically surface here for extra reinforcement.
            </p>
          ) : (
            <div className="divide-y divide-hairline">
              {forgottenWords.map((w) => (
                <div key={w.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-display text-base font-medium text-ink truncate">
                      {w.word}
                    </p>
                    <p className="text-xs text-ink-secondary truncate">{w.definition}</p>
                  </div>
                  <p className="text-xs font-mono text-amber-signal whitespace-nowrap shrink-0 tabular-nums">
                    {w.lapses} {w.lapses === 1 ? "lapse" : "lapses"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-hairline rounded-xl p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display text-lg font-medium text-ink">
              Recurring mistakes watchlist
            </h2>
            <button
              type="button"
              onClick={() => setActiveRoute("mistakes")}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap"
            >
              Manage all
            </button>
          </div>
          {activeMistakes.length === 0 ? (
            <p className="text-sm text-ink-secondary py-6">
              Mistakes from reading questions and spelling drills are recorded here so future passages can help you break repeating habits.
            </p>
          ) : (
            <div className="divide-y divide-hairline">
              {activeMistakes.slice(0, 5).map((m) => (
                <div key={m.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{m.patternSummary}</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {MISTAKE_CATEGORY_LABELS[m.category] || m.category}
                      {m.targetWord ? ` · ${m.targetWord}` : ""}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-crimson-signal whitespace-nowrap shrink-0 tabular-nums">
                    {m.occurrences}×
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

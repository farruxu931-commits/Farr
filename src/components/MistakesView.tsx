import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Trash2 } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { MISTAKE_CATEGORY_LABELS } from "@/src/lib/srs";
import type { MistakeCategory } from "@/src/types/ielts";

type StatusFilter = "active" | "resolved" | "all";

export function MistakesView() {
  const { mistakes, setMistakeStatus, deleteMistake, setActiveRoute } = useApp();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [categoryFilter, setCategoryFilter] = useState<"all" | MistakeCategory>("all");

  const filtered = useMemo(() => {
    return mistakes
      .filter((m) => {
        if (statusFilter !== "all" && m.status !== statusFilter) return false;
        if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (b.occurrences !== a.occurrences) return b.occurrences - a.occurrences;
        return b.lastOccurredAtMs - a.lastOccurredAtMs;
      });
  }, [mistakes, statusFilter, categoryFilter]);

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
            Mistake Memory · {mistakes.filter((m) => m.status === "active").length} active patterns
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Recurring mistakes watchlist
          </h1>
          <p className="text-sm text-ink-secondary mt-2 max-w-2xl">
            Every slip from your reading quizzes and spelling checks is remembered here and gently re-tested in future passages and tutor explanations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveRoute("reading")}
          className="px-4 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          Practice weak spots
        </button>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
          {(["active", "resolved", "all"] as StatusFilter[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-xs text-ink-muted">
          Category
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as "all" | MistakeCategory)}
            className="h-9 px-3 text-xs text-ink bg-surface border border-hairline rounded-lg"
          >
            <option value="all">All categories</option>
            {Object.entries(MISTAKE_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Mistake List */}
      {filtered.length === 0 ? (
        <section className="bg-surface border border-hairline rounded-xl p-10 text-center">
          <h2 className="font-display text-xl font-medium text-ink mb-2">
            No mistake records here
          </h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            As you complete adaptive reading quizzes and spelling checks, repeated error patterns will automatically appear here.
          </p>
        </section>
      ) : (
        <section className="bg-surface border border-hairline rounded-xl divide-y divide-hairline">
          {filtered.map((m) => (
            <div key={m.id} className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-5">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono tabular-nums">
                  <span className="text-ink-muted">
                    {MISTAKE_CATEGORY_LABELS[m.category] || m.category}
                  </span>
                  {m.targetWord && (
                    <>
                      <span aria-hidden="true" className="text-ink-muted">·</span>
                      <span className="text-ink">{m.targetWord}</span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-ink-muted">·</span>
                  <span className={m.status === "resolved" ? "text-accent" : "text-crimson-signal"}>
                    {m.occurrences}× {m.status === "resolved" ? "resolved" : "recorded"}
                  </span>
                </div>

                <h3 className="font-display text-xl font-medium text-ink">
                  {m.patternSummary}
                </h3>

                {(m.studentAnswer || m.correctAnswer) && (
                  <p className="text-xs text-ink-secondary">
                    {m.studentAnswer && (
                      <>
                        Your answer:{" "}
                        <span className="text-crimson-signal font-medium">{m.studentAnswer}</span>
                      </>
                    )}
                    {m.studentAnswer && m.correctAnswer && " · "}
                    {m.correctAnswer && (
                      <>
                        Correct:{" "}
                        <span className="text-accent font-medium">{m.correctAnswer}</span>
                      </>
                    )}
                  </p>
                )}

                {m.memoryTip && (
                  <p className="text-sm text-ink-secondary leading-relaxed pt-1">
                    Memory tip: {m.memoryTip}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {m.status === "active" ? (
                  <button
                    type="button"
                    onClick={() => void setMistakeStatus(m, "resolved")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-hairline rounded-lg text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                    <span>Mark resolved</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void setMistakeStatus(m, "active")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-hairline rounded-lg text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reopen</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete mistake record"
                  onClick={() => void deleteMistake(m.id)}
                  className="p-1.5 text-ink-muted hover:text-crimson-signal rounded-lg hover:bg-crimson-soft transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

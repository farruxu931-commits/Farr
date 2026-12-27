import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { ACADEMIC_TOPICS } from "@/src/lib/srs";

export function AccountView() {
  const { user, profile, updateProfilePreferences, logout } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [targetBand, setTargetBand] = useState(profile?.targetBand || 7.5);
  const [examDate, setExamDate] = useState(profile?.examDate || "");
  const [dailyWordGoal, setDailyWordGoal] = useState(profile?.dailyWordGoal || 12);
  const [preferredTopics, setPreferredTopics] = useState<string[]>(
    profile?.preferredTopics || []
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setTargetBand(profile.targetBand);
    setExamDate(profile.examDate);
    setDailyWordGoal(profile.dailyWordGoal);
    setPreferredTopics(profile.preferredTopics);
  }, [profile]);

  function toggleTopic(topic: string) {
    setPreferredTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic].slice(0, 8)
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfilePreferences({
        displayName,
        targetBand,
        examDate,
        dailyWordGoal,
        preferredTopics,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="max-w-[800px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-2">Student Account</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Profile &amp; study goals
          </h1>
          <p className="text-sm text-ink-secondary mt-1">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-hairline rounded-lg text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </section>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-surface border border-hairline rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-5">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
            Display name
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={100}
              className="h-10 px-3 text-sm text-ink bg-paper border border-hairline rounded-lg"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
            Target IELTS band
            <select
              value={targetBand}
              onChange={(e) => setTargetBand(Number(e.target.value))}
              className="h-10 px-3 text-sm font-mono text-ink bg-paper border border-hairline rounded-lg"
            >
              {[5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0].map((b) => (
                <option key={b} value={b}>
                  Band {b.toFixed(1)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
            Planned exam date
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="h-10 px-3 text-sm font-mono text-ink bg-paper border border-hairline rounded-lg"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
            Daily vocabulary review goal
            <input
              type="number"
              min={5}
              max={30}
              value={dailyWordGoal}
              onChange={(e) => setDailyWordGoal(Number(e.target.value))}
              className="h-10 px-3 text-sm font-mono text-ink bg-paper border border-hairline rounded-lg tabular-nums"
            />
          </label>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-secondary mb-3">
            Preferred reading topics
          </p>
          <div className="flex flex-wrap gap-2">
            {ACADEMIC_TOPICS.map((t) => {
              const active = preferredTopics.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTopic(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? "bg-accent text-white border-accent"
                      : "bg-paper border-hairline text-ink-secondary hover:text-ink"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-hairline flex items-center justify-between gap-4">
          <p className="text-xs text-ink-muted tabular-nums">
            Total reviews: {profile?.totalReviewsCompleted ?? 0} · Readings completed:{" "}
            {profile?.totalReadingCompleted ?? 0}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save preferences"}
          </button>
        </div>
      </form>
    </main>
  );
}

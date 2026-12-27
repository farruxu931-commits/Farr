import { useState } from "react";
import { ArrowRight, BookOpen, Layers, MessageSquareText } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";

const HERO_IMG = "/src/assets/images/hero_ielts_study_1798389516315.jpg";
const READING_IMG = "/src/assets/images/reading_desk_editorial_1798389518125.jpg";
const ARCHIVE_IMG = "/src/assets/images/memory_archive_abstract_1798389517965.jpg";

function SafeEditorialImage({
  src,
  alt,
  className,
  fallbackTitle,
  kind,
}: {
  src: string;
  alt: string;
  className: string;
  fallbackTitle: string;
  kind: "study" | "reading" | "archive";
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-surface-muted via-accent-soft to-paper flex flex-col items-center justify-center p-8 text-center`}
      >
        {kind === "reading" ? (
          <BookOpen className="w-8 h-8 text-accent mb-3" strokeWidth={1.5} />
        ) : kind === "archive" ? (
          <Layers className="w-8 h-8 text-accent mb-3" strokeWidth={1.5} />
        ) : (
          <MessageSquareText className="w-8 h-8 text-accent mb-3" strokeWidth={1.5} />
        )}
        <span className="font-display text-lg text-ink">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

const LOOP_STEPS = [
  {
    day: "Day 1",
    stage: "Initial capture",
    detail: 'Learn "breathtaking" with academic collocations, spelling checks, and a personal memory hook.',
  },
  {
    day: "Day 2",
    stage: "Natural reading exposure",
    detail: 'An adaptive IELTS passage weaves "breathtaking" into an authentic paragraph on coastal planning.',
  },
  {
    day: "Day 4",
    stage: "Active recall check",
    detail: "Prompted in a fresh cloze sentence and spelling verification before the forgetting curve dips.",
  },
  {
    day: "Day 6",
    stage: "Mistake reinforcement",
    detail: "If missed, the coach explains why, links similar vocabulary, and references your earlier slip.",
  },
];

export function LandingView() {
  const { signInWithGoogle } = useApp();

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-24">
      {/* Hero Split */}
      <section className="pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-mono text-ink-secondary mb-5">
            Personal IELTS Memory Coach · Reading &amp; Vocabulary
          </p>
          <h1 className="font-display text-[clamp(2.35rem,4.4vw,3.65rem)] leading-[1.08] font-semibold tracking-tight text-ink mb-6 max-w-xl">
            Stop forgetting the words you studied last week.
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-ink-secondary mb-8 max-w-lg">
            Most IELTS platforms serve disconnected lessons. Recall IELTS remembers every word you learn and every mistake you repeat—weaving them back into tomorrow&apos;s reading passages, daily reviews, and tutor explanations.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#memory-loop"
              className="px-4 py-3 text-sm font-medium text-ink hover:text-accent transition-colors whitespace-nowrap"
            >
              See how memory connects
            </a>
          </div>
          <p className="mt-6 text-xs text-ink-muted">
            Personal study history synced securely to your account · Built for IELTS Band 6.0 to 8.5+
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[300px] lg:min-h-[430px] rounded-xl overflow-hidden border border-hairline bg-surface">
            <SafeEditorialImage
              src={HERO_IMG}
              alt="Open academic notebook with fountain pen notes beside a reading lamp"
              fallbackTitle="Quiet focused study"
              kind="study"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Core Principle Strip */}
      <section
        id="method"
        className="border-t border-b border-hairline py-10 grid sm:grid-cols-3 gap-8"
      >
        <div>
          <p className="font-mono text-xs text-ink-muted mb-2 tabular-nums">01</p>
          <h2 className="font-display text-xl font-medium text-ink mb-2">
            Every lesson remembers the last
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Instead of asking what everyone should study today, Recall IELTS builds your mission around the words you are closest to forgetting.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-ink-muted mb-2 tabular-nums">02</p>
          <h2 className="font-display text-xl font-medium text-ink mb-2">
            Adaptive reading passages
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Each generated Academic passage embeds your due vocabulary naturally, moving words from passive recognition into active comprehension.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-ink-muted mb-2 tabular-nums">03</p>
          <h2 className="font-display text-xl font-medium text-ink mb-2">
            Feedback that never stops at &ldquo;Wrong&rdquo;
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Get six-part explanations detailing why an answer failed, passage evidence, memory hooks, paraphrases, and links to earlier mistakes.
          </p>
        </div>
      </section>

      {/* Memory Loop Timeline */}
      <section id="memory-loop" className="py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-mono text-ink-muted mb-3">Spaced reinforcement</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink mb-4">
            How a single word becomes active vocabulary
          </h2>
          <p className="text-base text-ink-secondary leading-relaxed">
            Encountering a word once gives recognition. Seeing it reappear naturally across reading, recall checks, and targeted explanations builds lasting fluency.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {LOOP_STEPS.map((step) => (
            <div
              key={step.day}
              className="bg-surface border border-hairline rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-xs text-accent mb-3 tabular-nums">
                  {step.day} · {step.stage}
                </p>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {step.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Reading & Archive Split */}
      <section id="reading" className="grid lg:grid-cols-2 gap-10 pb-16">
        <div className="bg-surface border border-hairline rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] overflow-hidden bg-surface-muted">
            <SafeEditorialImage
              src={READING_IMG}
              alt="Academic reading sheet with fountain pen and glasses on stone desk"
              fallbackTitle="Adaptive Reading Studio"
              kind="reading"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-8 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono text-ink-muted mb-2">
                Adaptive Reading · 4 IELTS question types
              </p>
              <h3 className="font-display text-2xl font-medium text-ink mb-3">
                Passages written around your weak spots
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Choose a topic and band target. We generate a fresh IELTS Academic passage weaving in your overdue vocabulary and gently re-testing patterns you missed before.
              </p>
            </div>
          </div>
        </div>

        <div id="feedback" className="bg-surface border border-hairline rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] overflow-hidden bg-surface-muted">
            <SafeEditorialImage
              src={ARCHIVE_IMG}
              alt="Archival index cards in walnut tray representing spaced repetition memory"
              fallbackTitle="Personal Memory Vault"
              kind="archive"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-8 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono text-ink-muted mb-2">
                Vocabulary Vault · Mistake Watchlist
              </p>
              <h3 className="font-display text-2xl font-medium text-ink mb-3">
                Click any word to remember it for good
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Tap unfamiliar words inside any reading passage to generate collocations, spelling warnings, and memory hooks—then schedule them automatically for daily review.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom quiet CTA */}
      <section className="border-t border-hairline pt-14 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink mb-1">
            Start building your personal IELTS memory today.
          </h2>
          <p className="text-sm text-ink-secondary">
            Includes a curated starter pack of 8 core Band 7.0–8.0 academic words you can load in one click.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Sign in with Google</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </main>
  );
}

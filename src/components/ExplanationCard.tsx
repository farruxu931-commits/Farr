import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { AiExplanation } from "@/src/types/ielts";
import { MISTAKE_CATEGORY_LABELS } from "@/src/lib/srs";

export function ExplanationCard({
  explanation,
  isCorrect,
  studentAnswer,
}: {
  explanation: AiExplanation;
  isCorrect: boolean;
  studentAnswer: string;
}) {
  return (
    <div className="mt-5 rounded-xl border border-hairline bg-surface p-6 space-y-5">
      {/* Verdict Header */}
      <div className="flex items-start gap-3 pb-4 border-b border-hairline">
        {isCorrect ? (
          <CheckCircle2 className="w-5 h-5 text-accent shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-crimson-signal shrink-0 mt-0.5" />
        )}
        <div className="min-w-0">
          <p className="text-xs font-mono text-ink-muted mb-1">
            {isCorrect ? "Correct answer" : "Needs attention"} ·{" "}
            {MISTAKE_CATEGORY_LABELS[explanation.suggestedMistakeCategory] || "Vocabulary"}
          </p>
          <p className="font-display text-lg font-medium text-ink leading-snug">
            {explanation.verdictSummary}
          </p>
        </div>
      </div>

      {/* Why + Correct Answer */}
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <h4 className="text-xs font-mono text-ink-muted mb-2">
            {isCorrect ? "Why this works" : "Why your answer missed"}
          </h4>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {explanation.whyExplanation}
          </p>
          {!isCorrect && studentAnswer && (
            <p className="mt-2 text-xs text-ink-muted">
              Your response: <span className="text-crimson-signal font-medium">{studentAnswer}</span>
            </p>
          )}
        </div>

        <div>
          <h4 className="text-xs font-mono text-ink-muted mb-2">Correct answer &amp; evidence</h4>
          <p className="text-sm font-semibold text-accent mb-2">
            {explanation.correctAnswer}
          </p>
          {explanation.evidenceQuote && (
            <p className="text-sm italic text-ink-secondary leading-relaxed">
              &ldquo;{explanation.evidenceQuote}&rdquo;
            </p>
          )}
        </div>
      </div>

      {/* Memory Hook + Common Mistake */}
      <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-hairline">
        <div>
          <h4 className="text-xs font-mono text-ink-muted mb-2">How to remember it</h4>
          <p className="text-sm leading-relaxed text-ink">{explanation.howToRemember}</p>
        </div>

        <div>
          <h4 className="text-xs font-mono text-ink-muted mb-2">Common exam trap</h4>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {explanation.commonMistakePattern}
          </p>
        </div>
      </div>

      {/* Similar Vocabulary + History Connection */}
      <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-hairline">
        <div>
          <h4 className="text-xs font-mono text-ink-muted mb-2">Similar IELTS vocabulary</h4>
          <p className="text-sm text-ink leading-relaxed">
            {explanation.similarVocabulary.length > 0
              ? explanation.similarVocabulary.join(" · ")
              : "Review core synonyms in your Vocabulary Vault."}
          </p>
        </div>

        <div>
          <h4 className="text-xs font-mono text-ink-muted mb-2">Connection to your history</h4>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {explanation.historyConnection}
          </p>
        </div>
      </div>
    </div>
  );
}

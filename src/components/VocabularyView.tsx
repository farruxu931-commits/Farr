import { useMemo, useState } from "react";
import { Loader2, Plus, Search, Trash2 } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { enrichVocabularyWord } from "@/src/lib/api";
import {
  ACADEMIC_TOPICS,
  formatIntervalLabel,
  isDueForReview,
  MASTERY_LABELS,
} from "@/src/lib/srs";
import type { EnrichedWordDraft } from "@/src/types/ielts";

type VaultFilter = "all" | "due" | "forgotten" | "mastered";

export function VocabularyView() {
  const { profile, vocab, addVocabWord, deleteVocabWord, loadStarterPack, setActiveRoute } =
    useApp();

  const [filter, setFilter] = useState<VaultFilter>("all");
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [wordInput, setWordInput] = useState("");
  const [partOfSpeech, setPartOfSpeech] = useState("adjective");
  const [definition, setDefinition] = useState("");
  const [exampleSentence, setExampleSentence] = useState("");
  const [collocationsText, setCollocationsText] = useState("");
  const [synonymsText, setSynonymsText] = useState("");
  const [commonMistake, setCommonMistake] = useState("");
  const [memoryHook, setMemoryHook] = useState("");
  const [topic, setTopic] = useState<string>(ACADEMIC_TOPICS[0]);
  const [bandLevel, setBandLevel] = useState("7.0");

  const [enriching, setEnriching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredVocab = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vocab.filter((item) => {
      if (filter === "due" && !isDueForReview(item)) return false;
      if (filter === "forgotten" && item.lapses === 0 && item.timesIncorrect === 0) return false;
      if (filter === "mastered" && item.masteryLevel < 4) return false;
      if (q) {
        return (
          item.word.toLowerCase().includes(q) ||
          item.definition.toLowerCase().includes(q) ||
          item.topic.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [vocab, filter, search]);

  async function handleAutoFill() {
    if (!wordInput.trim()) {
      setFormError("Type a word or phrase first so the coach can build the card.");
      return;
    }
    setFormError(null);
    setEnriching(true);
    try {
      const enriched = await enrichVocabularyWord({ word: wordInput.trim() });
      setWordInput(enriched.word);
      setPartOfSpeech(enriched.partOfSpeech);
      setDefinition(enriched.definition);
      setExampleSentence(enriched.exampleSentence);
      setCollocationsText(enriched.collocations.join(", "));
      setSynonymsText(enriched.synonyms.join(", "));
      setCommonMistake(enriched.commonMistake);
      setMemoryHook(enriched.memoryHook);
      setTopic(enriched.topic);
      setBandLevel(enriched.bandLevel);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not generate word details.");
    } finally {
      setEnriching(false);
    }
  }

  async function handleSaveWord(e: React.FormEvent) {
    e.preventDefault();
    if (!wordInput.trim() || !definition.trim() || !exampleSentence.trim()) {
      setFormError("Word, definition, and example sentence are required.");
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      const draft: EnrichedWordDraft = {
        word: wordInput.trim(),
        partOfSpeech: partOfSpeech.trim() || "word",
        definition: definition.trim(),
        exampleSentence: exampleSentence.trim(),
        collocations: collocationsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 6),
        synonyms: synonymsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 6),
        commonMistake: commonMistake.trim(),
        memoryHook: memoryHook.trim(),
        topic: topic.trim() || "General Academic",
        bandLevel: bandLevel.trim() || "7.0",
      };
      await addVocabWord(draft, "manual");
      setWordInput("");
      setDefinition("");
      setExampleSentence("");
      setCollocationsText("");
      setSynonymsText("");
      setCommonMistake("");
      setMemoryHook("");
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save vocabulary word.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
            Vocabulary Memory System · {vocab.length} saved words
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Memory vault
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!profile?.starterSeeded && (
            <button
              type="button"
              onClick={() => void loadStarterPack()}
              className="px-4 py-2.5 text-sm font-medium bg-surface border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap"
            >
              Load starter pack
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? "Close form" : "Add word"}</span>
          </button>
        </div>
      </section>

      {/* Add Word Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleSaveWord(e)}
          className="bg-surface border border-hairline rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-hairline">
            <div>
              <h2 className="font-display text-xl font-medium text-ink">
                Add a vocabulary word
              </h2>
              <p className="text-xs text-ink-secondary mt-1">
                Type a word and use AI auto-fill to generate collocations, spelling warnings, and a memory hook.
              </p>
            </div>
            <button
              type="button"
              disabled={enriching}
              onClick={() => void handleAutoFill()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-paper border border-hairline hover:bg-surface-muted text-ink rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {enriching && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />}
              <span>{enriching ? "Filling card..." : "Auto-fill with AI"}</span>
            </button>
          </div>

          {formError && (
            <p className="text-sm text-crimson-signal">{formError}</p>
          )}

          <div className="grid sm:grid-cols-4 gap-4">
            <label className="sm:col-span-2 flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Word or phrase
              <input
                type="text"
                value={wordInput}
                onChange={(e) => setWordInput(e.target.value)}
                maxLength={60}
                placeholder="e.g. breathtaking"
                className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Part of speech
              <input
                type="text"
                value={partOfSpeech}
                onChange={(e) => setPartOfSpeech(e.target.value)}
                maxLength={30}
                className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Band level
              <select
                value={bandLevel}
                onChange={(e) => setBandLevel(e.target.value)}
                className="h-10 px-3 text-sm font-mono text-ink bg-paper/60 border border-hairline rounded-lg"
              >
                {["6.0", "6.5", "7.0", "7.5", "8.0", "8.5"].map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
            Definition
            <input
              type="text"
              value={definition}
              onChange={(e) => setDefinition(e.target.value)}
              maxLength={400}
              placeholder="Clear academic meaning"
              className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
            Academic example sentence
            <textarea
              value={exampleSentence}
              onChange={(e) => setExampleSentence(e.target.value)}
              maxLength={400}
              rows={2}
              placeholder="Use the word naturally in an IELTS-level sentence"
              className="p-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Collocations (comma-separated)
              <input
                type="text"
                value={collocationsText}
                onChange={(e) => setCollocationsText(e.target.value)}
                placeholder="breathtaking scenery, breathtaking pace"
                className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Synonyms (comma-separated)
              <input
                type="text"
                value={synonymsText}
                onChange={(e) => setSynonymsText(e.target.value)}
                placeholder="astonishing, striking, remarkable"
                className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Common mistake / spelling note
              <input
                type="text"
                value={commonMistake}
                onChange={(e) => setCommonMistake(e.target.value)}
                maxLength={400}
                className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-secondary">
              Memory hook
              <input
                type="text"
                value={memoryHook}
                onChange={(e) => setMemoryHook(e.target.value)}
                maxLength={400}
                className="h-10 px-3 text-sm text-ink bg-paper/60 border border-hairline rounded-lg"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-sm text-ink-secondary hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save word"}
            </button>
          </div>
        </form>
      )}

      {/* Search + Segmented Filters */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start">
          {(
            [
              { id: "all", label: "All" },
              { id: "due", label: "Due today" },
              { id: "forgotten", label: "Forgotten" },
              { id: "mastered", label: "Active & Mastered" },
            ] as Array<{ id: VaultFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search word, topic, or meaning..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-surface border border-hairline rounded-lg text-ink"
          />
        </label>
      </section>

      {/* Vault List */}
      {filteredVocab.length === 0 ? (
        <section className="bg-surface border border-hairline rounded-xl p-10 text-center">
          <h2 className="font-display text-xl font-medium text-ink mb-2">
            {vocab.length === 0
              ? "Your memory vault is empty"
              : "No words match this filter"}
          </h2>
          <p className="text-sm text-ink-secondary mb-6 max-w-md mx-auto">
            {vocab.length === 0
              ? "Load the starter pack of 8 Band 7.0–8.0 words or add your own word above."
              : "Try switching back to All words or clearing your search."}
          </p>
          {vocab.length === 0 && (
            <button
              type="button"
              onClick={() => void loadStarterPack()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors"
            >
              Load 8 starter words
            </button>
          )}
        </section>
      ) : (
        <section className="bg-surface border border-hairline rounded-xl divide-y divide-hairline">
          {filteredVocab.map((item) => {
            const isExpanded = expandedId === item.id;
            const due = isDueForReview(item);
            return (
              <div key={item.id} className="p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="font-display text-xl font-medium text-ink">
                        {item.word}
                      </h3>
                      <span className="text-xs font-mono text-ink-muted">
                        {item.partOfSpeech} · Band {item.bandLevel} · {item.topic}
                      </span>
                    </div>
                    <p className="text-sm text-ink-secondary mt-1.5 leading-relaxed">
                      {item.definition}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs font-mono tabular-nums">
                      <span className="text-accent">
                        {MASTERY_LABELS[item.masteryLevel] || "New"} ({item.masteryLevel}/5)
                      </span>
                      <span aria-hidden="true" className="text-ink-muted">·</span>
                      <span className={due ? "text-amber-signal" : "text-ink-muted"}>
                        {due ? "Due now" : formatIntervalLabel(item.intervalDays)}
                      </span>
                      <span aria-hidden="true" className="text-ink-muted">·</span>
                      <span className="text-ink-muted">
                        Read {item.timesSeenInReading}×
                      </span>
                      {item.lapses > 0 && (
                        <>
                          <span aria-hidden="true" className="text-ink-muted">·</span>
                          <span className="text-amber-signal">
                            {item.lapses} {item.lapses === 1 ? "lapse" : "lapses"}
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="px-3 py-1.5 text-xs font-medium border border-hairline rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
                    >
                      {isExpanded ? "Hide notes" : "Memory notes"}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.word}`}
                      onClick={() => void deleteVocabWord(item.id)}
                      className="p-1.5 text-ink-muted hover:text-crimson-signal rounded-lg hover:bg-crimson-soft transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-5 pt-5 border-t border-hairline grid md:grid-cols-2 gap-5 text-sm">
                    <div>
                      <p className="text-xs font-mono text-ink-muted mb-1">Example sentence</p>
                      <p className="italic text-ink leading-relaxed">
                        &ldquo;{item.exampleSentence}&rdquo;
                      </p>
                      {item.collocations.length > 0 && (
                        <p className="mt-3 text-xs text-ink-secondary">
                          <span className="font-mono text-ink-muted">Collocations:</span>{" "}
                          {item.collocations.join(" · ")}
                        </p>
                      )}
                      {item.synonyms.length > 0 && (
                        <p className="mt-1.5 text-xs text-ink-secondary">
                          <span className="font-mono text-ink-muted">Synonyms:</span>{" "}
                          {item.synonyms.join(" · ")}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      {item.memoryHook && (
                        <div>
                          <p className="text-xs font-mono text-ink-muted mb-1">Memory hook</p>
                          <p className="text-ink leading-relaxed">{item.memoryHook}</p>
                        </div>
                      )}
                      {item.commonMistake && (
                        <div>
                          <p className="text-xs font-mono text-ink-muted mb-1">Common mistake</p>
                          <p className="text-amber-signal leading-relaxed">{item.commonMistake}</p>
                        </div>
                      )}
                      <p className="text-xs font-mono text-ink-muted tabular-nums pt-1">
                        Accuracy: {item.timesCorrect} correct / {item.timesIncorrect} incorrect · Source: {item.source}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {vocab.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setActiveRoute("review")}
            className="text-sm font-medium text-accent hover:underline"
          >
            Start daily spaced review
          </button>
        </div>
      )}
    </main>
  );
}

import type { VocabSource } from "@/src/types/ielts";

export interface StarterVocabSeed {
  word: string;
  partOfSpeech: string;
  definition: string;
  exampleSentence: string;
  collocations: string[];
  synonyms: string[];
  commonMistake: string;
  memoryHook: string;
  topic: string;
  bandLevel: string;
  source: VocabSource;
}

export const STARTER_VOCAB_PACK: StarterVocabSeed[] = [
  {
    word: "breathtaking",
    partOfSpeech: "adjective",
    definition: "Astonishing or awe-inspiring in beauty, scale, or quality.",
    exampleSentence: "Coastal planners sought to preserve the breathtaking ridge line while expanding public transit.",
    collocations: ["breathtaking scenery", "breathtaking pace", "breathtaking achievement"],
    synonyms: ["astonishing", "striking", "remarkable"],
    commonMistake: "Avoid writing 'breath-taking' inconsistently or using it for ordinary pleasant places in Task 1 academic reports.",
    memoryHook: "So impressive that it momentarily takes the breath out of your lungs.",
    topic: "Environment & Climate",
    bandLevel: "7.0",
    source: "starter",
  },
  {
    word: "mitigate",
    partOfSpeech: "verb",
    definition: "To make a problem, risk, or negative impact less severe or painful.",
    exampleSentence: "Expanding urban tree canopies can significantly mitigate extreme summer heat in dense neighborhoods.",
    collocations: ["mitigate the risk", "mitigate climate change", "mitigate the impact"],
    synonyms: ["alleviate", "lessen", "reduce"],
    commonMistake: "Do not add 'against' or 'for' after mitigate — it takes a direct object ('mitigate the effect', not 'mitigate against').",
    memoryHook: "Think 'mild gate' — placing a gate that softens an incoming storm.",
    topic: "Environment & Climate",
    bandLevel: "7.5",
    source: "starter",
  },
  {
    word: "resilient",
    partOfSpeech: "adjective",
    definition: "Able to recover quickly from difficulties, shocks, or changing conditions.",
    exampleSentence: "More resilient power grids combine local solar storage with flexible neighborhood distribution.",
    collocations: ["resilient infrastructure", "resilient economy", "resilient community"],
    synonyms: ["adaptable", "robust", "durable"],
    commonMistake: "Watch the spelling: r-e-s-i-l-i-e-n-t (ends in -ent, not -ant).",
    memoryHook: "Derived from Latin 'to leap back' — like bamboo bending in wind and springing upright.",
    topic: "Urban Architecture",
    bandLevel: "7.0",
    source: "starter",
  },
  {
    word: "cognitive",
    partOfSpeech: "adjective",
    definition: "Relating to mental processes such as memory, attention, reasoning, and perception.",
    exampleSentence: "Spaced retrieval imposes a manageable cognitive load that strengthens long-term memory traces.",
    collocations: ["cognitive load", "cognitive decline", "cognitive flexibility"],
    synonyms: ["mental", "intellectual", "perceptual"],
    commonMistake: "Watch the ending and spelling: c-o-g-n-i-t-i-v-e (not 'cognative').",
    memoryHook: "Shares the same root as 'recognize' — re-cognizing is literally thinking again.",
    topic: "Cognitive Psychology",
    bandLevel: "7.0",
    source: "starter",
  },
  {
    word: "ubiquitous",
    partOfSpeech: "adjective",
    definition: "Seeming to appear everywhere at the same time.",
    exampleSentence: "Because digital notifications have become ubiquitous, sustained deep reading requires deliberate habits.",
    collocations: ["ubiquitous presence", "increasingly ubiquitous", "ubiquitous technology"],
    synonyms: ["pervasive", "omnipresent", "widespread"],
    commonMistake: "Remember the 'u' right after 'q' and avoid saying 'very ubiquitous' (it is already an absolute adjective).",
    memoryHook: "Starts with 'ub-' like 'umbrella' — covering everywhere you look.",
    topic: "Technology & Society",
    bandLevel: "8.0",
    source: "starter",
  },
  {
    word: "scrutinize",
    partOfSpeech: "verb",
    definition: "To examine or inspect something closely and critically.",
    exampleSentence: "Researchers scrutinize survey wording carefully so subtle bias does not skew participant answers.",
    collocations: ["closely scrutinize", "scrutinize data", "scrutinize claims"],
    synonyms: ["examine", "inspect", "evaluate"],
    commonMistake: "Do not add 'into' after scrutinize ('scrutinize the findings', not 'scrutinize into the findings').",
    memoryHook: "Think of a magnifying lens scanning every screw and nut.",
    topic: "Education & Learning",
    bandLevel: "7.5",
    source: "starter",
  },
  {
    word: "pragmatic",
    partOfSpeech: "adjective",
    definition: "Dealing with problems sensibly and realistically rather than theoretically.",
    exampleSentence: "Municipal leaders favored a pragmatic phased renovation over a costly single-year rebuild.",
    collocations: ["pragmatic approach", "pragmatic solution", "pragmatic policy"],
    synonyms: ["practical", "realistic", "sensible"],
    commonMistake: "Avoid confusing pragmatic (practical) with dogmatic (rigidly insistent on principles).",
    memoryHook: "Sounds like 'practical magic' — ideas that actually work in the real world.",
    topic: "Economics & Work",
    bandLevel: "7.5",
    source: "starter",
  },
  {
    word: "deteriorate",
    partOfSpeech: "verb",
    definition: "To become progressively worse in quality, health, or condition.",
    exampleSentence: "Without routine ventilation, indoor air quality can rapidly deteriorate during winter months.",
    collocations: ["rapidly deteriorate", "deteriorate sharply", "conditions deteriorate"],
    synonyms: ["decline", "worsen", "degrade"],
    commonMistake: "Common spelling error: de-te-ri-o-rate (do not drop the middle 'i' or write 'deteriate').",
    memoryHook: "Contains 'terior' (like inferior) — slipping toward an inferior state.",
    topic: "Public Health",
    bandLevel: "7.0",
    source: "starter",
  },
];

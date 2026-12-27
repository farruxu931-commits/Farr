import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not configured. Add it in Settings > Secrets.");
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function parseJsonOutput<T>(raw: string | undefined, fallbackMsg: string): T {
  const text = raw?.trim();
  if (!text) {
    throw new Error(fallbackMsg);
  }
  // Guard against accidental markdown code fences
  const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned) as T;
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function sanitizeStringList(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function handleApiError(res: express.Response, error: unknown, context: string) {
  console.error(`[API Error: ${context}]`, error);
  const message = error instanceof Error ? error.message : "Unexpected AI service error.";
  let status = 500;
  if (typeof error === "object" && error !== null && "status" in error) {
    const s = Number((error as { status?: number }).status);
    if (s >= 400 && s < 600) status = s;
  }
  if (message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED")) {
    return res.status(403).json({
      error: "The Gemini API key could not be verified. Check Settings > Secrets and try again.",
    });
  }
  if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
    return res.status(429).json({
      error: "AI usage quota was reached for this key. Wait a moment or check Settings > Secrets.",
    });
  }
  return res.status(status).json({ error: message });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED") || msg.includes("not configured")) {
        throw err;
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/coach/reading", async (req, res) => {
  try {
    const targetBand = Math.min(9, Math.max(5, Number(req.body?.targetBand) || 7.0));
    const topic = sanitizeText(req.body?.topic, 80) || "Environment & Urban Design";
    const targetWords = sanitizeStringList(req.body?.targetWords, 6, 50);
    const recentMistakes = sanitizeStringList(req.body?.recentMistakes, 4, 180);

    const ai = getGeminiClient();

    const wordsInstruction =
      targetWords.length > 0
        ? `Naturally weave ALL of these previously learned words into the reading passage (use exact or natural inflected form, do not cluster them awkwardly): ${targetWords.join(", ")}.`
        : `Choose 4 high-value Band ${targetBand.toFixed(1)} IELTS academic words and weave them naturally into the passage.`;

    const mistakesInstruction =
      recentMistakes.length > 0
        ? `Design at least one question that gently tests the student on these past mistake patterns without mentioning them explicitly in the passage: ${recentMistakes.join(" | ")}.`
        : `Include a mix of inference, paraphrase recognition, and careful True/False/Not Given discrimination.`;

    const result = await callWithRetry(async () => {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a senior IELTS Academic examiner and adaptive tutor. Write authentic, crisp, engaging IELTS Academic reading passages (310-390 words, 3-4 paragraphs separated by blank lines) and 4 high-quality questions. Avoid clichés and robotic tone. Every question must have one unambiguously defensible answer supported directly by the text.",
        input: [
          `Create an adaptive IELTS Academic reading exercise.`,
          `Target Band: ${targetBand.toFixed(1)}`,
          `Topic: ${topic}`,
          wordsInstruction,
          mistakesInstruction,
          `Return 4 questions covering diverse IELTS types: one 'true_false_ng', one 'multiple_choice', one 'vocab_context', and one 'sentence_completion'.`,
          `For 'true_false_ng', options must be ["TRUE", "FALSE", "NOT GIVEN"].`,
          `For 'multiple_choice' and 'vocab_context', provide 4 concise options.`,
          `For 'sentence_completion', provide a single clear prompt with a blank '_____' and 4 concise word/phrase options (plus correctAnswer matching one option verbatim).`,
          `Include 'targetWordUsed' on each question if it tests one of the recycled words, otherwise an empty string.`,
          `Include 'recycledWords' listing the exact target words actually woven into the passage.`,
        ].join("\n\n"),
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              topic: { type: "string" },
              passage: { type: "string" },
              recycledWords: {
                type: "array",
                items: { type: "string" },
              },
              targetMistakeNote: { type: "string" },
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    type: {
                      type: "string",
                      enum: ["true_false_ng", "multiple_choice", "vocab_context", "sentence_completion"],
                    },
                    prompt: { type: "string" },
                    options: {
                      type: "array",
                      items: { type: "string" },
                    },
                    correctAnswer: { type: "string" },
                    targetWord: { type: "string" },
                    evidenceQuote: { type: "string" },
                  },
                  required: ["id", "type", "prompt", "options", "correctAnswer", "targetWord", "evidenceQuote"],
                },
              },
            },
            required: ["title", "topic", "passage", "recycledWords", "targetMistakeNote", "questions"],
          },
        },
      });
      return parseJsonOutput<{
        title: string;
        topic: string;
        passage: string;
        recycledWords: string[];
        targetMistakeNote: string;
        questions: Array<{
          id: string;
          type: "true_false_ng" | "multiple_choice" | "vocab_context" | "sentence_completion";
          prompt: string;
          options: string[];
          correctAnswer: string;
          targetWord: string;
          evidenceQuote: string;
        }>;
      }>(interaction.output_text, "Gemini returned an empty reading exercise.");
    });

    res.json({
      title: sanitizeText(result.title, 180),
      topic: sanitizeText(result.topic, 80) || topic,
      bandTarget: targetBand,
      passage: sanitizeText(result.passage, 5800),
      recycledWords: sanitizeStringList(result.recycledWords, 12, 60),
      targetMistakeNote: sanitizeText(result.targetMistakeNote, 290),
      questions: (result.questions || []).slice(0, 6).map((q, idx) => ({
        id: sanitizeText(q.id, 40) || `q${idx + 1}`,
        type: ["true_false_ng", "multiple_choice", "vocab_context", "sentence_completion"].includes(q.type)
          ? q.type
          : "multiple_choice",
        prompt: sanitizeText(q.prompt, 420),
        options: sanitizeStringList(q.options, 4, 180),
        correctAnswer: sanitizeText(q.correctAnswer, 180),
        targetWord: sanitizeText(q.targetWord, 60),
        evidenceQuote: sanitizeText(q.evidenceQuote, 360),
      })),
    });
  } catch (error) {
    handleApiError(res, error, "reading");
  }
});

app.post("/api/coach/explain", async (req, res) => {
  try {
    const questionPrompt = sanitizeText(req.body?.questionPrompt, 500);
    const passageExcerpt = sanitizeText(req.body?.passageExcerpt, 2200);
    const studentAnswer = sanitizeText(req.body?.studentAnswer, 260);
    const correctAnswer = sanitizeText(req.body?.correctAnswer, 260);
    const targetWord = sanitizeText(req.body?.targetWord, 60);
    const isCorrect = Boolean(req.body?.isCorrect);
    const mode = sanitizeText(req.body?.mode, 40) || "reading";
    const pastMistakes = sanitizeStringList(req.body?.pastMistakes, 6, 200);

    const ai = getGeminiClient();

    const result = await callWithRetry(async () => {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a warm, incisive personal IELTS tutor who remembers the student's past learning history. Never merely say 'Wrong' or 'Correct'. Give crisp, memorable, exam-useful explanations tailored to this student.",
        input: [
          `Mode: ${mode}`,
          `Outcome: ${isCorrect ? "Student answered CORRECTLY" : "Student answered INCORRECTLY"}`,
          targetWord ? `Target vocabulary word: ${targetWord}` : "",
          passageExcerpt ? `Context / Passage:\n${passageExcerpt}` : "",
          `Question / Prompt: ${questionPrompt}`,
          `Student's answer: ${studentAnswer}`,
          `Correct answer: ${correctAnswer}`,
          pastMistakes.length > 0
            ? `Student's past recorded mistakes:\n- ${pastMistakes.join("\n- ")}`
            : `No past mistakes recorded yet for this student.`,
          `Provide a structured 6-part explanation covering: why the answer is incorrect or right, the exact correct answer, a concrete memory hook, 3-4 similar IELTS words/collocations, the common exam trap, and a direct connection to their past mistakes (if relevant, otherwise advise what habit to watch going forward). Also classify the mistake category and provide a short reusable patternSummary (<= 90 chars).`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              verdictSummary: { type: "string" },
              whyExplanation: { type: "string" },
              correctAnswer: { type: "string" },
              evidenceQuote: { type: "string" },
              howToRemember: { type: "string" },
              similarVocabulary: {
                type: "array",
                items: { type: "string" },
              },
              commonMistakePattern: { type: "string" },
              historyConnection: { type: "string" },
              suggestedMistakeCategory: {
                type: "string",
                enum: ["vocabulary", "spelling", "grammar", "reading_inference", "collocation"],
              },
              patternSummary: { type: "string" },
            },
            required: [
              "verdictSummary",
              "whyExplanation",
              "correctAnswer",
              "evidenceQuote",
              "howToRemember",
              "similarVocabulary",
              "commonMistakePattern",
              "historyConnection",
              "suggestedMistakeCategory",
              "patternSummary",
            ],
          },
        },
      });
      return parseJsonOutput<{
        verdictSummary: string;
        whyExplanation: string;
        correctAnswer: string;
        evidenceQuote: string;
        howToRemember: string;
        similarVocabulary: string[];
        commonMistakePattern: string;
        historyConnection: string;
        suggestedMistakeCategory: "vocabulary" | "spelling" | "grammar" | "reading_inference" | "collocation";
        patternSummary: string;
      }>(interaction.output_text, "Gemini returned an empty explanation.");
    });

    res.json({
      verdictSummary: sanitizeText(result.verdictSummary, 160),
      whyExplanation: sanitizeText(result.whyExplanation, 700),
      correctAnswer: sanitizeText(result.correctAnswer, 240) || correctAnswer,
      evidenceQuote: sanitizeText(result.evidenceQuote, 360),
      howToRemember: sanitizeText(result.howToRemember, 420),
      similarVocabulary: sanitizeStringList(result.similarVocabulary, 5, 60),
      commonMistakePattern: sanitizeText(result.commonMistakePattern, 400),
      historyConnection: sanitizeText(result.historyConnection, 420),
      suggestedMistakeCategory: [
        "vocabulary",
        "spelling",
        "grammar",
        "reading_inference",
        "collocation",
      ].includes(result.suggestedMistakeCategory)
        ? result.suggestedMistakeCategory
        : "vocabulary",
      patternSummary: sanitizeText(result.patternSummary, 240) || `Review ${targetWord || "this pattern"} carefully`,
    });
  } catch (error) {
    handleApiError(res, error, "explain");
  }
});

app.post("/api/coach/enrich-word", async (req, res) => {
  try {
    const word = sanitizeText(req.body?.word, 60);
    const contextSentence = sanitizeText(req.body?.contextSentence, 400);
    if (!word) {
      return res.status(400).json({ error: "Provide a vocabulary word to analyze." });
    }

    const ai = getGeminiClient();

    const result = await callWithRetry(async () => {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are an IELTS lexicographer. Produce clear, accurate academic vocabulary cards optimized for long-term active recall.",
        input: [
          `Create an IELTS vocabulary memory card for the word or phrase: "${word}".`,
          contextSentence ? `Context where the student saw it: "${contextSentence}"` : "",
          `Give a concise definition, natural example sentence (academic tone), 3 collocations, 3 synonyms, 1 common student mistake (spelling, preposition, or register), 1 vivid memory hook, topic category, and IELTS band level (e.g. "6.5", "7.0", "7.5", or "8.0").`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              word: { type: "string" },
              partOfSpeech: { type: "string" },
              definition: { type: "string" },
              exampleSentence: { type: "string" },
              collocations: { type: "array", items: { type: "string" } },
              synonyms: { type: "array", items: { type: "string" } },
              commonMistake: { type: "string" },
              memoryHook: { type: "string" },
              topic: { type: "string" },
              bandLevel: { type: "string" },
            },
            required: [
              "word",
              "partOfSpeech",
              "definition",
              "exampleSentence",
              "collocations",
              "synonyms",
              "commonMistake",
              "memoryHook",
              "topic",
              "bandLevel",
            ],
          },
        },
      });
      return parseJsonOutput<{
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
      }>(interaction.output_text, "Gemini could not generate a vocabulary card.");
    });

    res.json({
      word: sanitizeText(result.word, 60) || word,
      partOfSpeech: sanitizeText(result.partOfSpeech, 30) || "word",
      definition: sanitizeText(result.definition, 380),
      exampleSentence: sanitizeText(result.exampleSentence, 380),
      collocations: sanitizeStringList(result.collocations, 5, 60),
      synonyms: sanitizeStringList(result.synonyms, 5, 50),
      commonMistake: sanitizeText(result.commonMistake, 380),
      memoryHook: sanitizeText(result.memoryHook, 380),
      topic: sanitizeText(result.topic, 60) || "General Academic",
      bandLevel: sanitizeText(result.bandLevel, 16) || "7.0",
    });
  } catch (error) {
    handleApiError(res, error, "enrich-word");
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Recall IELTS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

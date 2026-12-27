import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { auth, db, googleProvider, handleFirestoreError, OperationType } from "@/src/lib/firebase";
import { STARTER_VOCAB_PACK } from "@/src/data/starterVocab";
import { computeNextReview, computeNextStreak } from "@/src/lib/srs";
import {
  clampNum,
  clampStr,
  clampStrList,
  FIELD_LIMITS,
  getTodayDateKey,
  slugifyWordId,
} from "@/src/lib/validation";
import type {
  AppRoute,
  EnrichedWordDraft,
  MistakeCategory,
  MistakeRecord,
  ReadingSession,
  ReviewActivityType,
  ReviewLog,
  ReviewRating,
  UserProfile,
  VocabItem,
  VocabSource,
} from "@/src/types/ielts";

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  dataError: string | null;
  activeRoute: AppRoute;
  setActiveRoute: (route: AppRoute) => void;
  profile: UserProfile | null;
  vocab: VocabItem[];
  mistakes: MistakeRecord[];
  sessions: ReadingSession[];
  reviewLogs: ReviewLog[];
  toast: { message: string; tone: "neutral" | "success" | "error" } | null;
  clearToast: () => void;
  notify: (message: string, tone?: "neutral" | "success" | "error") => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAll: () => Promise<void>;
  updateProfilePreferences: (updates: {
    displayName: string;
    targetBand: number;
    examDate: string;
    dailyWordGoal: number;
    preferredTopics: string[];
  }) => Promise<void>;
  loadStarterPack: () => Promise<void>;
  addVocabWord: (draft: EnrichedWordDraft, source: VocabSource) => Promise<VocabItem>;
  deleteVocabWord: (wordId: string) => Promise<void>;
  recordVocabReview: (
    item: VocabItem,
    rating: ReviewRating,
    activityType?: ReviewActivityType
  ) => Promise<VocabItem>;
  createReadingSession: (
    payload: Omit<ReadingSession, "id" | "ownerId" | "correctCount" | "status" | "completedAtMs" | "createdAt" | "updatedAt">
  ) => Promise<ReadingSession>;
  completeReadingSession: (params: {
    session: ReadingSession;
    correctCount: number;
    recycledWordsSeen: string[];
  }) => Promise<void>;
  logOrIncrementMistake: (params: {
    category: MistakeCategory;
    targetWord: string;
    promptContext: string;
    studentAnswer: string;
    correctAnswer: string;
    patternSummary: string;
    memoryTip: string;
  }) => Promise<MistakeRecord>;
  setMistakeStatus: (mistake: MistakeRecord, status: "active" | "resolved") => Promise<void>;
  deleteMistake: (mistakeId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<AppRoute>("dashboard");

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [vocab, setVocab] = useState<VocabItem[]>([]);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [sessions, setSessions] = useState<ReadingSession[]>([]);
  const [reviewLogs, setReviewLogs] = useState<ReviewLog[]>([]);
  const [toast, setToast] = useState<{ message: string; tone: "neutral" | "success" | "error" } | null>(null);

  const notify = useCallback((message: string, tone: "neutral" | "success" | "error" = "neutral") => {
    setToast({ message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const ensureProfileAndLoad = useCallback(async (currentUser: User) => {
    const uid = currentUser.uid;
    setLoadingData(true);
    setDataError(null);
    try {
      const profileRef = doc(db, "users", uid);
      let profileSnap;
      try {
        profileSnap = await getDoc(profileRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      let loadedProfile: UserProfile;
      if (!profileSnap.exists()) {
        const displayName = clampStr(
          currentUser.displayName || currentUser.email?.split("@")[0] || "IELTS Student",
          FIELD_LIMITS.displayNameMax
        );
        const newProfile: UserProfile = {
          uid,
          displayName,
          targetBand: 7.5,
          examDate: "",
          dailyWordGoal: 12,
          preferredTopics: ["Environment & Climate", "Cognitive Psychology", "Urban Architecture"],
          starterSeeded: false,
          streakDays: 0,
          lastStudyDate: "",
          totalReadingCompleted: 0,
          totalReviewsCompleted: 0,
        };
        try {
          const batch = writeBatch(db);
          batch.set(profileRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (currentUser.email) {
            const privateRef = doc(db, "users", uid, "private", "info");
            batch.set(privateRef, {
              uid,
              email: clampStr(currentUser.email, FIELD_LIMITS.emailMax),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
        loadedProfile = newProfile;
      } else {
        loadedProfile = profileSnap.data() as UserProfile;
      }

      // Parallel bounded one-time reads (quota-efficient)
      const vocabPath = `users/${uid}/vocab`;
      const mistakesPath = `users/${uid}/mistakes`;
      const sessionsPath = `users/${uid}/sessions`;
      const logsPath = `users/${uid}/reviewLogs`;

      const [vocabSnap, mistakesSnap, sessionsSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(db, vocabPath), where("ownerId", "==", uid), limit(200))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, vocabPath)
        ),
        getDocs(query(collection(db, mistakesPath), where("ownerId", "==", uid), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, mistakesPath)
        ),
        getDocs(query(collection(db, sessionsPath), where("ownerId", "==", uid), limit(25))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, sessionsPath)
        ),
        getDocs(query(collection(db, logsPath), where("ownerId", "==", uid), limit(200))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, logsPath)
        ),
      ]);

      setProfile(loadedProfile);
      setVocab(
        vocabSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<VocabItem, "id">) }))
          .sort((a, b) => a.nextReviewAtMs - b.nextReviewAtMs)
      );
      setMistakes(
        mistakesSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MistakeRecord, "id">) }))
          .sort((a, b) => b.lastOccurredAtMs - a.lastOccurredAtMs)
      );
      setSessions(
        sessionsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReadingSession, "id">) }))
          .sort((a, b) => {
            const aTime = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? a.completedAtMs ?? 0;
            const bTime = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? b.completedAtMs ?? 0;
            return bTime - aTime;
          })
      );
      setReviewLogs(
        logsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewLog, "id">) }))
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load your learning memory.";
      setDataError(msg);
      if (msg.includes("Quota exceeded")) {
        notify("Daily Firestore quota reached. It resets at midnight Pacific.", "error");
      }
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureProfileAndLoad(nextUser);
      } else {
        setProfile(null);
        setVocab([]);
        setMistakes([]);
        setSessions([]);
        setReviewLogs([]);
        setDataError(null);
      }
    });
    return unsubscribe;
  }, [ensureProfileAndLoad]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify("Signed in to your IELTS memory profile.", "success");
    } catch (err) {
      const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: string }).code) : "";
      if (code === "auth/popup-closed-by-user") return;
      notify("Sign-in could not be completed. Please allow pop-ups and try again.", "error");
    }
  }, [notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setActiveRoute("dashboard");
    notify("Signed out.");
  }, [notify]);

  const refreshAll = useCallback(async () => {
    if (user) {
      await ensureProfileAndLoad(user);
    }
  }, [user, ensureProfileAndLoad]);

  const updateProfilePreferences = useCallback(
    async (updates: {
      displayName: string;
      targetBand: number;
      examDate: string;
      dailyWordGoal: number;
      preferredTopics: string[];
    }) => {
      if (!user || !profile) return;
      const sanitized = {
        displayName: clampStr(updates.displayName || profile.displayName, FIELD_LIMITS.displayNameMax) || "IELTS Student",
        targetBand: clampNum(Number(updates.targetBand) || 7.5, 5.0, 9.0),
        examDate: clampStr(updates.examDate, FIELD_LIMITS.examDateMax),
        dailyWordGoal: clampNum(Math.round(Number(updates.dailyWordGoal) || 12), 5, 30),
        preferredTopics: clampStrList(updates.preferredTopics, FIELD_LIMITS.preferredTopicsMax, FIELD_LIMITS.vocabTopicMax),
      };
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, "users", user.uid), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      setProfile((prev) => (prev ? { ...prev, ...sanitized } : prev));
      notify("Study preferences saved.", "success");
    },
    [user, profile, notify]
  );

  const loadStarterPack = useCallback(async () => {
    if (!user || !profile) return;
    if (profile.starterSeeded) {
      notify("Starter academic vocabulary pack is already loaded.");
      return;
    }
    const uid = user.uid;
    const nowMs = Date.now();
    const batch = writeBatch(db);
    const createdItems: VocabItem[] = [];

    for (let i = 0; i < STARTER_VOCAB_PACK.length; i++) {
      const seed = STARTER_VOCAB_PACK[i];
      const wordId = slugifyWordId(seed.word);
      const ref = doc(db, "users", uid, "vocab", wordId);
      const itemData = {
        ownerId: uid,
        word: clampStr(seed.word, FIELD_LIMITS.wordMax),
        partOfSpeech: clampStr(seed.partOfSpeech, FIELD_LIMITS.partOfSpeechMax),
        definition: clampStr(seed.definition, FIELD_LIMITS.definitionMax),
        exampleSentence: clampStr(seed.exampleSentence, FIELD_LIMITS.exampleSentenceMax),
        collocations: clampStrList(seed.collocations, FIELD_LIMITS.listTagsMax, 60),
        synonyms: clampStrList(seed.synonyms, FIELD_LIMITS.listTagsMax, 50),
        commonMistake: clampStr(seed.commonMistake, FIELD_LIMITS.commonMistakeMax),
        memoryHook: clampStr(seed.memoryHook, FIELD_LIMITS.memoryHookMax),
        topic: clampStr(seed.topic, FIELD_LIMITS.vocabTopicMax),
        bandLevel: clampStr(seed.bandLevel, FIELD_LIMITS.bandLevelMax),
        masteryLevel: i < 2 ? 1 : 0,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        lapses: 0,
        timesSeenInReading: 0,
        timesCorrect: 0,
        timesIncorrect: 0,
        nextReviewAtMs: nowMs - 1000,
        lastReviewedAtMs: 0,
        source: "starter" as VocabSource,
      };
      batch.set(ref, {
        ...itemData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdItems.push({ id: wordId, ...itemData });
    }

    batch.update(doc(db, "users", uid), {
      starterSeeded: true,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vocab`);
    }

    setProfile((prev) => (prev ? { ...prev, starterSeeded: true } : prev));
    setVocab((prev) => {
      const existingIds = new Set(prev.map((w) => w.id));
      const additions = createdItems.filter((item) => !existingIds.has(item.id));
      return [...additions, ...prev];
    });
    notify(`Loaded ${createdItems.length} core IELTS vocabulary words into your memory vault.`, "success");
  }, [user, profile, notify]);

  const addVocabWord = useCallback(
    async (draft: EnrichedWordDraft, source: VocabSource): Promise<VocabItem> => {
      if (!user) throw new Error("Sign in to save vocabulary words.");
      const uid = user.uid;
      const wordId = slugifyWordId(draft.word);
      const existing = vocab.find((w) => w.id === wordId);
      const nowMs = Date.now();
      const ref = doc(db, "users", uid, "vocab", wordId);

      if (existing) {
        const updatePayload = {
          definition: clampStr(draft.definition, FIELD_LIMITS.definitionMax),
          exampleSentence: clampStr(draft.exampleSentence, FIELD_LIMITS.exampleSentenceMax),
          collocations: clampStrList(draft.collocations, FIELD_LIMITS.listTagsMax, 60),
          synonyms: clampStrList(draft.synonyms, FIELD_LIMITS.listTagsMax, 50),
          commonMistake: clampStr(draft.commonMistake, FIELD_LIMITS.commonMistakeMax),
          memoryHook: clampStr(draft.memoryHook, FIELD_LIMITS.memoryHookMax),
          topic: clampStr(draft.topic || "General Academic", FIELD_LIMITS.vocabTopicMax),
          bandLevel: clampStr(draft.bandLevel || "7.0", FIELD_LIMITS.bandLevelMax),
          nextReviewAtMs: existing.nextReviewAtMs,
          updatedAt: serverTimestamp(),
        };
        try {
          await updateDoc(ref, updatePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/vocab/${wordId}`);
        }
        const merged: VocabItem = { ...existing, ...updatePayload };
        setVocab((prev) => prev.map((w) => (w.id === wordId ? merged : w)));
        notify(`Updated "${draft.word}" in your memory vault.`, "success");
        return merged;
      }

      const itemData = {
        ownerId: uid,
        word: clampStr(draft.word, FIELD_LIMITS.wordMax),
        partOfSpeech: clampStr(draft.partOfSpeech || "word", FIELD_LIMITS.partOfSpeechMax),
        definition: clampStr(draft.definition, FIELD_LIMITS.definitionMax),
        exampleSentence: clampStr(draft.exampleSentence, FIELD_LIMITS.exampleSentenceMax),
        collocations: clampStrList(draft.collocations, FIELD_LIMITS.listTagsMax, 60),
        synonyms: clampStrList(draft.synonyms, FIELD_LIMITS.listTagsMax, 50),
        commonMistake: clampStr(draft.commonMistake, FIELD_LIMITS.commonMistakeMax),
        memoryHook: clampStr(draft.memoryHook, FIELD_LIMITS.memoryHookMax),
        topic: clampStr(draft.topic || "General Academic", FIELD_LIMITS.vocabTopicMax),
        bandLevel: clampStr(draft.bandLevel || "7.0", FIELD_LIMITS.bandLevelMax),
        masteryLevel: 0,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        lapses: 0,
        timesSeenInReading: source === "reading" ? 1 : 0,
        timesCorrect: 0,
        timesIncorrect: 0,
        nextReviewAtMs: nowMs,
        lastReviewedAtMs: 0,
        source,
      };
      try {
        await setDoc(ref, {
          ...itemData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/vocab/${wordId}`);
      }
      const created: VocabItem = { id: wordId, ...itemData };
      setVocab((prev) => [created, ...prev]);
      notify(`Saved "${created.word}" to your memory vault.`, "success");
      return created;
    },
    [user, vocab, notify]
  );

  const deleteVocabWord = useCallback(
    async (wordId: string) => {
      if (!user) return;
      const path = `users/${user.uid}/vocab/${wordId}`;
      try {
        await deleteDoc(doc(db, "users", user.uid, "vocab", wordId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      setVocab((prev) => prev.filter((w) => w.id !== wordId));
      notify("Word removed from memory vault.");
    },
    [user, notify]
  );

  const recordVocabReview = useCallback(
    async (
      item: VocabItem,
      rating: ReviewRating,
      activityType: ReviewActivityType = "vocab_review"
    ): Promise<VocabItem> => {
      if (!user || !profile) return item;
      const uid = user.uid;
      const next = computeNextReview(item, rating);
      const streak = computeNextStreak(profile.lastStudyDate, profile.streakDays);
      const dateKey = getTodayDateKey();
      const logRef = doc(collection(db, "users", uid, "reviewLogs"));

      const batch = writeBatch(db);
      batch.update(doc(db, "users", uid, "vocab", item.id), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      batch.set(logRef, {
        ownerId: uid,
        wordId: item.id,
        word: clampStr(item.word, FIELD_LIMITS.logWordMax),
        activityType,
        rating,
        dateKey,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, "users", uid), {
        streakDays: streak.streakDays,
        lastStudyDate: streak.lastStudyDate,
        totalReviewsCompleted: (profile.totalReviewsCompleted || 0) + 1,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vocab/${item.id}`);
      }

      const updated: VocabItem = { ...item, ...next };
      setVocab((prev) => prev.map((w) => (w.id === item.id ? updated : w)));
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              streakDays: streak.streakDays,
              lastStudyDate: streak.lastStudyDate,
              totalReviewsCompleted: (prev.totalReviewsCompleted || 0) + 1,
            }
          : prev
      );
      setReviewLogs((prev) => [
        {
          id: logRef.id,
          ownerId: uid,
          wordId: item.id,
          word: item.word,
          activityType,
          rating,
          dateKey,
        },
        ...prev,
      ]);
      return updated;
    },
    [user, profile]
  );

  const createReadingSession = useCallback(
    async (
      payload: Omit<
        ReadingSession,
        "id" | "ownerId" | "correctCount" | "status" | "completedAtMs" | "createdAt" | "updatedAt"
      >
    ): Promise<ReadingSession> => {
      if (!user) throw new Error("Sign in to save reading sessions.");
      const uid = user.uid;
      const sessionRef = doc(collection(db, "users", uid, "sessions"));
      const cleanData = {
        ownerId: uid,
        title: clampStr(payload.title, FIELD_LIMITS.sessionTitleMax),
        topic: clampStr(payload.topic, FIELD_LIMITS.topicMax),
        bandTarget: clampNum(payload.bandTarget, 5.0, 9.0),
        passage: clampStr(payload.passage, FIELD_LIMITS.passageMax),
        recycledWords: clampStrList(payload.recycledWords, FIELD_LIMITS.recycledWordsMax, 60),
        targetMistakeNote: clampStr(payload.targetMistakeNote, FIELD_LIMITS.targetMistakeNoteMax),
        questionsCount: clampNum(payload.questions.length, 1, FIELD_LIMITS.questionsMax),
        correctCount: 0,
        status: "in_progress" as const,
        completedAtMs: 0,
        questions: payload.questions.slice(0, FIELD_LIMITS.questionsMax),
      };
      try {
        await setDoc(sessionRef, {
          ...cleanData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/sessions/${sessionRef.id}`);
      }
      const created: ReadingSession = { id: sessionRef.id, ...cleanData };
      setSessions((prev) => [created, ...prev]);
      return created;
    },
    [user]
  );

  const completeReadingSession = useCallback(
    async ({
      session,
      correctCount,
      recycledWordsSeen,
    }: {
      session: ReadingSession;
      correctCount: number;
      recycledWordsSeen: string[];
    }) => {
      if (!user || !profile || session.status === "completed") return;
      const uid = user.uid;
      const completedAtMs = Date.now();
      const dateKey = getTodayDateKey();
      const streak = computeNextStreak(profile.lastStudyDate, profile.streakDays);

      const batch = writeBatch(db);
      batch.update(doc(db, "users", uid, "sessions", session.id), {
        status: "completed",
        correctCount: clampNum(correctCount, 0, session.questionsCount),
        completedAtMs,
        updatedAt: serverTimestamp(),
      });

      const lowerSeen = new Set(recycledWordsSeen.map((w) => w.toLowerCase()));
      const matchedVocab = vocab.filter((v) => lowerSeen.has(v.word.toLowerCase())).slice(0, 8);
      const newLogs: ReviewLog[] = [];

      for (const wordItem of matchedVocab) {
        batch.update(doc(db, "users", uid, "vocab", wordItem.id), {
          timesSeenInReading: (wordItem.timesSeenInReading || 0) + 1,
          updatedAt: serverTimestamp(),
        });
        const logRef = doc(collection(db, "users", uid, "reviewLogs"));
        batch.set(logRef, {
          ownerId: uid,
          wordId: wordItem.id,
          word: clampStr(wordItem.word, FIELD_LIMITS.logWordMax),
          activityType: "reading_exposure",
          rating: "good",
          dateKey,
          createdAt: serverTimestamp(),
        });
        newLogs.push({
          id: logRef.id,
          ownerId: uid,
          wordId: wordItem.id,
          word: wordItem.word,
          activityType: "reading_exposure",
          rating: "good",
          dateKey,
        });
      }

      batch.update(doc(db, "users", uid), {
        streakDays: streak.streakDays,
        lastStudyDate: streak.lastStudyDate,
        totalReadingCompleted: (profile.totalReadingCompleted || 0) + 1,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/sessions/${session.id}`);
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === session.id
            ? { ...s, status: "completed", correctCount, completedAtMs }
            : s
        )
      );
      setVocab((prev) =>
        prev.map((v) =>
          lowerSeen.has(v.word.toLowerCase())
            ? { ...v, timesSeenInReading: (v.timesSeenInReading || 0) + 1 }
            : v
        )
      );
      setReviewLogs((prev) => [...newLogs, ...prev]);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              streakDays: streak.streakDays,
              lastStudyDate: streak.lastStudyDate,
              totalReadingCompleted: (prev.totalReadingCompleted || 0) + 1,
            }
          : prev
      );
    },
    [user, profile, vocab]
  );

  const logOrIncrementMistake = useCallback(
    async (params: {
      category: MistakeCategory;
      targetWord: string;
      promptContext: string;
      studentAnswer: string;
      correctAnswer: string;
      patternSummary: string;
      memoryTip: string;
    }): Promise<MistakeRecord> => {
      if (!user) throw new Error("Sign in to track mistakes.");
      const uid = user.uid;
      const nowMs = Date.now();
      const targetWordClean = clampStr(params.targetWord, FIELD_LIMITS.targetWordMax);
      const patternClean = clampStr(params.patternSummary, FIELD_LIMITS.patternSummaryMax) || "Needs review";

      const match = mistakes.find(
        (m) =>
          m.status === "active" &&
          m.category === params.category &&
          ((targetWordClean && m.targetWord.toLowerCase() === targetWordClean.toLowerCase()) ||
            m.patternSummary.toLowerCase() === patternClean.toLowerCase())
      );

      if (match) {
        const nextOccurrences = clampNum(match.occurrences + 1, 1, 1000);
        const updateFields = {
          occurrences: nextOccurrences,
          lastOccurredAtMs: nowMs,
          studentAnswer: clampStr(params.studentAnswer, FIELD_LIMITS.answerMax),
          memoryTip: clampStr(params.memoryTip || match.memoryTip, FIELD_LIMITS.memoryTipMax),
          updatedAt: serverTimestamp(),
        };
        try {
          await updateDoc(doc(db, "users", uid, "mistakes", match.id), updateFields);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/mistakes/${match.id}`);
        }
        const updated: MistakeRecord = {
          ...match,
          occurrences: nextOccurrences,
          lastOccurredAtMs: nowMs,
          studentAnswer: updateFields.studentAnswer,
          memoryTip: updateFields.memoryTip,
        };
        setMistakes((prev) => prev.map((m) => (m.id === match.id ? updated : m)));
        return updated;
      }

      const ref = doc(collection(db, "users", uid, "mistakes"));
      const data = {
        ownerId: uid,
        category: params.category,
        targetWord: targetWordClean,
        promptContext: clampStr(params.promptContext, FIELD_LIMITS.promptContextMax),
        studentAnswer: clampStr(params.studentAnswer, FIELD_LIMITS.answerMax),
        correctAnswer: clampStr(params.correctAnswer, FIELD_LIMITS.answerMax),
        patternSummary: patternClean,
        memoryTip: clampStr(params.memoryTip, FIELD_LIMITS.memoryTipMax),
        occurrences: 1,
        lastOccurredAtMs: nowMs,
        status: "active" as const,
      };
      try {
        await setDoc(ref, {
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/mistakes/${ref.id}`);
      }
      const created: MistakeRecord = { id: ref.id, ...data };
      setMistakes((prev) => [created, ...prev]);
      return created;
    },
    [user, mistakes]
  );

  const setMistakeStatus = useCallback(
    async (mistake: MistakeRecord, status: "active" | "resolved") => {
      if (!user) return;
      const uid = user.uid;
      try {
        await updateDoc(doc(db, "users", uid, "mistakes", mistake.id), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/mistakes/${mistake.id}`);
      }
      setMistakes((prev) => prev.map((m) => (m.id === mistake.id ? { ...m, status } : m)));
      notify(status === "resolved" ? "Marked mistake pattern as resolved." : "Moved back to active watchlist.");
    },
    [user, notify]
  );

  const deleteMistake = useCallback(
    async (mistakeId: string) => {
      if (!user) return;
      const uid = user.uid;
      try {
        await deleteDoc(doc(db, "users", uid, "mistakes", mistakeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/mistakes/${mistakeId}`);
      }
      setMistakes((prev) => prev.filter((m) => m.id !== mistakeId));
      notify("Mistake record removed.");
    },
    [user, notify]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        loadingData,
        dataError,
        activeRoute,
        setActiveRoute,
        profile,
        vocab,
        mistakes,
        sessions,
        reviewLogs,
        toast,
        clearToast,
        notify,
        signInWithGoogle,
        logout,
        refreshAll,
        updateProfilePreferences,
        loadStarterPack,
        addVocabWord,
        deleteVocabWord,
        recordVocabReview,
        createReadingSession,
        completeReadingSession,
        logOrIncrementMistake,
        setMistakeStatus,
        deleteMistake,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Heart, Loader2, Lock, Sparkles, Star, X, XCircle } from "lucide-react";
import {
  ExpandSentenceCard,
  countWords,
} from "@/components/lesson/ExpandSentenceCard";
import { MultipleChoiceCard } from "@/components/lesson/MultipleChoiceCard";
import { TapToBuildCard } from "@/components/lesson/TapToBuildCard";
import { ALL_LESSONS } from "@/data/curriculum";
import { useUserProgress } from "@/hooks/useUserProgress";
import {
  evaluateWriting,
  fetchLessonExercises,
  generateLessonExercises,
  gradeExerciseOnServer,
  LessonAccessError,
  RateLimitError,
} from "@/lib/api";
import { deductServerHeart, fetchServerHearts } from "@/lib/sync";
import { UsageBanner } from "@/components/UsageBanner";
import type { Exercise, Lesson } from "@/types/learning";

interface LessonEngineProps {
  lesson: Lesson;
}

interface FeedbackState {
  isCorrect: boolean;
  message: string;
  naturalExample: string;
}

export function LessonEngine({ lesson }: LessonEngineProps) {
  const { progress, isHydrated, completeLesson, deductHeart, deductXp } = useUserProgress();
  const [serverHearts, setServerHearts] = useState<number | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [isProChecked, setIsProChecked] = useState(false);
  const effectiveHearts = serverHearts ?? progress.hearts;

  useEffect(() => {
    let active = true;
    fetchServerHearts()
      .then((state) => {
        if (active && state) {
          setServerHearts(state.hearts);
          setIsPro(Boolean(state.isPro));
        }
      })
      .finally(() => {
        if (active) {
          setIsProChecked(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const completedSet = new Set(progress.completedLessonIds);
  const currentLessonId =
    ALL_LESSONS.find((item) => !completedSet.has(item.id))?.id ?? null;
  const isUnlocked =
    isPro || completedSet.has(lesson.id) || lesson.id === currentLessonId;

  const handleDeductHeart = useCallback(async () => {
    const state = await deductServerHeart();
    if (state) {
      setServerHearts(state.hearts);
    } else {
      deductHeart();
    }
  }, [deductHeart]);

  const [fallbackExercises, setFallbackExercises] = useState<Exercise[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [accessError, setAccessError] = useState<{ status: number; message: string } | null>(null);
  const [isLoadingLesson, setIsLoadingLesson] = useState(true);
  const [exerciseSource, setExerciseSource] = useState<"ai" | "fallback">(
    "fallback"
  );
  const [aiPersisted, setAiPersisted] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedMcIndex, setSelectedMcIndex] = useState<number | null>(null);
  const [selectedTiles, setSelectedTiles] = useState<number[]>([]);
  const [expandedText, setExpandedText] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [usageRefreshKey, setUsageRefreshKey] = useState(0);
  const [rateLimited, setRateLimited] = useState(false);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  const loadAiExercises = useCallback(async (baseExercises: Exercise[] = fallbackExercises) => {
    setIsLoadingLesson(true);
    setCurrentIndex(0);
    setSelectedMcIndex(null);
    setSelectedTiles([]);
    setExpandedText("");
    setFeedback(null);
    setMistakeCount(0);
    setIsComplete(false);

    try {
      const res = await generateLessonExercises({
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        lessonDescription: lesson.description,
      });
      if (res.exercises && res.exercises.length > 0) {
        setExercises(res.exercises);
        setExerciseSource("ai");
        setAiPersisted(Boolean(res.persisted));
      } else {
        setExercises(baseExercises);
        setExerciseSource("fallback");
        setAiPersisted(false);
      }
    } catch {
      setExercises(baseExercises);
      setExerciseSource("fallback");
      setAiPersisted(false);
    } finally {
      setIsLoadingLesson(false);
    }
  }, [lesson.id, lesson.title, lesson.description, fallbackExercises]);

  const hasLoadedInitialRef = useRef(false);

  useEffect(() => {
    if (hasLoadedInitialRef.current) return;
    hasLoadedInitialRef.current = true;
    if (effectiveHearts <= 0) {
      setIsLoadingLesson(false);
      return;
    }

    fetchLessonExercises(lesson.id)
      .then((res) => {
        setAccessError(null);
        setFallbackExercises(res.exercises);
        setExercises(res.exercises);
        return loadAiExercises(res.exercises);
      })
      .catch((err) => {
        if (err instanceof LessonAccessError) {
          setAccessError({ status: err.status, message: err.message });
        } else {
          setAccessError({
            status: 500,
            message: "Unable to load this lesson. Please try again.",
          });
        }
        setIsLoadingLesson(false);
      });
  }, [lesson.id, loadAiExercises, effectiveHearts]);

  const useStandardLesson = useCallback(() => {
    setExercises(fallbackExercises);
    setExerciseSource("fallback");
    setAiPersisted(false);
    setIsBannerDismissed(false);
    setCurrentIndex(0);
    setSelectedMcIndex(null);
    setSelectedTiles([]);
    setExpandedText("");
    setFeedback(null);
  }, [fallbackExercises]);

  const currentExercise = exercises[currentIndex];
  const progressPercent = isComplete
    ? 100
    : Math.round((currentIndex / exercises.length) * 100);

  if (accessError || (isHydrated && isProChecked && !isUnlocked)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-200 text-slate-500">
          <Lock className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
          Lesson locked
        </h1>
        <p className="mt-2 max-w-sm text-sm text-slate-600">
          {accessError?.message ??
            "Complete the previous lesson or upgrade to Pro to unlock this lesson."}
        </p>
        <Link
          href="/learn"
          className="mt-6 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-sm font-extrabold text-white hover:bg-emerald-600"
        >
          Back to Learn
        </Link>
      </div>
    );
  }

  const canCheck = (() => {
    if (!currentExercise || feedback) return false;
    if (currentExercise.type === "multiple-choice") {
      return selectedMcIndex !== null;
    }
    if (currentExercise.type === "tap-to-build") {
      return selectedTiles.length > 0;
    }
    return expandedText.trim().length > 0;
  })();

  function handleToggleTile(tileIndex: number) {
    setSelectedTiles((prev) =>
      prev.includes(tileIndex)
        ? prev.filter((id) => id !== tileIndex)
        : [...prev, tileIndex]
    );
  }

  async function handleCheck() {
    if (!currentExercise || isEvaluating) return;

    if (currentExercise.type === "multiple-choice") {
      if (selectedMcIndex === null) return;
      if (exerciseSource === "fallback" || aiPersisted) {
        setIsEvaluating(true);
        try {
          const result = await gradeExerciseOnServer(
            lesson.id,
            currentExercise.id,
            selectedMcIndex
          );
          if (!result.isCorrect) {
            void handleDeductHeart();
            deductXp(2);
            setMistakeCount((prev) => prev + 1);
          }
          setFeedback({
            isCorrect: result.isCorrect,
            message: result.message,
            naturalExample: result.naturalExample,
          });
        } finally {
          setIsEvaluating(false);
        }
        return;
      }
      const isCorrect = selectedMcIndex === currentExercise.correctIndex;
      if (!isCorrect) {
        void handleDeductHeart();
        deductXp(2);
        setMistakeCount((prev) => prev + 1);
      }
      setFeedback({
        isCorrect,
        message: isCorrect
          ? "Great job! That's the clearest IELTS sentence."
          : currentExercise.explanation,
        naturalExample: currentExercise.naturalExample,
      });
      return;
    }

    if (currentExercise.type === "tap-to-build") {
      const builtSentence = selectedTiles
        .map((idx) => currentExercise.tiles[idx] ?? "")
        .join(" ")
        .trim();
      if (exerciseSource === "fallback" || aiPersisted) {
        setIsEvaluating(true);
        try {
          const result = await gradeExerciseOnServer(
            lesson.id,
            currentExercise.id,
            builtSentence
          );
          if (!result.isCorrect) {
            void handleDeductHeart();
            deductXp(2);
            setMistakeCount((prev) => prev + 1);
          }
          setFeedback({
            isCorrect: result.isCorrect,
            message: result.message,
            naturalExample: result.naturalExample,
          });
        } finally {
          setIsEvaluating(false);
        }
        return;
      }
      const isCorrect = builtSentence === currentExercise.correctSentence;
      if (!isCorrect) {
        void handleDeductHeart();
        deductXp(2);
        setMistakeCount((prev) => prev + 1);
      }
      setFeedback({
        isCorrect,
        message: isCorrect
          ? "Spot on! Natural word order."
          : currentExercise.explanation,
        naturalExample: currentExercise.naturalExample,
      });
      return;
    }

    // Open-ended writing: never deducts a heart
    const words = countWords(expandedText);
    const meetsMin = words >= currentExercise.minWords;

    setIsEvaluating(true);
    setRateLimited(false);
    if (exerciseSource === "fallback" || aiPersisted) {
      void gradeExerciseOnServer(
        lesson.id,
        currentExercise.id,
        expandedText
      ).catch(() => {});
    }
    try {
      const evaluation = await evaluateWriting({
        prompt: `${currentExercise.prompt} Base sentence: "${currentExercise.baseSentence}"`,
        userText: expandedText,
        targetWords: currentExercise.minWords,
      });
      setUsageRefreshKey((k) => k + 1);

      const coachTip =
        evaluation.missingDevelopment[0] ??
        evaluation.guidingQuestions[0] ??
        evaluation.strengths[0] ??
        `You wrote ${evaluation.wordCount} words.`;

      setFeedback({
        isCorrect: evaluation.wordCount >= currentExercise.minWords,
        message: coachTip,
        naturalExample: currentExercise.naturalExample,
      });
    } catch (err) {
      if (err instanceof RateLimitError) {
        setRateLimited(true);
        setUsageRefreshKey((k) => k + 1);
      }
      setFeedback({
        isCorrect: meetsMin,
        message: meetsMin
          ? `Well developed! You wrote ${words} words.`
          : `You wrote ${words} words. Try aiming for ${currentExercise.minWords}+ words to develop the idea fully.`,
        naturalExample: currentExercise.naturalExample,
      });
    } finally {
      setIsEvaluating(false);
    }
  }

  function handleContinue() {
    setFeedback(null);
    setSelectedMcIndex(null);
    setSelectedTiles([]);
    setExpandedText("");

    if (currentIndex + 1 < exercises.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      const earnedXp = mistakeCount === 0 ? lesson.xpReward : 0;
      completeLesson(lesson.id, earnedXp);
      setIsComplete(true);
    }
  }

  if (effectiveHearts <= 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-500">
            <Heart className="h-9 w-9 fill-rose-500" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
            Out of Hearts
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            You have 0 hearts remaining. Upgrade to Pro for unlimited hearts or come back later.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              href="/pricing"
              className="block w-full rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 py-3.5 text-center text-base font-extrabold text-white transition-colors hover:bg-emerald-600"
            >
              Upgrade to Pro
            </Link>
            <Link
              href="/learn"
              className="block w-full rounded-2xl border border-slate-200 bg-white py-3 text-center text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Back to Learn
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoadingLesson) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        <p className="text-base font-bold text-slate-800">
          Generating your IELTS lesson...
        </p>
        <p className="text-xs text-slate-500">{lesson.title}</p>
      </div>
    );
  }

  if (isComplete) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-500">
            <Star className="h-9 w-9 fill-amber-400" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
            Lesson Complete!
          </h1>
          <p className="mt-2 text-sm text-slate-600">{lesson.title}</p>

          <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-emerald-800">
            <p className="text-xs font-bold uppercase tracking-wider">
              Reward Earned
            </p>
            <p className="mt-1 text-2xl font-extrabold">
              +{mistakeCount === 0 ? lesson.xpReward : 0} XP
            </p>
            {mistakeCount > 0 && (
              <p className="mt-1 text-xs font-medium text-emerald-700">
                Complete without mistakes to earn +{lesson.xpReward} XP.
              </p>
            )}
          </div>

          <Link
            href="/learn"
            className="mt-6 block w-full rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 py-3.5 text-center text-base font-extrabold text-white transition-colors hover:bg-emerald-600"
          >
            Back to Learning Path
          </Link>

          <button
            type="button"
            onClick={() => void loadAiExercises()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Sparkles className="h-4 w-4 text-emerald-500" />
            Practice Again (New AI Set)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Progress Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-4 px-4">
          <Link
            href="/learn"
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Exit lesson"
          >
            <X className="h-6 w-6" />
          </Link>

          <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 text-sm font-bold text-rose-600">
            <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
            <span>{effectiveHearts}</span>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-2xl px-4 pt-4">
        <UsageBanner refreshKey={usageRefreshKey} rateLimited={rateLimited} />
      </div>

      {/* Active Exercise */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8">
        {!isBannerDismissed && (
          <div
            className={`mb-6 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
              exerciseSource === "ai"
                ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <div className="flex items-center gap-2">
              {exerciseSource === "ai" ? (
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-slate-400" />
              )}
              <span>
                {exerciseSource === "ai"
                  ? "AI-personalized exercises are active for this lesson."
                  : "Using standard fallback exercises (AI unavailable or disabled)."}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {exerciseSource === "ai" ? (
                <button
                  type="button"
                  onClick={useStandardLesson}
                  className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-bold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  Use Standard Lesson
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void loadAiExercises()}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Retry AI
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsBannerDismissed(true)}
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-black/5 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {currentExercise?.type === "multiple-choice" && (
          <MultipleChoiceCard
            exercise={currentExercise}
            selectedIndex={selectedMcIndex}
            isSubmitted={feedback !== null}
            onSelect={setSelectedMcIndex}
          />
        )}

        {currentExercise?.type === "tap-to-build" && (
          <TapToBuildCard
            exercise={currentExercise}
            selectedIndices={selectedTiles}
            isSubmitted={feedback !== null}
            onToggleTile={handleToggleTile}
          />
        )}

        {currentExercise?.type === "expand-sentence" && (
          <ExpandSentenceCard
            exercise={currentExercise}
            value={expandedText}
            isSubmitted={feedback !== null}
            onChange={setExpandedText}
          />
        )}
      </main>

      {/* Floating Duolingo-style Feedback Pop-up */}
      {feedback && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Exercise Feedback"
        >
          <div
            className={`w-full max-w-lg rounded-3xl border-2 p-6 shadow-2xl ${
              feedback.isCorrect
                ? "border-emerald-300 bg-emerald-50"
                : "border-amber-300 bg-amber-50"
            }`}
          >
            <div className="flex items-start gap-3">
              {feedback.isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-amber-600" />
              )}
              <div className="space-y-1.5">
                <p
                  className={`text-base font-extrabold ${
                    feedback.isCorrect ? "text-emerald-900" : "text-amber-900"
                  }`}
                >
                  {feedback.message}
                </p>
                <p className="text-sm text-slate-700">
                  <span className="font-bold">Natural example:</span>{" "}
                  {feedback.naturalExample}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinue}
              className={`mt-5 w-full rounded-2xl border-b-4 px-8 py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition active:translate-y-0.5 active:border-b-0 ${
                feedback.isCorrect
                  ? "border-emerald-700 bg-emerald-500 hover:bg-emerald-600"
                  : "border-amber-700 bg-amber-500 hover:bg-amber-600"
              }`}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <footer className="border-t border-slate-200 bg-white px-4 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <span>
              Exercise {currentIndex + 1} of {exercises.length}
            </span>
            {exerciseSource === "ai" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-600">
                <Sparkles className="h-3 w-3" />
                AI
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                Standard
              </span>
            )}
          </p>

          <button
            type="button"
            disabled={!canCheck || isEvaluating}
            onClick={handleCheck}
            className="w-full shrink-0 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-8 py-3 text-sm font-extrabold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-400 sm:w-auto"
          >
            {isEvaluating ? "Checking..." : "Check"}
          </button>
        </div>
      </footer>
    </div>
  );
}

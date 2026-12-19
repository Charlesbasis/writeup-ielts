"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EvaluationModal } from "@/components/EvaluationModal";
import { PostPracticeFeedbackModal } from "@/components/PostPracticeFeedbackModal";
import { Task1Chart } from "@/components/Task1Chart";
import { UsageBanner } from "@/components/UsageBanner";
import {
  createCheckoutSession,
  evaluateWriting,
  fetchWritingPrompts,
  generateWordChallenge,
  RateLimitError,
  type EvaluateWritingResponse,
  type GeneratedWordChallenge,
  type WritingPromptRecord,
} from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { openCheckout } from "@/lib/paddle";
import { trackEvent } from "@/lib/analytics";
import {
  getTodayDateString,
  loadUserProgress,
  saveUserProgress,
} from "@/lib/storage";

type ChallengeMode = "task1" | "task2";

const TIMER_SECONDS: Record<ChallengeMode, number> = {
  task1: 20 * 60,
  task2: 40 * 60,
};

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface ChallengePreset {
  label: string;
  shortLabel: string;
  minWords: number;
  targetWords: number;
  maxRecommended: number;
  instruction: string;
  prompt: string;
  starter: string;
}

const CHALLENGE_PRESETS: Record<ChallengeMode, ChallengePreset> = {
  task1: {
    label: "Task 1 (160–190 words)",
    shortLabel: "Task 1 (160–190)",
    minWords: 150,
    targetWords: 170,
    maxRecommended: 210,
    instruction:
      "Write at least 150 words (aim for 160–190 words across 4 paragraphs: introduction, overview, and 2 body paragraphs). Summarize key trends objectively without personal opinions.",
    prompt:
      "The chart below shows the percentage change in urban transport usage between 2015 and 2025. Summarize the information by selecting and reporting the main features, and make comparisons where relevant.",
    starter:
      "The bar chart illustrates the percentage change in four modes of urban transport usage between 2015 and 2025. Overall, sustainable transport options experienced notable growth, whereas private car usage declined.",
  },
  task2: {
    label: "Task 2 (270–290 words)",
    shortLabel: "Task 2 (270–290)",
    minWords: 250,
    targetWords: 275,
    maxRecommended: 300,
    instruction:
      "Write at least 250 words (aim for 270–290 words across 4–5 paragraphs: introduction, 2–3 body paragraphs, and conclusion). Address all parts of the prompt with clear examples.",
    prompt:
      "Some people believe that governments should invest more in public libraries, while others argue that digital resources make them obsolete. Discuss both views and give your own opinion.",
    starter:
      "In the digital age, the relevance of traditional public libraries is often debated, with some arguing they are outdated while others emphasize their enduring community value.",
  },
};

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export default function WordChallengePage() {
  const [mode, setMode] = useState<ChallengeMode>("task1");
  const [userText, setUserText] = useState("");
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [usageRefreshKey, setUsageRefreshKey] = useState(0);
  const { data: session } = authClient.useSession();
  const [rateLimited, setRateLimited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [result, setResult] = useState<EvaluateWritingResponse | null>(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [xpAwardedForRun, setXpAwardedForRun] = useState(false);
  const [activeChallenge, setActiveChallenge] =
    useState<GeneratedWordChallenge | null>(null);
  const [challengeSource, setChallengeSource] = useState<
    "library" | "ai" | "fallback"
  >("fallback");
  const [isLoadingChallenge, setIsLoadingChallenge] = useState(true);
  const [showSourceBanner, setShowSourceBanner] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const preset = CHALLENGE_PRESETS[mode];
  const displayPrompt = activeChallenge?.prompt ?? preset.prompt;

  const loadAiChallenge = useCallback(async (targetMode: ChallengeMode) => {
    setIsLoadingChallenge(true);
    setShowSourceBanner(true);
    try {
      try {
        const libraryPrompts = await fetchWritingPrompts(targetMode);
        let seenIds: string[] = [];
        try {
          const raw = window.localStorage.getItem("writeup_seen_prompt_ids");
          seenIds = raw ? (JSON.parse(raw) as string[]) : [];
        } catch {
          seenIds = [];
        }
        const unseen = libraryPrompts.find((p) => !seenIds.includes(p.id));
        if (unseen) {
          try {
            const nextSeen = Array.from(new Set([...seenIds, unseen.id]));
            window.localStorage.setItem(
              "writeup_seen_prompt_ids",
              JSON.stringify(nextSeen)
            );
          } catch {
            // ignore storage errors
          }
          const chart = unseen.chartData as Partial<GeneratedWordChallenge> | null;
          setActiveChallenge({
            mode: unseen.taskType,
            title: unseen.title,
            prompt: unseen.prompt,
            task1Type: chart?.task1Type,
            chartTitle: chart?.chartTitle,
            chartData: Array.isArray(chart?.chartData) ? chart.chartData : undefined,
            tableHeaders: Array.isArray(chart?.tableHeaders)
              ? chart.tableHeaders
              : undefined,
            tableRows: Array.isArray(chart?.tableRows) ? chart.tableRows : undefined,
            processSteps: Array.isArray(chart?.processSteps)
              ? chart.processSteps
              : undefined,
            mapChanges: Array.isArray(chart?.mapChanges)
              ? chart.mapChanges
              : undefined,
          });
          setChallengeSource("library");
          return;
        }
      } catch {
        // Fall through to AI generation if library fetch fails
      }

      const res = await generateWordChallenge(targetMode);
      if (res.source === "ai" && res.challenge) {
        setActiveChallenge(res.challenge);
        setChallengeSource("ai");
      } else {
        setActiveChallenge(null);
        setChallengeSource("fallback");
      }
    } catch {
      setActiveChallenge(null);
      setChallengeSource("fallback");
    } finally {
      setIsLoadingChallenge(false);
    }
  }, []);

  useEffect(() => {
    void loadAiChallenge(mode);
  }, [loadAiChallenge, mode]);

  const [timeLeft, setTimeLeft] = useState<number>(TIMER_SECONDS.task1);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

  return () => window.clearInterval(interval);
  }, [isTimerRunning]);

  function useStandardChallenge() {
    setActiveChallenge(null);
    setChallengeSource("fallback");
    setShowSourceBanner(true);
    setUserText("");
    setResult(null);
    setError(null);
    setXpAwardedForRun(false);
  }
  const targetWords = preset.targetWords;
  const wordCount = countWords(userText);
  const progressPct = Math.min(100, Math.round((wordCount / targetWords) * 100));
  const minReached = wordCount >= preset.minWords;
  const targetReached = wordCount >= targetWords;
  const isOverRecommended = wordCount > preset.maxRecommended;

  function handleModeChange(nextMode: ChallengeMode) {
    setMode(nextMode);
    setUserText("");
    setResult(null);
    setError(null);
    setXpAwardedForRun(false);
    setIsTimerRunning(false);
    setTimeLeft(TIMER_SECONDS[nextMode]);
  }

  function handleReset() {
    setUserText("");
    setResult(null);
    setError(null);
    setXpAwardedForRun(false);
    setIsTimerRunning(false);
    setTimeLeft(TIMER_SECONDS[mode]);
  }

  function handleInsertHint(question: string) {
    const snippet = `\n\nTo address this (${question.replace(/\?$/, "")}): `;
    setUserText((prev) => `${prev.trimEnd()}${snippet}`);
    textareaRef.current?.focus();
  }

  async function handleEvaluate() {
    if (wordCount === 0) {
      setError("Write a few words before requesting AI coaching.");
      return;
    }

    setIsEvaluating(true);
    setError(null);
    setRateLimited(false);
    trackEvent("ai_coach_requested", { targetWords, wordCount });

    try {
      const response = await evaluateWriting({
        prompt: displayPrompt,
        userText,
        targetWords,
        mode,
      });
      setResult(response);
      setUsageRefreshKey((k) => k + 1);
      trackEvent("word_challenge_submitted", {
        targetWords,
        wordCount: response.wordCount,
        repetitionWarning: response.repetitionWarning,
      });

      if (
        !xpAwardedForRun &&
        response.wordCount >= targetWords &&
        !response.repetitionWarning
      ) {
        const earned = response.xpEarned > 0 ? response.xpEarned : 25;
        const current = loadUserProgress();
        const today = getTodayDateString();
        const nextStreak =
          current.lastActiveDate === today
            ? current.streak
            : Math.max(1, current.streak + 1);
        saveUserProgress({
          ...current,
          xp: current.xp + earned,
          streak: nextStreak,
          lastActiveDate: today,
        });
        setXpAwardedForRun(true);
      }
    } catch (err) {
      if (err instanceof RateLimitError) {
        setRateLimited(true);
        setUsageRefreshKey((k) => k + 1);
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach AI Coach right now. Please try again."
      );
    } finally {
      setIsEvaluating(false);
    }
  }

  async function handleUpgrade() {
    setUpgrading(true);
    try {
      const { checkoutUrl } = await createCheckoutSession();
      await openCheckout(checkoutUrl, () => {
        setRateLimited(false);
        setError(null);
        setUsageRefreshKey((k) => k + 1);
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start checkout."
      );
    } finally {
      setUpgrading(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <UsageBanner refreshKey={usageRefreshKey} rateLimited={rateLimited} />
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
              <PenTool className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                IELTS Writing Practice
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Write a complete IELTS Task 1 or Task 2 response from scratch
                with real-time word count and AI coaching.
              </p>
            </div>
          </div>
        </header>

        <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
            <div
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/95 px-3 py-1.5 shadow-sm backdrop-blur"
              aria-label="Exam countdown timer"
            >
              <Clock className="h-4 w-4 text-slate-500" />
              <span
                className={`font-mono text-sm font-bold ${
                  timeLeft === 0
                    ? "text-rose-600"
                    : timeLeft <= 120
                      ? "text-amber-600"
                      : "text-slate-800"
                }`}
              >
                {formatTimer(timeLeft)}
              </span>
              <button
                type="button"
                onClick={() => setIsTimerRunning((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"
                aria-label={isTimerRunning ? "Pause timer" : "Start timer"}
              >
                {isTimerRunning ? (
                  <>
                    <Pause className="h-3 w-3" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" />
                    Start
                  </>
                )}
              </button>
            </div>

            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
              role="group"
              aria-label="Word count target"
            >
              {(["task1", "task2"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeChange(m)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    mode === m
                      ? "bg-sky-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {CHALLENGE_PRESETS[m].shortLabel}
                </button>
              ))}
            </div>
          </div>

        {showSourceBanner && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              {isLoadingChallenge ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                  <span>Generating fresh AI challenge...</span>
                </>
              ) : challengeSource === "library" ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Library {preset.shortLabel} prompt</span>
                </>
              ) : challengeSource === "ai" ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                  <span>AI-generated {preset.shortLabel} challenge</span>
                </>
              ) : (
                <span>
                  Standard {preset.shortLabel} prompt (AI unavailable)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!isLoadingChallenge &&
                (challengeSource === "ai" || challengeSource === "library") && (
                  <button
                    type="button"
                    onClick={useStandardChallenge}
                    className="font-semibold text-slate-600 underline hover:text-slate-900"
                  >
                    Use standard prompt
                  </button>
                )}
              {!isLoadingChallenge && challengeSource === "fallback" && (
                <button
                  type="button"
                  onClick={() => void loadAiChallenge(mode)}
                  className="font-semibold text-sky-600 underline hover:text-sky-700"
                >
                  Regenerate with AI
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss status"
                onClick={() => setShowSourceBanner(false)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {preset.label} Prompt
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {displayPrompt}
            </p>
            <p className="mt-2 text-xs text-slate-600">{preset.instruction}</p>
            {mode === "task1" && (
              <Task1Chart
                title={activeChallenge?.chartTitle ?? "Task 1 Visual"}
                task1Type={activeChallenge?.task1Type}
                data={activeChallenge?.chartData}
                tableHeaders={activeChallenge?.tableHeaders}
                tableRows={activeChallenge?.tableRows}
                processSteps={activeChallenge?.processSteps}
                mapChanges={activeChallenge?.mapChanges}
              />
            )}
          </div>

          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-700">
              Word Count:{" "}
              <span
                data-testid="word-count"
                className={
                  targetReached
                    ? "text-emerald-600"
                    : minReached
                      ? "text-amber-600"
                      : "text-slate-900"
                }
              >
                {wordCount}
              </span>{" "}
              / {targetWords}
              <span className="ml-2 text-xs font-normal text-slate-500">
                (Min: {preset.minWords})
              </span>
            </span>
            <span className="text-xs font-bold text-slate-500">
              {progressPct}%
            </span>
          </div>

          {isOverRecommended && (
            <p className="mb-2 text-xs font-medium text-amber-600">
              Tip: You&apos;re above {preset.maxRecommended} words — keep your
              response concise to stay within IELTS timing.
            </p>
          )}

          <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all duration-300 ${
                targetReached ? "bg-emerald-500" : "bg-sky-500"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {timeLeft === 0 && (
            <div
              role="status"
              className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700"
            >
              Time&apos;s up! Writing is locked.
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={userText}
            onChange={(e) => setUserText(e.target.value)}
            disabled={timeLeft === 0}
            rows={9}
            aria-label="Your IELTS response"
            placeholder="Continue writing from the starter sentence..."
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            autoComplete="off"
            className="w-full rounded-xl border border-slate-300 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          />

          {error && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <span>{error}</span>
              {rateLimited &&
                (session?.user ? (
                  <button
                    type="button"
                    onClick={handleUpgrade}
                    disabled={upgrading}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    {upgrading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Upgrade to Pro
                  </button>
                ) : (
                  <Link
                    href="/auth"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    Sign in to Upgrade
                  </Link>
                ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Starter
            </button>

            <button
              type="button"
              onClick={handleEvaluate}
              disabled={isEvaluating}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
            >
              {isEvaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Evaluating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Get AI Coaching
                </>
              )}
            </button>
          </div>
        </section>

        {result && (
          <EvaluationModal
            result={result}
            onClose={() => {
              setResult(null);
              setShowFeedbackModal(true);
            }}
          />
        )}
        <PostPracticeFeedbackModal
          open={showFeedbackModal}
          onClose={() => setShowFeedbackModal(false)}
          taskType={mode === "task1" ? "task1" : "task2"}
        />
      </div>
    </AppShell>
  );
}

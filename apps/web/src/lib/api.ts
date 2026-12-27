import type { Exercise } from "@/types/learning";

export interface GrammarFix {
  original: string;
  suggestion: string;
  reason: string;
}

export interface EvaluateWritingRequest {
  prompt: string;
  userText: string;
  targetWords: number;
  mode?: "task1" | "task2";
}

export interface CriterionFeedback {
  criterion:
    | "task_achievement"
    | "coherence_cohesion"
    | "lexical_resource"
    | "grammatical_range_accuracy";
  label: string;
  band: number;
  descriptorSummary: string;
  strengths: string[];
  mistakes: string[];
  nextBandTip: string;
}

export interface EvaluateWritingResponse {
  wordCount: number;
  repetitionWarning: boolean;
  overallBand: number;
  bandSummary: string;
  criteria: CriterionFeedback[];
  strengths: string[];
  missingDevelopment: string[];
  guidingQuestions: string[];
  grammarFixes: GrammarFix[];
  xpEarned: number;
  isOffTopic?: boolean;
  band8Rewrite?: string;
  isFallback?: boolean;
}

function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (configured !== undefined) {
    return configured.replace(/\/+$/, "");
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_API_URL must be defined for production builds (set to your domain or empty string for same-origin)."
    );
  }

  return "http://localhost:3001";
}

export const API_BASE_URL = resolveApiBaseUrl();

export class RateLimitError extends Error {
  status = 429 as const;
  tier?: "guest" | "free" | "paid";
  limit?: number;
  resetAt?: string;

  constructor(
    message: string,
    details?: { tier?: "guest" | "free" | "paid"; limit?: number; resetAt?: string }
  ) {
    super(message);
    this.name = "RateLimitError";
    this.tier = details?.tier;
    this.limit = details?.limit;
    this.resetAt = details?.resetAt;
  }
}

export async function evaluateWriting(
  payload: EvaluateWritingRequest
): Promise<EvaluateWritingResponse> {
  const response = await fetch(`${API_BASE_URL}/api/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  if (response.status === 429) {
    let details: { error?: string; tier?: "guest" | "free" | "paid"; limit?: number; resetAt?: string } = {};
    try {
      details = (await response.json()) as typeof details;
    } catch {
      // ignore non-JSON 429 body
    }
    throw new RateLimitError(
      details.error ?? "Evaluation limit reached.",
      { tier: details.tier, limit: details.limit, resetAt: details.resetAt }
    );
  }

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return (await response.json()) as EvaluateWritingResponse;
}

export interface UsageInfo {
  tier: "guest" | "free" | "paid";
  used: number;
  limit: number | null;
  remaining: number | null;
  resetAt: string;
}

export async function getUsage(): Promise<UsageInfo> {
  const response = await fetch(`${API_BASE_URL}/api/usage`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  return (await response.json()) as UsageInfo;
}

export async function createCheckoutSession(params?: {
  plan?: string;
  currency?: string;
}): Promise<{ checkoutUrl: string }> {
  const response = await fetch(`${API_BASE_URL}/api/billing/checkout`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      plan: params?.plan,
      currency: params?.currency,
    }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `API error: ${response.status}`);
  }
  return (await response.json()) as { checkoutUrl: string };
}

export async function createPortalSession(): Promise<{ portalUrl: string }> {
  const response = await fetch(`${API_BASE_URL}/api/billing/portal`, {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `API error: ${response.status}`);
  }
  return (await response.json()) as { portalUrl: string };
}

export interface GenerateLessonRequest {
  lessonId: string;
  lessonTitle: string;
  lessonDescription: string;
}

export interface GenerateLessonResponse {
  exercises: Exercise[] | null;
  source: "ai" | "fallback";
  persisted?: boolean;
}

export class LessonAccessError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "LessonAccessError";
    this.status = status;
    this.code = code;
  }
}

export async function fetchLessonExercises(
  lessonId: string
): Promise<{ lessonId: string; exercises: Exercise[] }> {
  const response = await fetch(
    `${API_BASE_URL}/api/lessons/${encodeURIComponent(lessonId)}`,
    {
      credentials: "include",
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };
    throw new LessonAccessError(
      body.error ?? `API error: ${response.status}`,
      response.status,
      body.code
    );
  }

  return (await response.json()) as { lessonId: string; exercises: Exercise[] };
}

export async function generateLessonExercises(
  payload: GenerateLessonRequest
): Promise<GenerateLessonResponse> {
  const response = await fetch(`${API_BASE_URL}/api/lessons/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return (await response.json()) as GenerateLessonResponse;
}

export type Task1Type =
  | "bar"
  | "line"
  | "pie"
  | "table"
  | "process"
  | "map";

export interface Task1ChartDatum {
  label: string;
  value: number;
}

export interface MapChange {
  before: string;
  after: string;
}

export interface GeneratedWordChallenge {
  mode: "task1" | "task2";
  task1Type?: Task1Type;
  title: string;
  prompt: string;
  chartTitle?: string;
  chartData?: Task1ChartDatum[];
  tableHeaders?: string[];
  tableRows?: string[][];
  processSteps?: string[];
  mapChanges?: MapChange[];
}

export interface GenerateWordChallengeResponse {
  challenge: GeneratedWordChallenge | null;
  source: "ai" | "fallback";
}

export async function generateWordChallenge(
  mode: "task1" | "task2",
  task1Type?: Task1Type
): Promise<GenerateWordChallengeResponse> {
  const response = await fetch(`${API_BASE_URL}/api/word-challenge/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, task1Type }),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return (await response.json()) as GenerateWordChallengeResponse;
}

export interface WritingPromptRecord {
  id: string;
  taskType: "task1" | "task2";
  category: string;
  title: string;
  prompt: string;
  chartData: Record<string, unknown> | null;
  sourceLabel: string | null;
  difficulty: string;
}

export async function fetchWritingPrompts(
  taskType: "task1" | "task2"
): Promise<WritingPromptRecord[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/prompts?taskType=${encodeURIComponent(taskType)}`
  );
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  const data = (await response.json()) as { prompts?: WritingPromptRecord[] };
  return Array.isArray(data.prompts) ? data.prompts : [];
}

export interface GradeExerciseResponse {
  isCorrect: boolean;
  message: string;
  naturalExample: string;
}

export async function gradeExerciseOnServer(
  lessonId: string,
  exerciseId: string,
  answer: number | string
): Promise<GradeExerciseResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/lessons/${encodeURIComponent(lessonId)}/exercises/${encodeURIComponent(exerciseId)}/grade`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ answer }),
    }
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `API error: ${response.status}`);
  }
  return (await response.json()) as GradeExerciseResponse;
}

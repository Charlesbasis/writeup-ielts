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

const API_BASE_URL = resolveApiBaseUrl();

export async function evaluateWriting(
  payload: EvaluateWritingRequest
): Promise<EvaluateWritingResponse> {
  const response = await fetch(`${API_BASE_URL}/api/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return (await response.json()) as EvaluateWritingResponse;
}

export interface GenerateLessonRequest {
  lessonId: string;
  lessonTitle: string;
  lessonDescription: string;
}

export interface GenerateLessonResponse {
  exercises: Exercise[] | null;
  source: "ai" | "fallback";
}

export async function generateLessonExercises(
  payload: GenerateLessonRequest
): Promise<GenerateLessonResponse> {
  const response = await fetch(`${API_BASE_URL}/api/lessons/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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

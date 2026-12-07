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
}

export interface EvaluateWritingResponse {
  wordCount: number;
  repetitionWarning: boolean;
  strengths: string[];
  missingDevelopment: string[];
  guidingQuestions: string[];
  grammarFixes: GrammarFix[];
  xpEarned: number;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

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

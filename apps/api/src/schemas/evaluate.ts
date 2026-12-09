import { z } from "zod";

export const EvaluateRequestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  userText: z.string().min(1, "User text is required"),
  targetWords: z.number().int().positive().max(1000),
  mode: z.enum(["task1", "task2"]).optional().default("task2"),
});

export type EvaluateRequest = z.infer<typeof EvaluateRequestSchema>;

export const GrammarFixSchema = z.object({
  original: z.string(),
  suggestion: z.string(),
  reason: z.string(),
});

export const EvaluateResponseSchema = z.object({
  wordCount: z.number().int().nonnegative(),
  repetitionWarning: z.boolean(),
  strengths: z.array(z.string()),
  missingDevelopment: z.array(z.string()),
  guidingQuestions: z.array(z.string()),
  grammarFixes: z.array(GrammarFixSchema),
  xpEarned: z.number().int().nonnegative(),
});

export type EvaluateResponse = z.infer<typeof EvaluateResponseSchema>;

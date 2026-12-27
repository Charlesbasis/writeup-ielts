import { z } from "zod";

export const EvaluateRequestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required").max(1500, "Prompt is too long"),
  userText: z.string().min(1, "User text is required").max(6000, "Essay is too long"),
  targetWords: z.number().int().positive().max(1000),
  mode: z.enum(["task1", "task2"]).optional().default("task2"),
});

export type EvaluateRequest = z.infer<typeof EvaluateRequestSchema>;

export const GrammarFixSchema = z.object({
  original: z.string(),
  suggestion: z.string(),
  reason: z.string(),
});

export const CriterionFeedbackSchema = z.object({
  criterion: z.enum([
    "task_achievement",
    "coherence_cohesion",
    "lexical_resource",
    "grammatical_range_accuracy",
  ]),
  label: z.string(),
  band: z.number().min(0).max(9),
  descriptorSummary: z.string(),
  strengths: z.array(z.string()),
  mistakes: z.array(z.string()),
  nextBandTip: z.string(),
});

export const EvaluateResponseSchema = z.object({
  wordCount: z.number().int().nonnegative(),
  repetitionWarning: z.boolean(),
  overallBand: z.number().min(0).max(9),
  bandSummary: z.string(),
  criteria: z.array(CriterionFeedbackSchema).length(4),
  strengths: z.array(z.string()),
  missingDevelopment: z.array(z.string()),
  guidingQuestions: z.array(z.string()),
  grammarFixes: z.array(GrammarFixSchema),
  xpEarned: z.number().int().nonnegative(),
  isOffTopic: z.boolean().optional(),
  band8Rewrite: z.string().optional(),
  isFallback: z.boolean().optional(),
});

export type CriterionFeedback = z.infer<typeof CriterionFeedbackSchema>;
export type EvaluateResponse = z.infer<typeof EvaluateResponseSchema>;

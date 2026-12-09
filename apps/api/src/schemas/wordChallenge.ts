import { z } from "zod";

export const GenerateWordChallengeRequestSchema = z.object({
  mode: z.enum(["task1", "task2"]),
});

export type GenerateWordChallengeRequest = z.infer<
  typeof GenerateWordChallengeRequestSchema
>;

export const Task1ChartDatumSchema = z.object({
  label: z.string().min(1),
  value: z.number(),
});

export const GeneratedWordChallengeSchema = z.object({
  mode: z.enum(["task1", "task2"]),
  title: z.string().min(1),
  prompt: z.string().min(1),
  chartTitle: z.string().min(1).optional(),
  chartData: z.array(Task1ChartDatumSchema).min(3).max(6).optional(),
});

export type GeneratedWordChallenge = z.infer<
  typeof GeneratedWordChallengeSchema
>;

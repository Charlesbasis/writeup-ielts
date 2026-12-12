import { z } from "zod";

export const Task1TypeSchema = z.enum([
  "bar",
  "line",
  "pie",
  "table",
  "process",
  "map",
]);

export type Task1Type = z.infer<typeof Task1TypeSchema>;

export const GenerateWordChallengeRequestSchema = z.object({
  mode: z.enum(["task1", "task2"]),
  task1Type: Task1TypeSchema.optional(),
});

export type GenerateWordChallengeRequest = z.infer<
  typeof GenerateWordChallengeRequestSchema
>;

export const Task1ChartDatumSchema = z.object({
  label: z.string().min(1),
  value: z.number(),
});

export const MapChangeSchema = z.object({
  before: z.string().min(1),
  after: z.string().min(1),
});

export const GeneratedWordChallengeSchema = z.object({
  mode: z.enum(["task1", "task2"]),
  task1Type: Task1TypeSchema.optional(),
  title: z.string().min(1),
  prompt: z.string().min(1),
  chartTitle: z.string().min(1).optional(),
  chartData: z.array(Task1ChartDatumSchema).min(3).max(6).optional(),
  tableHeaders: z.array(z.string().min(1)).min(2).max(5).optional(),
  tableRows: z.array(z.array(z.string().min(1))).min(2).max(6).optional(),
  processSteps: z.array(z.string().min(1)).min(3).max(8).optional(),
  mapChanges: z.array(MapChangeSchema).min(2).max(6).optional(),
});

export type GeneratedWordChallenge = z.infer<
  typeof GeneratedWordChallengeSchema
>;

import { z } from "zod";

export const GenerateLessonRequestSchema = z.object({
  lessonId: z.string().min(1),
  lessonTitle: z.string().min(1),
  lessonDescription: z.string().min(1),
});

export type GenerateLessonRequest = z.infer<typeof GenerateLessonRequestSchema>;

export const MultipleChoiceExerciseSchema = z.object({
  id: z.string(),
  type: z.literal("multiple-choice"),
  prompt: z.string(),
  options: z.array(z.string()).min(3).max(4),
  correctIndex: z.number().int().nonnegative(),
  explanation: z.string(),
  naturalExample: z.string(),
});

export const TapToBuildExerciseSchema = z.object({
  id: z.string(),
  type: z.literal("tap-to-build"),
  prompt: z.string(),
  tiles: z.array(z.string()).min(3),
  correctSentence: z.string(),
  explanation: z.string(),
  naturalExample: z.string(),
});

export const ExpandSentenceExerciseSchema = z.object({
  id: z.string(),
  type: z.literal("expand-sentence"),
  prompt: z.string(),
  baseSentence: z.string(),
  minWords: z.number().int().positive(),
  guidingHint: z.string(),
  naturalExample: z.string(),
});

export const ExerciseSchema = z.discriminatedUnion("type", [
  MultipleChoiceExerciseSchema,
  TapToBuildExerciseSchema,
  ExpandSentenceExerciseSchema,
]);

export const GenerateLessonResponseSchema = z.object({
  exercises: z.array(ExerciseSchema).length(3),
});

export type GeneratedExercise = z.infer<typeof ExerciseSchema>;

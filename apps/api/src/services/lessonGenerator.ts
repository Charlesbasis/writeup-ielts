import { GoogleGenAI } from "@google/genai";
import { LESSON_EXERCISES } from "../data/exercises";
import {
  GenerateLessonResponseSchema,
  type GenerateLessonRequest,
  type GeneratedExercise,
} from "../schemas/lesson";

export async function generateLessonExercises(
  input: GenerateLessonRequest
): Promise<GeneratedExercise[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[lessonGenerator] GEMINI_API_KEY is missing");
    return null;
  }

  const staticExpand = LESSON_EXERCISES[input.lessonId]?.find(
    (ex) => ex.type === "expand-sentence"
  );
  const staticMinWords =
    staticExpand && "minWords" in staticExpand ? staticExpand.minWords : 10;
  const targetMinWords = input.lessonId === "u3-l3" ? 10 : staticMinWords;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = `You are an IELTS Writing curriculum designer.
Generate exactly 3 interactive exercises for the lesson "${input.lessonTitle}" (${input.lessonDescription}).
Return ONLY valid JSON matching:
{
  "exercises": [
    {
      "id": "${input.lessonId}-ai-1",
      "type": "multiple-choice",
      "prompt": "string",
      "options": ["string", "string", "string"],
      "correctIndex": 0,
      "explanation": "string",
      "naturalExample": "string"
    },
    {
      "id": "${input.lessonId}-ai-2",
      "type": "tap-to-build",
      "prompt": "string",
      "tiles": ["shuffled", "word", "tiles"],
      "correctSentence": "exact joined tiles with spaces",
      "explanation": "string",
      "naturalExample": "string"
    },
    {
      "id": "${input.lessonId}-ai-3",
      "type": "expand-sentence",
      "prompt": "string",
      "baseSentence": "short 3-5 word sentence",
      "minWords": ${targetMinWords},
      "guidingHint": "string",
      "naturalExample": "string (at least ${targetMinWords} words)"
    }
  ]
}
Make sure tap-to-build "tiles" are shuffled and joining them with spaces equals "correctSentence".
For expand-sentence, "naturalExample" MUST contain at least ${targetMinWords} space-separated words (count carefully before returning; aim for ${targetMinWords + 4} to ${targetMinWords + 12} words).`;

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: `Generate 3 fresh IELTS Writing exercises for lesson: ${input.lessonTitle} — ${input.lessonDescription}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return null;
    }

    const parsed = GenerateLessonResponseSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) {
      // console.error("[lessonGenerator] Zod validation failed:", parsed.error.flatten());
      return null;
    }

    const exercises = parsed.data.exercises.map((ex) =>
      ex.type === "expand-sentence" ? { ...ex, minWords: staticMinWords } : ex
    );

    const invalidExpand = exercises.some(
      (ex) =>
        ex.type === "expand-sentence" &&
        ex.naturalExample.trim().split(/\s+/).filter(Boolean).length < targetMinWords
    );
    if (invalidExpand) {
      return null;
    }

    return exercises;
  } catch (err) {
    // console.error("[lessonGenerator] Gemini error:", err);
    return null;
  }
}

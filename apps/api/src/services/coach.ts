import { GoogleGenAI } from "@google/genai";
import {
  EvaluateResponseSchema,
  type EvaluateRequest,
  type EvaluateResponse,
} from "../schemas/evaluate";

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}

function detectRepetition(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 4);

  if (words.length < 6) return false;

  const counts = new Map<string, number>();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  for (const count of counts.values()) {
    if (count >= 3) return true;
  }
  return false;
}

function buildFallbackEvaluation(input: EvaluateRequest): EvaluateResponse {
  const wordCount = countWords(input.userText);
  const repetitionWarning = detectRepetition(input.userText);
  const meetsTarget = wordCount >= input.targetWords;

  const strengths: string[] = [];
  if (wordCount > 0) {
    strengths.push("You expressed a clear starting idea.");
  }
  if (meetsTarget) {
    strengths.push(
      `You reached ${wordCount} words, meeting the ${input.targetWords}-word target.`
    );
  }

  const missingDevelopment: string[] = [];
  if (!meetsTarget) {
    missingDevelopment.push(
      `Your response is ${wordCount} words (target: ${input.targetWords}+). Add a reason or concrete example to develop it naturally.`
    );
  }
  if (repetitionWarning) {
    missingDevelopment.push(
      "Some key words are repeated. Try using synonyms or explaining a new angle."
    );
  }

  return {
    wordCount,
    repetitionWarning,
    strengths,
    missingDevelopment,
    guidingQuestions: [
      "Why is this point important in real life?",
      "Can you add a specific example or consequence?",
    ],
    grammarFixes: [],
    xpEarned: meetsTarget ? 15 : 10,
  };
}

export async function evaluateWriting(
  input: EvaluateRequest
): Promise<EvaluateResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackEvaluation(input);
  }

  const wordCount = countWords(input.userText);
  const repetitionWarning = detectRepetition(input.userText);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = `You are an encouraging IELTS Writing coach. Evaluate the student's response to the prompt.
Help them overcome low word counts by developing ideas naturally (Why, How, Consequences, Examples) rather than repeating words.
Return ONLY valid JSON matching this exact structure:
{
  "wordCount": number,
  "repetitionWarning": boolean,
  "strengths": string[],
  "missingDevelopment": string[],
  "guidingQuestions": string[],
  "grammarFixes": [{ "original": string, "suggestion": string, "reason": string }],
  "xpEarned": number
}`;

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: `Prompt: ${input.prompt}\nTarget Words: ${input.targetWords}\nStudent Response (${wordCount} words): ${input.userText}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return buildFallbackEvaluation(input);
    }

    const parsed = EvaluateResponseSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) {
      return buildFallbackEvaluation(input);
    }

    return {
      ...parsed.data,
      wordCount,
      repetitionWarning: parsed.data.repetitionWarning || repetitionWarning,
    };
  } catch {
    return buildFallbackEvaluation(input);
  }
}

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

  const isTask1 = input.mode === "task1";

  const missingDevelopment: string[] = [];
  if (!meetsTarget) {
    missingDevelopment.push(
      isTask1
        ? `Your response is ${wordCount} words (target: ${input.targetWords}+). Summarize the main overview and compare key figures or trends.`
        : `Your response is ${wordCount} words (target: ${input.targetWords}+). Add a reason or concrete example to develop it naturally.`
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
    guidingQuestions: isTask1
      ? [
          "Did you include a clear overview summarizing the main trends or features?",
          "Can you compare the highest and lowest figures using specific data?",
        ]
      : [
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
    const isTask1 = input.mode === "task1";
    const taskGuidance = isTask1
      ? "This is an IELTS Academic Writing Task 1 report. Focus on whether the student included a clear overview of main trends/features, highlighted key comparisons with specific data, and maintained an objective, factual tone without personal opinions."
      : "This is an IELTS Writing Task 2 essay. Help them overcome low word counts by developing ideas naturally (Why, How, Consequences, Examples) rather than repeating words.";
    const systemInstruction = `You are an encouraging IELTS Writing coach. Evaluate the student's response to the prompt.
${taskGuidance}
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

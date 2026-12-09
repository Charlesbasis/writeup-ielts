import { GoogleGenAI } from "@google/genai";
import {
  GeneratedWordChallengeSchema,
  type GenerateWordChallengeRequest,
  type GeneratedWordChallenge,
} from "../schemas/wordChallenge";

export async function generateWordChallenge(
  input: GenerateWordChallengeRequest
): Promise<GeneratedWordChallenge | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[wordChallengeGenerator] GEMINI_API_KEY is missing");
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const isTask1 = input.mode === "task1";

    const systemInstruction = isTask1
      ? `You are an IELTS Academic Writing Task 1 examiner.
Generate 1 fresh IELTS Academic Writing Task 1 prompt with a bar chart dataset showing percentage changes (positive or negative, between -40 and 80).
Return ONLY valid JSON matching:
{
  "mode": "task1",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 prompt instruction (e.g. 'The chart below shows... Summarise the information by selecting and reporting the main features, and make comparisons where relevant.')",
  "chartTitle": "Short chart title with units, e.g. 'Annual Percentage Change (%)'",
  "chartData": [
    { "label": "Category 1", "value": 35 },
    { "label": "Category 2", "value": 20 },
    { "label": "Category 3", "value": 10 },
    { "label": "Category 4", "value": -15 }
  ]
}
Include 4 categories in chartData.`
      : `You are an IELTS Academic Writing Task 2 examiner.
Generate 1 fresh IELTS Academic Writing Task 2 essay prompt.
Return ONLY valid JSON matching:
{
  "mode": "task2",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 2 essay question ending with 'Give reasons for your answer and include any relevant examples from your own knowledge or experience.'"
}`;

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `Generate 1 fresh IELTS Writing ${isTask1 ? "Task 1 (with chartData)" : "Task 2"} challenge.`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return null;
    }

    const parsed = GeneratedWordChallengeSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) {
      return null;
    }

    if (isTask1 && (!parsed.data.chartData || parsed.data.chartData.length < 3)) {
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

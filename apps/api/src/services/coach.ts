import { GoogleGenAI } from "@google/genai";
import * as Sentry from "@sentry/node";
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

  const baseBand = meetsTarget ? 6.0 : wordCount >= input.targetWords * 0.6 ? 5.5 : 5.0;
  const lexicalBand = repetitionWarning ? Math.max(4.5, baseBand - 0.5) : baseBand;
  const overallBand = Math.round(((baseBand * 3 + lexicalBand) / 4) * 2) / 2;

  return {
    wordCount,
    repetitionWarning,
    overallBand,
    bandSummary: meetsTarget
      ? `Band ${overallBand.toFixed(1)}: Solid foundation meeting target length. Focus on precision and complex structures to reach Band ${(overallBand + 0.5).toFixed(1)}+.`
      : `Band ${overallBand.toFixed(1)}: Good start, but needs fuller development to reach target length and Band ${(overallBand + 0.5).toFixed(1)}+.`,
    criteria: [
      {
        criterion: "task_achievement",
        label: isTask1 ? "Task Achievement" : "Task Response",
        band: baseBand,
        descriptorSummary: meetsTarget
          ? "Addresses the prompt with relevant ideas and adequate length."
          : "Partially addresses the prompt; key ideas need fuller development.",
        strengths: wordCount > 0 ? ["Clear attempt to address the prompt."] : [],
        mistakes: !meetsTarget
          ? [`Response is ${wordCount} words (target ${input.targetWords}+).`]
          : [],
        nextBandTip: isTask1
          ? "Include a clear overview summarizing the main trend and support comparisons with exact figures."
          : "Extend each main point with a clear reason and a concrete real-world example.",
      },
      {
        criterion: "coherence_cohesion",
        label: "Coherence & Cohesion",
        band: baseBand,
        descriptorSummary: "Ideas follow a logical progression with basic linking.",
        strengths: ["Readable sentence flow."],
        mistakes: [],
        nextBandTip: "Use varied cohesive devices (e.g., 'In contrast', 'Consequently') rather than repetitive starters.",
      },
      {
        criterion: "lexical_resource",
        label: "Lexical Resource",
        band: lexicalBand,
        descriptorSummary: repetitionWarning
          ? "Adequate vocabulary, though some key words are repeated."
          : "Appropriate vocabulary for the task.",
        strengths: ["Uses topic-relevant words."],
        mistakes: repetitionWarning ? ["Repeated key vocabulary 3+ times."] : [],
        nextBandTip: "Replace repeated words with precise synonyms and natural collocations.",
      },
      {
        criterion: "grammatical_range_accuracy",
        label: "Grammatical Range & Accuracy",
        band: baseBand,
        descriptorSummary: "Uses a mix of simple and compound sentences.",
        strengths: ["Generally clear sentence structure."],
        mistakes: [],
        nextBandTip: "Incorporate complex clauses (relative clauses, conditionals, passive voice) accurately.",
      },
    ],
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
    isFallback: true,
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
    const systemInstruction = `You are an official IELTS Writing examiner and encouraging coach. Evaluate the student's response using official IELTS Writing band descriptors (0 to 9 in 0.5 increments).
${taskGuidance}
Score all 4 official IELTS criteria:
1. "task_achievement" (label: "${isTask1 ? "Task Achievement" : "Task Response"}")
2. "coherence_cohesion" (label: "Coherence & Cohesion")
3. "lexical_resource" (label: "Lexical Resource")
4. "grammatical_range_accuracy" (label: "Grammatical Range & Accuracy")

Compute "overallBand" as the average of the 4 criteria rounded to the nearest 0.5.
For each criterion, provide:
- "descriptorSummary": 1 concise sentence matching official IELTS band descriptors for that band.
- "strengths": specific things done well.
- "mistakes": specific mistakes, gaps, or weaknesses found in the text.
- "nextBandTip": actionable advice to reach the next 0.5–1.0 band higher.

Return ONLY valid JSON matching this exact structure:
{
  "wordCount": number,
  "repetitionWarning": boolean,
  "overallBand": number,
  "bandSummary": string,
  "criteria": [
    {
      "criterion": "task_achievement" | "coherence_cohesion" | "lexical_resource" | "grammatical_range_accuracy",
      "label": string,
      "band": number,
      "descriptorSummary": string,
      "strengths": string[],
      "mistakes": string[],
      "nextBandTip": string
    }
  ],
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

    const avgBand =
      parsed.data.criteria.reduce((sum, c) => sum + c.band, 0) /
      parsed.data.criteria.length;
    const overallBand = Math.round(avgBand * 2) / 2;

    return {
      ...parsed.data,
      overallBand,
      wordCount,
      repetitionWarning: parsed.data.repetitionWarning || repetitionWarning,
      isFallback: false,
    };
  } catch (err) {
    console.error("[evaluateWriting] AI evaluation failed:", err);
    Sentry.captureException(err);
    return buildFallbackEvaluation(input);
  }
}

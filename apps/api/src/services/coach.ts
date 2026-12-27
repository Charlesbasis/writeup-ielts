import { GoogleGenAI } from "@google/genai";
import * as Sentry from "@sentry/bun";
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

async function checkOffTopic(
  ai: GoogleGenAI,
  prompt: string,
  userText: string
): Promise<boolean> {
  try {
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_FAST_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `Does this essay address the prompt? Reply with ONLY "YES" or "NO".\n\nPrompt: ${prompt}\n\nEssay: ${userText.slice(0, 2000)}`,
      config: { temperature: 0 },
    });
    const answer = (res.text ?? "").trim().toUpperCase();
    return answer.startsWith("NO");
  } catch {
    return false;
  }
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
    const isOffTopic = await checkOffTopic(ai, input.prompt, input.userText);
    const minWords = isTask1 ? 150 : 250;
    const taskGuidance = isTask1
      ? `This is an IELTS Academic Writing Task 1 report (official minimum: ${minWords} words). Check for a clear overview of main trends/features, accurate key comparisons with specific data, and an objective, factual tone without personal opinions. Penalize Task Achievement if under ${minWords} words or missing an overview.`
      : `This is an IELTS Writing Task 2 essay (official minimum: ${minWords} words). Check that all parts of the prompt are addressed with a clear position, well-developed arguments (Why, How, Consequences, Examples), and logical paragraphing. Penalize Task Response if under ${minWords} words or ideas are underdeveloped.`;
    const systemInstruction = `You are a strict, calibrated official IELTS Writing examiner. Do NOT inflate scores—most learners who make frequent grammar/lexical errors, repeat ideas, lack a clear overview (Task 1), or under-develop arguments (Task 2) are Band 5, NOT Band 6.

${taskGuidance}

Score all 4 official IELTS criteria using WHOLE BANDS ONLY (integers 0 to 9), calibrated strictly to these official anchors:
- Band 4: Minimal/tangential response; no clear progression; basic/repetitive vocabulary; very frequent grammar errors that often impede meaning.
- Band 5: Partially addresses task (or missing overview in Task 1 / underdeveloped or repetitive ideas in Task 2); inadequate/inaccurate/mechanical linking; limited vocabulary with noticeable spelling/word-choice errors; attempts complex sentences but they are usually faulty, frequent basic errors.
- Band 6: Addresses all parts of the task (even if unevenly) with a relevant position/overview; coherent overall progression though cohesion may be faulty/mechanical; adequate vocabulary with some inaccuracy; mix of simple and complex structures with errors that rarely reduce communication.
- Band 7: Covers all requirements with clear overview/position and well-extended ideas; logical progression with varied cohesive devices; sufficient, less common lexis with occasional errors; variety of complex structures with frequent error-free sentences.
- Band 8+: Full, well-developed, precise, natural, and largely error-free.

Criteria:
1. "task_achievement" (label: "${isTask1 ? "Task Achievement" : "Task Response"}")
2. "coherence_cohesion" (label: "Coherence & Cohesion")
3. "lexical_resource" (label: "Lexical Resource")
4. "grammatical_range_accuracy" (label: "Grammatical Range & Accuracy")

Compute "overallBand" as the exact mean of the 4 whole-band criteria rounded to the nearest 0.5 (e.g. 6.25 -> 6.5, 6.75 -> 7.0).
For each criterion, provide:
- "descriptorSummary": 1 concise sentence matching official IELTS band descriptors for that band.
- "strengths": specific things done well.
- "mistakes": specific mistakes, gaps, or weaknesses found in the text.
- "nextBandTip": actionable advice to reach the next band higher.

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
  "band8Rewrite": string,
  "xpEarned": number
}`;

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: `Prompt: ${input.prompt}\nTarget Words: ${input.targetWords}\nStudent Response (${wordCount} words): ${input.userText}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.1,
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

    const normalizedCriteria = parsed.data.criteria.map((c) => {
      let band = Math.min(9, Math.max(0, Math.round(c.band)));
      let label = c.label;
      let mistakes = c.mistakes;
      if (c.criterion === "task_achievement") {
        label = isTask1 ? "Task Achievement" : "Task Response";
        if (isOffTopic) {
          band = Math.min(3, Math.max(1, band));
          mistakes = [
            "Response appears off-topic and does not directly address the prompt.",
            ...mistakes,
          ];
        }
      } else if (c.criterion === "coherence_cohesion") {
        label = "Coherence & Cohesion";
      } else if (c.criterion === "lexical_resource") {
        label = "Lexical Resource";
      } else if (c.criterion === "grammatical_range_accuracy") {
        label = "Grammatical Range & Accuracy";
      }
      return { ...c, label, band, mistakes };
    });
    const avgBand =
      normalizedCriteria.reduce((sum, c) => sum + c.band, 0) /
      normalizedCriteria.length;
    const overallBand = Math.round(avgBand * 2) / 2;

    return {
      ...parsed.data,
      criteria: normalizedCriteria,
      overallBand,
      bandSummary: isOffTopic
        ? `Off-topic alert: This response does not appear to address the prompt, so ${isTask1 ? "Task Achievement" : "Task Response"} is capped at Band 1–3.`
        : parsed.data.bandSummary,
      wordCount,
      repetitionWarning: parsed.data.repetitionWarning || repetitionWarning,
      isOffTopic,
      isFallback: false,
    };
  } catch (err) {
    console.error("[evaluateWriting] AI evaluation failed:", err);
    Sentry.captureException(err);
    return buildFallbackEvaluation(input);
  }
}

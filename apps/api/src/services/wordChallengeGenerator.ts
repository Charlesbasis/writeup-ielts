import { GoogleGenAI } from "@google/genai";
import {
  GeneratedWordChallengeSchema,
  type GenerateWordChallengeRequest,
  type GeneratedWordChallenge,
  type Task1Type,
} from "../schemas/wordChallenge";

const ALL_TASK1_TYPES: Task1Type[] = [
  "bar",
  "line",
  "pie",
  "table",
  "process",
  "map",
];

function buildTask1Instruction(task1Type: Task1Type): string {
  switch (task1Type) {
    case "bar":
      return `Generate 1 fresh IELTS Academic Writing Task 1 BAR CHART prompt with 4 categories in chartData (values between -40 and 80).
Return ONLY valid JSON:
{
  "mode": "task1",
  "task1Type": "bar",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 prompt instruction",
  "chartTitle": "Short chart title with units",
  "chartData": [{ "label": "Category 1", "value": 35 }, { "label": "Category 2", "value": 20 }, { "label": "Category 3", "value": 10 }, { "label": "Category 4", "value": -15 }]
}`;
    case "line":
      return `Generate 1 fresh IELTS Academic Writing Task 1 LINE GRAPH prompt showing a trend over 4–5 time points (years or months) in chartData.
Return ONLY valid JSON:
{
  "mode": "task1",
  "task1Type": "line",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 line graph prompt instruction",
  "chartTitle": "Short graph title with units",
  "chartData": [{ "label": "2010", "value": 25 }, { "label": "2015", "value": 42 }, { "label": "2020", "value": 38 }, { "label": "2025", "value": 64 }]
}`;
    case "pie":
      return `Generate 1 fresh IELTS Academic Writing Task 1 PIE CHART prompt with 4–5 percentage shares in chartData summing to 100.
Return ONLY valid JSON:
{
  "mode": "task1",
  "task1Type": "pie",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 pie chart prompt instruction",
  "chartTitle": "Short pie chart title (%)",
  "chartData": [{ "label": "Category A", "value": 40 }, { "label": "Category B", "value": 30 }, { "label": "Category C", "value": 20 }, { "label": "Category D", "value": 10 }]
}`;
    case "table":
      return `Generate 1 fresh IELTS Academic Writing Task 1 TABLE prompt with tableHeaders (3–4 columns) and tableRows (3–4 rows).
Return ONLY valid JSON:
{
  "mode": "task1",
  "task1Type": "table",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 table prompt instruction",
  "chartTitle": "Short table title",
  "tableHeaders": ["Country", "2015", "2020", "2025"],
  "tableRows": [["Japan", "45%", "52%", "60%"], ["Germany", "38%", "44%", "51%"], ["Brazil", "22%", "30%", "39%"]]
}`;
    case "process":
      return `Generate 1 fresh IELTS Academic Writing Task 1 PROCESS DIAGRAM prompt with 5–6 sequential steps in processSteps.
Return ONLY valid JSON:
{
  "mode": "task1",
  "task1Type": "process",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 process diagram prompt instruction",
  "chartTitle": "Process stages title",
  "processSteps": ["Step 1: ...", "Step 2: ...", "Step 3: ...", "Step 4: ...", "Step 5: ..."]
}`;
    case "map":
      return `Generate 1 fresh IELTS Academic Writing Task 1 MAP comparison prompt showing 3–4 before/after spatial changes in mapChanges.
Return ONLY valid JSON:
{
  "mode": "task1",
  "task1Type": "map",
  "title": "Short 3-6 word topic title",
  "prompt": "Official IELTS Task 1 map comparison prompt instruction",
  "chartTitle": "Map comparison title (e.g. Town Centre: 1995 vs Today)",
  "mapChanges": [{ "before": "Farmland in the north", "after": "New residential housing estate" }, { "before": "Single-lane bridge", "after": "Dual-carriageway bridge" }, { "before": "Open market square", "after": "Indoor shopping mall" }]
}`;
  }
}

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
    const selectedTask1Type: Task1Type =
      input.task1Type ??
      ALL_TASK1_TYPES[Math.floor(Math.random() * ALL_TASK1_TYPES.length)] ??
      "bar";

    const systemInstruction = isTask1
      ? `You are an IELTS Academic Writing Task 1 examiner.\n${buildTask1Instruction(selectedTask1Type)}`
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
      contents: `Generate 1 fresh IELTS Writing ${isTask1 ? `Task 1 (${selectedTask1Type})` : "Task 2"} challenge.`,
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

    return parsed.data;
  } catch {
    return null;
  }
}

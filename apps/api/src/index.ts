import { Hono } from "hono";
import { cors } from "hono/cors";
import { EvaluateRequestSchema } from "./schemas/evaluate";
import { GenerateLessonRequestSchema } from "./schemas/lesson";
import { evaluateWriting } from "./services/coach";
import { generateLessonExercises } from "./services/lessonGenerator";

const app = new Hono();

app.use(
  "/*",
  cors({
    origin: process.env.ALLOWED_ORIGIN || "http://localhost:3000",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  })
);

app.get("/health", (c) => {
  return c.json({
    status: "ok",
    service: "writeup-ielts-api",
    timestamp: new Date().toISOString(),
  });
});

app.post("/api/evaluate", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = EvaluateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const evaluation = await evaluateWriting(parsed.data);
  return c.json(evaluation, 200);
});

app.post("/api/lessons/generate", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = GenerateLessonRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const exercises = await generateLessonExercises(parsed.data);
  return c.json({
    exercises,
    source: exercises ? "ai" : "fallback",
  });
});

const port = Number(process.env.PORT) || 3001;

export default {
  port,
  fetch: app.fetch,
};

import { createAdaptorServer } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import fs from "node:fs";
import { EvaluateRequestSchema } from "./schemas/evaluate";
import { GenerateLessonRequestSchema } from "./schemas/lesson";
import { evaluateWriting } from "./services/coach";
import { generateLessonExercises } from "./services/lessonGenerator";

const app = new Hono();

app.onError((err, c) => {
  console.error("[API Error]:", err);
  return c.json({ error: "Internal server error" }, 500);
});

const allowedOrigin = process.env.ALLOWED_ORIGIN;
if (process.env.NODE_ENV === "production" && !allowedOrigin) {
  throw new Error("ALLOWED_ORIGIN must be set in production");
}

app.use(
  "/*",
  cors({
    origin: allowedOrigin || "http://localhost:3000",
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

const server = createAdaptorServer({ fetch: app.fetch });
const socketPath = process.env.SOCKET_PATH;

if (socketPath) {
  const rawSocketMode = process.env.SOCKET_MODE ?? "660";
  if (!/^[0-7]{3,4}$/.test(rawSocketMode)) {
    throw new Error(`Invalid SOCKET_MODE "${rawSocketMode}". Expected octal string like "660" or "666".`);
  }
  const socketMode = Number.parseInt(rawSocketMode, 8);

  fs.rmSync(socketPath, { force: true });
  server.listen(socketPath, () => {
    fs.chmodSync(socketPath, socketMode);
  });
} else {
  const port = Number(process.env.PORT) || 3001;
  const hostname = process.env.HOST || "127.0.0.1";
  server.listen(port, hostname);
}

export { app };

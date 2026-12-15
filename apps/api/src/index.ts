import * as Sentry from "@sentry/bun";
import { createAdaptorServer, type HttpBindings } from "@hono/node-server";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Context } from "hono";
import fs from "node:fs";
import { z } from "zod";
import { auth } from "./auth";
import { checkDbHealth, db } from "./db";
import { userProgress } from "./db/schema";
import { EvaluateRequestSchema } from "./schemas/evaluate";
import { GenerateLessonRequestSchema } from "./schemas/lesson";
import { GenerateWordChallengeRequestSchema } from "./schemas/wordChallenge";
import {
  createCheckoutSession,
  createPortalSession,
  handlePaddleWebhook,
} from "./services/billing";
import { evaluateWriting } from "./services/coach";
import {
  getOrCreateGuestSubjectKey,
  getUsageSummary,
  refundEvaluationQuota,
  reserveEvaluationQuota,
  resolveUserTier,
  type QuotaTier,
} from "./services/quota";
import { generateLessonExercises } from "./services/lessonGenerator";
import { generateWordChallenge } from "./services/wordChallengeGenerator";

const app = new Hono<{ Bindings: HttpBindings }>();

const ProgressSyncSchema = z.object({
  xp: z.number().int().min(0),
  streak: z.number().int().min(0),
  hearts: z.number().int().min(0).max(5),
  lastActiveDate: z.string().nullable(),
  completedLessonIds: z.array(z.string()),
});

type RateLimitTier = "guest" | "free" | "paid";

const RATE_LIMIT_TIERS: Record<
  RateLimitTier,
  { maxRequests: number; windowMs: number; label: string }
> = {
  guest: {
    maxRequests: 2,
    windowMs: 24 * 60 * 60 * 1000,
    label: "2 evaluations per day for guests",
  },
  free: {
    maxRequests: 2,
    windowMs: 30 * 24 * 60 * 60 * 1000,
    label: "2 evaluations per month for free accounts",
  },
  paid: {
    maxRequests: Infinity,
    windowMs: 0,
    label: "unlimited",
  },
};

function getUserTier(user: unknown): RateLimitTier {
  if (!user || typeof user !== "object") return "guest";
  const record = user as { plan?: unknown; tier?: unknown };
  const raw = record.plan ?? record.tier;
  if (typeof raw === "string" && raw.toLowerCase() !== "free") {
    return "paid";
  }
  return "free";
}
// In-memory and per-process. Use a shared store (e.g. Redis) when the API runs
// on more than one instance.
const RATE_LIMIT_PRUNE_THRESHOLD = 5_000;
// Only trust X-Forwarded-For when a reverse proxy is known to set it;
// otherwise clients can spoof the header and bypass the limit.
const TRUST_PROXY = process.env.TRUST_PROXY === "true";
const evaluateRateLimits = new Map<string, { count: number; resetAt: number }>();

function pruneExpiredRateLimits(now: number): void {
  if (evaluateRateLimits.size < RATE_LIMIT_PRUNE_THRESHOLD) {
    return;
  }
  for (const [key, entry] of evaluateRateLimits) {
    if (entry.resetAt <= now) {
      evaluateRateLimits.delete(key);
    }
  }
}

function getClientKey(c: Context<{ Bindings: HttpBindings }>): string {
  if (TRUST_PROXY) {
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) {
      return forwarded;
    }
    const realIp = c.req.header("x-real-ip")?.trim();
    if (realIp) {
      return realIp;
    }
  }
  return c.env.incoming.socket.remoteAddress ?? "anonymous";
}

function checkEvaluateRateLimit(
  key: string,
  tier: RateLimitTier
): { allowed: boolean; retryAfterSeconds?: number } {
  const config = RATE_LIMIT_TIERS[tier];
  if (config.maxRequests === Infinity) {
    return { allowed: true };
  }

  const now = Date.now();
  pruneExpiredRateLimits(now);
  const entry = evaluateRateLimits.get(key);
  if (!entry || now > entry.resetAt) {
    evaluateRateLimits.set(key, {
      count: 1,
      resetAt: now + config.windowMs,
    });
    return { allowed: true };
  }
  if (entry.count >= config.maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true };
}

if (process.env.SENTRY_DSN?.trim()) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN.trim(),
    environment: process.env.NODE_ENV ?? "development",
  });
}

app.onError((err, c) => {
  if (process.env.SENTRY_DSN?.trim()) {
    Sentry.captureException(err);
  }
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
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.get("/health", async (c) => {
  const dbHealth = await checkDbHealth();
  // A configured but unreachable database is an outage; an unconfigured
  // database is an intentional local/dev setup, not a failure.
  const healthy = !dbHealth.configured || dbHealth.connected;
  return c.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "writeup-ielts-api",
      db: dbHealth,
      timestamp: new Date().toISOString(),
    },
    healthy ? 200 : 503
  );
});

app.get("/api/health", async (c) => {
  const dbHealth = await checkDbHealth();
  const healthy = !dbHealth.configured || dbHealth.connected;
  return c.json(
    {
      ok: healthy,
      service: "writeup-ielts-api",
      db: dbHealth,
      timestamp: new Date().toISOString(),
    },
    healthy ? 200 : 503
  );
});

app.all("/api/auth/*", async (c) => {
  if (!auth) {
    return c.json({ error: "Auth not configured (DATABASE_URL missing)" }, 503);
  }
  return auth.handler(c.req.raw);
});

app.get("/api/progress", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const rows = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.userId, session.user.id))
    .limit(1);

  return c.json({ progress: rows[0] ?? null }, 200);
});

app.post("/api/progress/sync", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = ProgressSyncSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const data = parsed.data;
  const existing = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.userId, session.user.id))
    .limit(1);

  const prev = existing[0];
  if (!prev) {
    await db.insert(userProgress).values({
      userId: session.user.id,
      xp: data.xp,
      streak: data.streak,
      hearts: data.hearts,
      lastActiveDate: data.lastActiveDate,
      completedLessonIds: data.completedLessonIds,
    });
  } else {
    const mergedLessons = Array.from(
      new Set([...prev.completedLessonIds, ...data.completedLessonIds])
    );
    await db
      .update(userProgress)
      .set({
        xp: Math.max(prev.xp, data.xp),
        streak: Math.max(prev.streak, data.streak),
        hearts: data.hearts,
        lastActiveDate: data.lastActiveDate ?? prev.lastActiveDate,
        completedLessonIds: mergedLessons,
        updatedAt: new Date(),
      })
      .where(eq(userProgress.userId, session.user.id));
  }

  const updated = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.userId, session.user.id))
    .limit(1);

  return c.json({ progress: updated[0] }, 200);
});

app.get("/api/usage", async (c) => {
  let subjectKey: string;
  let tier: QuotaTier = "guest";

  if (auth) {
    try {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (session?.user?.id) {
        subjectKey = `user:${session.user.id}`;
        tier = await resolveUserTier(session.user.id);
      } else {
        subjectKey = getOrCreateGuestSubjectKey(c);
      }
    } catch {
      subjectKey = getOrCreateGuestSubjectKey(c);
    }
  } else {
    subjectKey = getOrCreateGuestSubjectKey(c);
  }

  const summary = await getUsageSummary(subjectKey, tier);
  return c.json(summary, 200);
});

app.post("/api/billing/checkout", async (c) => {
  if (!auth) {
    return c.json({ error: "Authentication is not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const result = await createCheckoutSession(
      session.user.id,
      session.user.email,
    );
    return c.json(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    return c.json({ error: message }, 500);
  }
});

app.post("/api/billing/portal", async (c) => {
  if (!auth) {
    return c.json({ error: "Authentication is not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const result = await createPortalSession(session.user.id);
    return c.json(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Portal failed";
    return c.json({ error: message }, 400);
  }
});

app.post("/api/billing/webhook", async (c) => {
  const signature = c.req.header("paddle-signature");
  if (!signature) {
    return c.json({ error: "Missing Paddle-Signature header" }, 400);
  }

  const rawBody = await c.req.text();
  try {
    const result = await handlePaddleWebhook(rawBody, signature);
    return c.json({ received: true, ...result }, 200);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Webhook verification failed";
    return c.json({ error: message }, 400);
  }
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

  let subjectKey: string;
  let tier: QuotaTier = "guest";
  if (auth) {
    try {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (session?.user?.id) {
        subjectKey = `user:${session.user.id}`;
        tier = await resolveUserTier(session.user.id);
      } else {
        subjectKey = getOrCreateGuestSubjectKey(c);
      }
    } catch {
      subjectKey = getOrCreateGuestSubjectKey(c);
    }
  } else {
    subjectKey = getOrCreateGuestSubjectKey(c);
  }

  const reservation = await reserveEvaluationQuota(subjectKey, tier);
  if (!reservation.allowed) {
    return c.json(
      {
        error: "Evaluation quota exceeded, please click Upgrade to Pro.",
        code: "QUOTA_EXCEEDED",
        tier: reservation.tier,
        limit: reservation.limit,
        remaining: 0,
        resetAt: reservation.resetAt,
      },
      429
    );
  }

  try {
    const evaluation = await evaluateWriting(parsed.data);
    const isFallback =
      !process.env.GEMINI_API_KEY ||
      ("source" in evaluation && evaluation.source === "fallback");
    if (isFallback && reservation.periodKey) {
      await refundEvaluationQuota(subjectKey, reservation.periodKey);
    }
    return c.json(evaluation, 200);
  } catch (err) {
    if (reservation.periodKey) {
      await refundEvaluationQuota(subjectKey, reservation.periodKey);
    }
    throw err;
  }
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

app.post("/api/word-challenge/generate", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = GenerateWordChallengeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const challenge = await generateWordChallenge(parsed.data);
  return c.json({
    challenge,
    source: challenge ? "ai" : "fallback",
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

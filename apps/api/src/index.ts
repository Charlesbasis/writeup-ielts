import * as Sentry from "@sentry/bun";
import { createAdaptorServer, type HttpBindings } from "@hono/node-server";
import { and, desc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Context } from "hono";
import fs from "node:fs";
import { z } from "zod";
import { auth } from "./auth";
import { checkDbHealth, db } from "./db";
import {
  bkashRequests,
  lessonExerciseProgress,
  aiGeneratedExercises,
  userFeedback,
  userProgress,
  userStudyPlans,
  writingPrompts,
} from "./db/schema";
import { computeStudyPlan } from "./services/studyPlan";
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
import { LESSON_EXERCISES, LESSON_ORDER } from "./data/exercises";
import { generateLessonExercises } from "./services/lessonGenerator";
import { generateWordChallenge } from "./services/wordChallengeGenerator";
import {
  getOrCreateEmailPreferences,
  runNotificationCycle,
  unsubscribeByToken,
  updateEmailPreferences,
} from "./services/email/notifications";
import {
  cancelBkashAgreement,
  createBkashCheckout,
  handleBkashCallback,
  validateCoupon,
} from "./services/bkash";
import {
  MAX_HEARTS,
  adminAdjustHearts,
  deductHeart,
  getHeartsState,
  isAdminUser,
} from "./services/hearts";

const app = new Hono<{ Bindings: HttpBindings }>();

const ProgressSyncSchema = z.object({
  xp: z.number().int().min(0),
  streak: z.number().int().min(0),
  hearts: z.number().int().min(0).max(5).optional(),
  lastActiveDate: z.string().nullable(),
  completedLessonIds: z.array(z.string()),
});

const AdminHeartsSchema = z.object({
  userId: z.string().min(1),
  delta: z.number().int().min(-5).max(5).refine((n) => n !== 0, {
    message: "delta must be non-zero",
  }),
  reason: z.string().min(1).max(128).default("admin_adjustment"),
});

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
      hearts: MAX_HEARTS,
      lastActiveDate: data.lastActiveDate,
      completedLessonIds: [],
    });
  } else {
    await db
      .update(userProgress)
      .set({
        xp: Math.max(prev.xp, data.xp),
        streak: Math.max(prev.streak, data.streak),
        lastActiveDate: data.lastActiveDate ?? prev.lastActiveDate,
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

app.get("/api/hearts", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const state = await getHeartsState(session.user.id);
  return c.json(state, 200);
});

app.post("/api/hearts/deduct", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const result = await deductHeart(session.user.id, "wrong_answer");
  if (!result.ok) {
    return c.json({ error: "Out of hearts", ...result.state }, 403);
  }
  return c.json(result.state, 200);
});

app.post("/api/admin/hearts", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const admin = await isAdminUser(session.user.id);
  if (!admin) {
    return c.json({ error: "Forbidden" }, 403);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = AdminHeartsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const updated = await adminAdjustHearts(
    parsed.data.userId,
    parsed.data.delta,
    parsed.data.reason,
    session.user.id
  );
  return c.json(updated, 200);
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
    const body = (await c.req.json().catch(() => null)) as {
      priceId?: string;
      plan?: string;
      currency?: string;
    } | null;
    const priceId =
      typeof body?.priceId === "string" && body.priceId.trim()
        ? body.priceId.trim()
        : typeof body?.plan === "string" && body.plan.trim()
          ? body.plan.trim()
          : undefined;
    const result = await createCheckoutSession(
      session.user.id,
      session.user.email,
      priceId,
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

async function resolveQuotaSubject(c: Context<{ Bindings: HttpBindings }>): Promise<{
  subjectKey: string;
  tier: QuotaTier;
}> {
  if (auth) {
    try {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (session?.user?.id) {
        return {
          subjectKey: `user:${session.user.id}`,
          tier: await resolveUserTier(session.user.id),
        };
      }
    } catch {
      // Fall through to guest subject key
    }
  }
  return {
    subjectKey: getOrCreateGuestSubjectKey(c),
    tier: "guest",
  };
}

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

  const { subjectKey, tier } = await resolveQuotaSubject(c);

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

async function checkLessonAccess(
  c: Context<{ Bindings: HttpBindings }>,
  lessonId: string
): Promise<
  | { allowed: true }
  | { allowed: false; status: 401 | 403 | 404 | 503; error: string; code: string }
> {
  const index = LESSON_ORDER.indexOf(lessonId as (typeof LESSON_ORDER)[number]);
  if (index === -1 || !LESSON_EXERCISES[lessonId]) {
    return { allowed: false, status: 404, error: "Lesson not found", code: "NOT_FOUND" };
  }
  if (index === 0) {
    return { allowed: true };
  }
  if (!auth || !db) {
    return { allowed: false, status: 503, error: "Database not configured", code: "DB_UNAVAILABLE" };
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return { allowed: false, status: 401, error: "Sign in required to access this lesson", code: "UNAUTHORIZED" };
  }
  const tier = await resolveUserTier(session.user.id);
  if (tier === "paid") {
    return { allowed: true };
  }
  const rows = await db
    .select({ completedLessonIds: userProgress.completedLessonIds })
    .from(userProgress)
    .where(eq(userProgress.userId, session.user.id))
    .limit(1);
  const completedSet = new Set(rows[0]?.completedLessonIds ?? []);
  const prevLessonId = LESSON_ORDER[index - 1];
  if (completedSet.has(lessonId) || (prevLessonId && completedSet.has(prevLessonId))) {
    return { allowed: true };
  }
  return {
    allowed: false,
    status: 403,
    error: "Lesson locked. Complete the previous lesson or upgrade to Pro.",
    code: "LESSON_LOCKED",
  };
}

app.get("/api/lessons/:id", async (c) => {
  const id = c.req.param("id");
  const access = await checkLessonAccess(c, id);
  if (!access.allowed) {
    return c.json({ error: access.error, code: access.code }, access.status);
  }
  const sanitized = (LESSON_EXERCISES[id] ?? []).map((ex) => {
    if (ex.type === "multiple-choice") {
      const { correctIndex: _omit, ...rest } = ex;
      return rest;
    }
    if (ex.type === "tap-to-build") {
      const { correctSentence: _omit, ...rest } = ex;
      return rest;
    }
    return ex;
  });
  return c.json({ lessonId: id, exercises: sanitized }, 200);
});

const GradeExerciseBodySchema = z.object({
  answer: z.union([z.number().int().nonnegative(), z.string()]),
});

app.post("/api/lessons/:id/exercises/:exerciseId/grade", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const id = c.req.param("id");
  const exerciseId = c.req.param("exerciseId");
  const access = await checkLessonAccess(c, id);
  if (!access.allowed) {
    return c.json({ error: access.error, code: access.code }, access.status);
  }
  const tier = await resolveUserTier(session.user.id);
  const exercises = LESSON_EXERCISES[id] ?? [];
  let exercise: (typeof exercises)[number] | undefined = exercises.find(
    (ex) => ex.id === exerciseId
  );
  if (!exercise) {
    if (tier === "paid") {
      const aiRows = await db
        .select({ payload: aiGeneratedExercises.payload })
        .from(aiGeneratedExercises)
        .where(
          and(
            eq(aiGeneratedExercises.userId, session.user.id),
            eq(aiGeneratedExercises.lessonId, id),
            eq(aiGeneratedExercises.exerciseId, exerciseId),
          ),
        )
        .limit(1);
      if (aiRows[0]?.payload) {
        exercise = aiRows[0].payload as unknown as (typeof exercises)[number];
      }
    }
  }
  if (!exercise) {
    return c.json({ error: "Exercise not found" }, 404);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }
  const parsed = GradeExerciseBodySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid answer payload" }, 400);
  }

  let isCorrect = false;
  let message = "";

  if (exercise.type === "multiple-choice") {
    isCorrect =
      typeof parsed.data.answer === "number" &&
      parsed.data.answer === exercise.correctIndex;
    message = isCorrect
      ? "Great job! That's the clearest IELTS sentence."
      : exercise.explanation;
  } else if (exercise.type === "tap-to-build") {
    const submitted =
      typeof parsed.data.answer === "string" ? parsed.data.answer.trim() : "";
    isCorrect = submitted === exercise.correctSentence;
    message = isCorrect ? "Spot on! Natural word order." : exercise.explanation;
  } else {
    const text =
      typeof parsed.data.answer === "string" ? parsed.data.answer.trim() : "";
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const isLesson3Expand =
      tier === "paid" &&
      (id === "u1-l3" || id === "u2-l3" || id === "u3-l3") &&
      exercise.type === "expand-sentence";

    if (isLesson3Expand && text) {
      try {
        const evaluation = await evaluateWriting({
          prompt: exercise.prompt,
          userText: text,
          targetWords: exercise.minWords,
          mode: "task2",
        });
        if (!evaluation.isFallback) {
          isCorrect = words >= exercise.minWords;
          message = evaluation.bandSummary
            ? `Band ${evaluation.overallBand}: ${evaluation.bandSummary}`
            : `Band ${evaluation.overallBand} (${evaluation.wordCount} words).`;
        } else {
          isCorrect = words >= exercise.minWords;
          message = isCorrect
            ? `Well developed! You wrote ${words} words.`
            : `You wrote ${words} words. Try aiming for ${exercise.minWords}+ words to develop the idea fully.`;
        }
      } catch {
        isCorrect = words >= exercise.minWords;
        message = isCorrect
          ? `Well developed! You wrote ${words} words.`
          : `You wrote ${words} words. Try aiming for ${exercise.minWords}+ words to develop the idea fully.`;
      }
    } else {
      isCorrect = words >= exercise.minWords;
      message = isCorrect
        ? `Well developed! You wrote ${words} words.`
        : `You wrote ${words} words. Try aiming for ${exercise.minWords}+ words to develop the idea fully.`;
    }
  }

  if (isCorrect) {
    const recordId = crypto
      .createHash("sha256")
      .update(`${session.user.id}:${id}:${exerciseId}`)
      .digest("hex")
      .slice(0, 64);
    await db
      .insert(lessonExerciseProgress)
      .values({
        id: recordId,
        userId: session.user.id,
        lessonId: id,
        exerciseId,
        passed: true,
        updatedAt: new Date(),
      })
      .onDuplicateKeyUpdate({
        set: {
          passed: true,
          updatedAt: new Date(),
        },
      });
  }

  return c.json(
    {
      isCorrect,
      message,
      naturalExample: exercise.naturalExample,
    },
    200,
  );
});

app.post("/api/lessons/:id/complete", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const id = c.req.param("id");
  const access = await checkLessonAccess(c, id);
  if (!access.allowed) {
    return c.json({ error: access.error, code: access.code }, access.status);
  }

  const lessonExercises = LESSON_EXERCISES[id] ?? [];
  let expectedExerciseIds = lessonExercises.map((ex) => ex.id);
  const tier = await resolveUserTier(session.user.id);
  if (tier === "paid") {
    const aiRows = await db
      .select({ exerciseId: aiGeneratedExercises.exerciseId })
      .from(aiGeneratedExercises)
      .where(
        and(
          eq(aiGeneratedExercises.userId, session.user.id),
          eq(aiGeneratedExercises.lessonId, id),
        ),
      );
    if (aiRows.length > 0) {
      expectedExerciseIds = aiRows.map((r) => r.exerciseId);
    }
  }
  const passedRows = await db
    .select({ exerciseId: lessonExerciseProgress.exerciseId })
    .from(lessonExerciseProgress)
    .where(
      and(
        eq(lessonExerciseProgress.userId, session.user.id),
        eq(lessonExerciseProgress.lessonId, id),
        eq(lessonExerciseProgress.passed, true),
      ),
    );
  const passedSet = new Set(passedRows.map((r) => r.exerciseId));
  const remainingExerciseIds = expectedExerciseIds.filter(
    (exId) => !passedSet.has(exId),
  );

  if (remainingExerciseIds.length > 0) {
    return c.json(
      {
        error: "Complete all exercises before finishing this lesson.",
        code: "LESSON_INCOMPLETE",
        remainingExerciseIds,
      },
      400,
    );
  }

  const existing = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.userId, session.user.id))
    .limit(1);

  const prev = existing[0];
  if (!prev) {
    await db.insert(userProgress).values({
      userId: session.user.id,
      xp: 0,
      streak: 0,
      hearts: MAX_HEARTS,
      lastActiveDate: null,
      completedLessonIds: [id],
    });
  } else if (!prev.completedLessonIds.includes(id)) {
    await db
      .update(userProgress)
      .set({
        completedLessonIds: [...prev.completedLessonIds, id],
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

  const access = await checkLessonAccess(c, parsed.data.lessonId);
  if (!access.allowed) {
    return c.json({ error: access.error, code: access.code }, access.status);
  }

  const { subjectKey, tier } = await resolveQuotaSubject(c);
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
    const exercises = await generateLessonExercises(parsed.data);
    if (!exercises && reservation.periodKey) {
      await refundEvaluationQuota(subjectKey, reservation.periodKey);
    }
    let persisted = false;
    let responseExercises = exercises;
    if (exercises && tier === "paid" && auth && db) {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (session?.user?.id) {
        await db
          .delete(aiGeneratedExercises)
          .where(
            and(
              eq(aiGeneratedExercises.userId, session.user.id),
              eq(aiGeneratedExercises.lessonId, parsed.data.lessonId),
            ),
          );
        await db.insert(aiGeneratedExercises).values(
          exercises.map((ex) => ({
            id: crypto
              .createHash("sha256")
              .update(`${session.user.id}:${parsed.data.lessonId}:${ex.id}`)
              .digest("hex")
              .slice(0, 64),
            userId: session.user.id,
            lessonId: parsed.data.lessonId,
            exerciseId: ex.id,
            exerciseType: ex.type,
            payload: ex as unknown as Record<string, unknown>,
            createdAt: new Date(),
          })),
        );
        persisted = true;
        responseExercises = exercises.map((ex) => {
          if (ex.type === "multiple-choice") {
            const { correctIndex: _omit, ...rest } = ex;
            return rest as typeof ex;
          }
          if (ex.type === "tap-to-build") {
            const { correctSentence: _omit, ...rest } = ex;
            return rest as typeof ex;
          }
          return ex;
        });
      }
    }
    return c.json({
      exercises: responseExercises,
      source: exercises ? "ai" : "fallback",
      persisted,
    });
  } catch (err) {
    if (reservation.periodKey) {
      await refundEvaluationQuota(subjectKey, reservation.periodKey);
    }
    throw err;
  }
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

  const { subjectKey, tier } = await resolveQuotaSubject(c);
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
    const challenge = await generateWordChallenge(parsed.data);
    if (!challenge && reservation.periodKey) {
      await refundEvaluationQuota(subjectKey, reservation.periodKey);
    }
    return c.json({
      challenge,
      source: challenge ? "ai" : "fallback",
    });
  } catch (err) {
    if (reservation.periodKey) {
      await refundEvaluationQuota(subjectKey, reservation.periodKey);
    }
    throw err;
  }
});

app.get("/api/prompts", async (c) => {
  if (!db) {
    return c.json({ prompts: [] });
  }
  const taskType = c.req.query("taskType");
  const category = c.req.query("category");

  const conditions = [eq(writingPrompts.isActive, true)];
  if (taskType === "task1" || taskType === "task2") {
    conditions.push(eq(writingPrompts.taskType, taskType));
  }
  if (category && category.trim().length > 0) {
    conditions.push(eq(writingPrompts.category, category.trim()));
  }

  const rows = await db
    .select()
    .from(writingPrompts)
    .where(and(...conditions))
    .orderBy(desc(writingPrompts.createdAt));

  return c.json({ prompts: rows });
});

const FeedbackSchema = z.object({
  context: z.enum(["post_practice", "dashboard_banner", "general"]),
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().trim().max(2000).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

app.post("/api/feedback", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = FeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const session = auth
    ? await auth.api.getSession({ headers: c.req.raw.headers })
    : null;
  const id = crypto.randomUUID();

  if (!db) {
    return c.json({ ok: true, id, persisted: false }, 201);
  }

  await db.insert(userFeedback).values({
    id,
    userId: session?.user?.id ?? null,
    context: parsed.data.context,
    rating: parsed.data.rating ?? null,
    comment: parsed.data.comment ?? null,
    metadata: parsed.data.metadata ?? null,
  });

  return c.json({ ok: true, id }, 201);
});

const StudyPlanSchema = z.object({
  testDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: "Invalid testDate",
  }),
  targetBand: z.number().int().min(50).max(90).default(75),
  weeklyHours: z.number().int().min(1).max(40).default(6),
});

app.get("/api/study-plan", async (c) => {
  if (!auth || !db) {
    return c.json({ plan: null });
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const [plan] = await db
    .select()
    .from(userStudyPlans)
    .where(eq(userStudyPlans.userId, session.user.id))
    .limit(1);

  if (!plan) {
    return c.json({ plan: null });
  }

  const computed = computeStudyPlan({
    testDate: plan.testDate,
    targetBand: plan.targetBand,
    weeklyHours: plan.weeklyHours,
  });

  return c.json({
    plan: {
      testDate: plan.testDate.toISOString(),
      targetBand: plan.targetBand,
      weeklyHours: plan.weeklyHours,
      recommendedTier: computed.recommendedTier,
      tierReason: computed.tierReason,
      daysRemaining: computed.daysRemaining,
      weeksRemaining: computed.weeksRemaining,
      schedule: computed.schedule,
      updatedAt: plan.updatedAt.toISOString(),
    },
  });
});

app.post("/api/study-plan", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user?.id) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = StudyPlanSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const testDate = new Date(parsed.data.testDate);
  const computed = computeStudyPlan({
    testDate,
    targetBand: parsed.data.targetBand,
    weeklyHours: parsed.data.weeklyHours,
  });

  await db
    .insert(userStudyPlans)
    .values({
      userId: session.user.id,
      testDate,
      targetBand: parsed.data.targetBand,
      weeklyHours: parsed.data.weeklyHours,
      recommendedTier: computed.recommendedTier,
      scheduleJson: {
        daysRemaining: computed.daysRemaining,
        weeksRemaining: computed.weeksRemaining,
        tierReason: computed.tierReason,
        schedule: computed.schedule,
      },
      updatedAt: new Date(),
    })
    .onDuplicateKeyUpdate({
      set: {
        testDate,
        targetBand: parsed.data.targetBand,
        weeklyHours: parsed.data.weeklyHours,
        recommendedTier: computed.recommendedTier,
        scheduleJson: {
          daysRemaining: computed.daysRemaining,
          weeksRemaining: computed.weeksRemaining,
          tierReason: computed.tierReason,
          schedule: computed.schedule,
        },
        updatedAt: new Date(),
      },
    });

  return c.json({
    plan: {
      testDate: testDate.toISOString(),
      targetBand: parsed.data.targetBand,
      weeklyHours: parsed.data.weeklyHours,
      recommendedTier: computed.recommendedTier,
      tierReason: computed.tierReason,
      daysRemaining: computed.daysRemaining,
      weeksRemaining: computed.weeksRemaining,
      schedule: computed.schedule,
    },
  });
});

app.get("/api/email/preferences", async (c) => {
  if (!auth) return c.json({ error: "Auth unavailable" }, 503);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const prefs = await getOrCreateEmailPreferences(session.user.id);
  return c.json({ preferences: prefs });
});

app.post("/api/email/preferences", async (c) => {
  if (!auth) return c.json({ error: "Auth unavailable" }, 503);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const body = await c.req.json();
  const parsed = z
    .object({
      progressUpdates: z.boolean().optional(),
      personalizedPlans: z.boolean().optional(),
      productUpdates: z.boolean().optional(),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid preferences payload" }, 400);
  }
  const prefs = await updateEmailPreferences(session.user.id, parsed.data);
  return c.json({ preferences: prefs });
});

app.post("/api/email/unsubscribe", async (c) => {
  const body = await c.req.json();
  const parsed = z
    .object({
      token: z.string().min(10),
      category: z
        .enum(["progress", "personalized_plan", "product_update"])
        .optional(),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid unsubscribe request" }, 400);
  }
  const ok = await unsubscribeByToken(parsed.data.token, parsed.data.category);
  if (!ok) {
    return c.json({ error: "Invalid or expired unsubscribe token" }, 404);
  }
  return c.json({ ok: true });
});

app.post("/api/cron/notifications", async (c) => {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret && c.req.header("x-cron-secret") !== cronSecret) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({
      productAnnouncement: z
        .object({
          templateKey: z.string().min(1),
          subject: z.string().min(1),
          headline: z.string().min(1),
          messageHtml: z.string().min(1),
        })
        .optional(),
    })
    .safeParse(body);
  const summary = await runNotificationCycle(
    parsed.success ? parsed.data : undefined,
  );
  return c.json({ summary });
});

app.post("/api/billing/coupon/validate", async (c) => {
  const body = await c.req.json();
  const parsed = z
    .object({
      code: z.string().min(1),
      tier: z.enum(["sprint", "pro"]),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid coupon request" }, 400);
  }
  const result = await validateCoupon(parsed.data.code, parsed.data.tier);
  return c.json(result);
});

app.post("/api/billing/bkash/request", async (c) => {
  if (!db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = auth
    ? await auth.api.getSession({ headers: c.req.raw.headers })
    : null;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }
  const parsed = z
    .object({
      email: z.string().email().optional(),
      tier: z.enum(["sprint", "pro", "pass_30d"]),
      mode: z.enum(["0011", "0000"]).default("0011"),
      amountBdt: z.number().int().positive(),
      couponCode: z.string().max(32).optional(),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid bKash request" }, 400);
  }
  const resolvedEmail = parsed.data.email?.trim() || session?.user?.email;
  if (!resolvedEmail) {
    return c.json({ error: "Email is required" }, 400);
  }
  const id = crypto.randomUUID();
  await db.insert(bkashRequests).values({
    id,
    userId: session?.user?.id ?? null,
    email: resolvedEmail,
    tier: parsed.data.tier,
    mode: parsed.data.mode,
    amountBdt: parsed.data.amountBdt,
    couponCode: parsed.data.couponCode?.trim() || null,
    status: "pending",
  });
  return c.json({
    ok: true,
    requestId: id,
    message: "We will contact you shortly through your email.",
  });
});

app.get("/api/admin/bkash-requests", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const admin = await isAdminUser(session.user.id);
  if (!admin) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const rows = await db
    .select()
    .from(bkashRequests)
    .orderBy(desc(bkashRequests.createdAt));
  return c.json({ requests: rows }, 200);
});

app.patch("/api/admin/bkash-requests/:id", async (c) => {
  if (!auth || !db) {
    return c.json({ error: "Database not configured" }, 503);
  }
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const admin = await isAdminUser(session.user.id);
  if (!admin) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const id = c.req.param("id");
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }
  const parsed = z
    .object({
      status: z.enum(["pending", "contacted", "paid", "cancelled"]),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid status" }, 400);
  }
  await db
    .update(bkashRequests)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(bkashRequests.id, id));
  return c.json({ ok: true, id, status: parsed.data.status }, 200);
});

app.post("/api/billing/bkash/create", async (c) => {
  if (!auth) return c.json({ error: "Auth unavailable" }, 503);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const body = await c.req.json();
  const parsed = z
    .object({
      tier: z.enum(["sprint", "pro"]),
      mode: z.enum(["0011", "0000"]).default("0011"),
      couponCode: z.string().optional(),
    })
    .safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid bKash checkout request" }, 400);
  }
  const checkout = await createBkashCheckout({
    userId: session.user.id,
    tier: parsed.data.tier,
    mode: parsed.data.mode,
    couponCode: parsed.data.couponCode,
  });
  return c.json(checkout);
});

app.get("/api/billing/bkash/callback", async (c) => {
  const paymentID = c.req.query("paymentID") || "";
  const status = c.req.query("status") || "failure";
  const result = await handleBkashCallback({ paymentID, status });
  const appOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const isSuccess = result.status === "completed" || result.status === "success";
  const redirectUrl = isSuccess
    ? `${appOrigin}/account?checkout=success&provider=bkash${result.tier ? `&tier=${encodeURIComponent(result.tier)}` : ""}`
    : `${appOrigin}/checkout?bkashStatus=${encodeURIComponent(result.status)}&tier=${encodeURIComponent(result.tier || "")}`;
  return c.redirect(redirectUrl);
});

app.post("/api/billing/bkash/agreement/cancel", async (c) => {
  if (!auth) return c.json({ error: "Auth unavailable" }, 503);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const body = await c.req.json();
  const parsed = z.object({ agreementId: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid agreementId" }, 400);
  }
  const result = await cancelBkashAgreement(
    session.user.id,
    parsed.data.agreementId,
  );
  return c.json(result);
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

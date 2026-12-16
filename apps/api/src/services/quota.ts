import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { db } from "../db/index.js";
import { evaluationUsage, userSubscriptions } from "../db/schema.js";

function requireDb() {
  if (!db) {
    throw new Error("Database is not configured");
  }
  return db;
}

export type QuotaTier = "guest" | "free" | "paid";

export const TIER_LIMITS: Record<Exclude<QuotaTier, "paid">, number> = {
  guest: 2,
  free: 2,
};

const GUEST_COOKIE_NAME = "writeup_guest_id";
const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

function getGuestSecret(): string {
  return (
    process.env.GUEST_COOKIE_SECRET ??
    process.env.BETTER_AUTH_SECRET ??
    "dev-guest-cookie-secret"
  );
}

function signGuestId(guestId: string): string {
  const sig = createHmac("sha256", getGuestSecret())
    .update(guestId)
    .digest("hex");
  return `${guestId}.${sig}`;
}

function verifySignedGuestId(cookieValue: string): string | null {
  const dotIndex = cookieValue.indexOf(".");
  if (dotIndex <= 0) return null;
  const guestId = cookieValue.slice(0, dotIndex);
  const sig = cookieValue.slice(dotIndex + 1);
  if (!guestId || !sig) return null;

  const expectedSig = createHmac("sha256", getGuestSecret())
    .update(guestId)
    .digest("hex");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  return guestId;
}

export function getClientIp(c: Context): string {
  if (process.env.TRUST_PROXY === "true") {
    const forwarded = c.req.header("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first;
    }
    const realIp = c.req.header("x-real-ip")?.trim();
    if (realIp) return realIp;
  }
  const remoteAddress = (
    c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined
  )?.incoming?.socket?.remoteAddress;
  return remoteAddress ?? "unknown";
}

export function getOrCreateGuestSubjectKey(c: Context): string {
  const rawCookie = getCookie(c, GUEST_COOKIE_NAME);
  let guestId = rawCookie ? verifySignedGuestId(rawCookie) : null;

  if (!guestId) {
    guestId = randomUUID();
    setCookie(c, GUEST_COOKIE_NAME, signGuestId(guestId), {
      httpOnly: true,
      sameSite: "Lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: GUEST_COOKIE_MAX_AGE,
    });
  }

  const ip = getClientIp(c);
  const hash = createHmac("sha256", getGuestSecret())
    .update(`${ip}:${guestId}`)
    .digest("hex")
    .slice(0, 32);

  return `guest:${hash}`;
}

export function getUtcDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcMonthKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export function getNextUtcDayReset(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  return next.toISOString();
}

export function getNextUtcMonthReset(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );
  return next.toISOString();
}

export function getPeriodInfo(
  tier: Exclude<QuotaTier, "paid">,
  now: Date = new Date(),
): { periodKey: string; resetAt: string; limit: number } {
  if (tier === "guest") {
    return {
      periodKey: getUtcDayKey(now),
      resetAt: getNextUtcDayReset(now),
      limit: TIER_LIMITS.guest,
    };
  }
  return {
    periodKey: getUtcMonthKey(now),
    resetAt: getNextUtcMonthReset(now),
    limit: TIER_LIMITS.free,
  };
}

export async function resolveUserTier(
  userId: string,
  now: Date = new Date(),
): Promise<"free" | "paid"> {
  const database = requireDb();
  const rows = await database
    .select({
      tier: userSubscriptions.tier,
      status: userSubscriptions.status,
      currentPeriodEnd: userSubscriptions.currentPeriodEnd,
    })
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, userId))
    .limit(1);

  const sub = rows[0];
  if (!sub || sub.tier !== "paid") {
    return "free";
  }

  if (sub.status === "active" || sub.status === "trialing") {
    return "paid";
  }

  if (
    sub.status === "canceled" &&
    sub.currentPeriodEnd !== null &&
    sub.currentPeriodEnd.getTime() > now.getTime()
  ) {
    return "paid";
  }

  return "free";
}

export interface QuotaReservationResult {
  allowed: boolean;
  tier: QuotaTier;
  limit: number | null;
  remaining: number | null;
  resetAt: string | null;
  periodKey: string | null;
}

export async function reserveEvaluationQuota(
  subjectKey: string,
  tier: QuotaTier,
  now: Date = new Date(),
): Promise<QuotaReservationResult> {
  if (tier === "paid") {
    return {
      allowed: true,
      tier: "paid",
      limit: null,
      remaining: null,
      resetAt: null,
      periodKey: null,
    };
  }

  const { periodKey, resetAt, limit } = getPeriodInfo(tier, now);
  const database = requireDb();

  await database
    .insert(evaluationUsage)
    .values({
      id: randomUUID(),
      subjectKey,
      periodKey,
      count: 0,
      updatedAt: now,
    })
    .onDuplicateKeyUpdate({
      set: {
        subjectKey: sql`${evaluationUsage.subjectKey}`,
      },
    });

  const [updateResult] = await database
    .update(evaluationUsage)
    .set({
      count: sql`${evaluationUsage.count} + 1`,
      updatedAt: now,
    })
    .where(
      and(
        eq(evaluationUsage.subjectKey, subjectKey),
        eq(evaluationUsage.periodKey, periodKey),
        lt(evaluationUsage.count, limit),
      ),
    );

  if (updateResult.affectedRows === 0) {
    return {
      allowed: false,
      tier,
      limit,
      remaining: 0,
      resetAt,
      periodKey,
    };
  }

  const rows = await database
    .select({ count: evaluationUsage.count })
    .from(evaluationUsage)
    .where(
      and(
        eq(evaluationUsage.subjectKey, subjectKey),
        eq(evaluationUsage.periodKey, periodKey),
      ),
    )
    .limit(1);

  const used = rows[0]?.count ?? limit;
  return {
    allowed: true,
    tier,
    limit,
    remaining: Math.max(limit - used, 0),
    resetAt,
    periodKey,
  };
}

export async function refundEvaluationQuota(
  subjectKey: string,
  periodKey: string,
): Promise<void> {
  const database = requireDb();
  await database
    .update(evaluationUsage)
    .set({
      count: sql`GREATEST(${evaluationUsage.count} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(evaluationUsage.subjectKey, subjectKey),
        eq(evaluationUsage.periodKey, periodKey),
      ),
    );
}

export interface UsageSummary {
  tier: QuotaTier;
  used: number;
  limit: number | null;
  remaining: number | null;
  resetAt: string | null;
}

export async function getUsageSummary(
  subjectKey: string,
  tier: QuotaTier,
  now: Date = new Date(),
): Promise<UsageSummary> {
  if (tier === "paid") {
    return {
      tier: "paid",
      used: 0,
      limit: null,
      remaining: null,
      resetAt: null,
    };
  }

  const { periodKey, resetAt, limit } = getPeriodInfo(tier, now);
  const database = requireDb();
  const rows = await database
    .select({ count: evaluationUsage.count })
    .from(evaluationUsage)
    .where(
      and(
        eq(evaluationUsage.subjectKey, subjectKey),
        eq(evaluationUsage.periodKey, periodKey),
      ),
    )
    .limit(1);

  const used = rows[0]?.count ?? 0;
  return {
    tier,
    used,
    limit,
    remaining: Math.max(limit - used, 0),
    resetAt,
  };
}

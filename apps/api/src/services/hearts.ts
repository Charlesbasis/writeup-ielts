import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { heartTransactions, userProgress, users } from "../db/schema";
import { resolveUserTier } from "./quota";

export const MAX_HEARTS = 5;
export const REGEN_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes per heart

export interface HeartsState {
  hearts: number;
  maxHearts: number;
  nextHeartAt: string | null;
  isPro: boolean;
}

function computeLazyRegen(
  hearts: number,
  heartsUpdatedAt: Date,
  now: Date
): { hearts: number; heartsUpdatedAt: Date; changed: boolean } {
  if (hearts >= MAX_HEARTS) {
    return { hearts: MAX_HEARTS, heartsUpdatedAt, changed: false };
  }
  const elapsedMs = Math.max(0, now.getTime() - heartsUpdatedAt.getTime());
  const gained = Math.floor(elapsedMs / REGEN_INTERVAL_MS);
  if (gained <= 0) {
    return { hearts, heartsUpdatedAt, changed: false };
  }
  const nextHearts = Math.min(MAX_HEARTS, hearts + gained);
  const nextUpdatedAt =
    nextHearts >= MAX_HEARTS
      ? now
      : new Date(heartsUpdatedAt.getTime() + gained * REGEN_INTERVAL_MS);
  return { hearts: nextHearts, heartsUpdatedAt: nextUpdatedAt, changed: true };
}

function computeNextHeartAt(hearts: number, heartsUpdatedAt: Date): string | null {
  if (hearts >= MAX_HEARTS) return null;
  return new Date(heartsUpdatedAt.getTime() + REGEN_INTERVAL_MS).toISOString();
}

export async function getHeartsState(userId: string): Promise<HeartsState> {
  if (!db) {
    throw new Error("Database not configured");
  }
  const tier = await resolveUserTier(userId);
  const isPro = tier === "paid";
  const now = new Date();

  const rows = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.userId, userId))
    .limit(1);

  if (!rows[0]) {
    await db.insert(userProgress).values({
      userId,
      xp: 0,
      streak: 0,
      hearts: MAX_HEARTS,
      heartsUpdatedAt: now,
      lastActiveDate: null,
      completedLessonIds: [],
    });
    return {
      hearts: MAX_HEARTS,
      maxHearts: MAX_HEARTS,
      nextHeartAt: null,
      isPro,
    };
  }

  const row = rows[0];
  const regen = computeLazyRegen(row.hearts, row.heartsUpdatedAt, now);
  if (regen.changed) {
    await db
      .update(userProgress)
      .set({
        hearts: regen.hearts,
        heartsUpdatedAt: regen.heartsUpdatedAt,
        updatedAt: now,
      })
      .where(eq(userProgress.userId, userId));
  }

  return {
    hearts: isPro ? MAX_HEARTS : regen.hearts,
    maxHearts: MAX_HEARTS,
    nextHeartAt: isPro ? null : computeNextHeartAt(regen.hearts, regen.heartsUpdatedAt),
    isPro,
  };
}

export async function deductHeart(
  userId: string,
  reason = "wrong_answer"
): Promise<{ ok: boolean; state: HeartsState }> {
  if (!db) {
    throw new Error("Database not configured");
  }
  const tier = await resolveUserTier(userId);
  const isPro = tier === "paid";
  if (isPro) {
    return {
      ok: true,
      state: {
        hearts: MAX_HEARTS,
        maxHearts: MAX_HEARTS,
        nextHeartAt: null,
        isPro: true,
      },
    };
  }

  const now = new Date();
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, userId))
      .limit(1);

    let currentHearts = MAX_HEARTS;
    let currentUpdatedAt = now;

    if (!rows[0]) {
      await tx.insert(userProgress).values({
        userId,
        xp: 0,
        streak: 0,
        hearts: MAX_HEARTS,
        heartsUpdatedAt: now,
        lastActiveDate: null,
        completedLessonIds: [],
      });
    } else {
      const regen = computeLazyRegen(rows[0].hearts, rows[0].heartsUpdatedAt, now);
      currentHearts = regen.hearts;
      currentUpdatedAt = regen.heartsUpdatedAt;
    }

    if (currentHearts <= 0) {
      return {
        ok: false,
        state: {
          hearts: 0,
          maxHearts: MAX_HEARTS,
          nextHeartAt: computeNextHeartAt(0, currentUpdatedAt),
          isPro: false,
        },
      };
    }

    const nextHearts = currentHearts - 1;
    // Start regen timer from `now` if we just dropped from MAX_HEARTS
    const nextUpdatedAt = currentHearts >= MAX_HEARTS ? now : currentUpdatedAt;

    await tx
      .update(userProgress)
      .set({
        hearts: nextHearts,
        heartsUpdatedAt: nextUpdatedAt,
        updatedAt: now,
      })
      .where(eq(userProgress.userId, userId));

    await tx.insert(heartTransactions).values({
      id: crypto.randomUUID(),
      userId,
      delta: -1,
      reason,
      actorId: userId,
    });

    return {
      ok: true,
      state: {
        hearts: nextHearts,
        maxHearts: MAX_HEARTS,
        nextHeartAt: computeNextHeartAt(nextHearts, nextUpdatedAt),
        isPro: false,
      },
    };
  });
}

export async function isAdminUser(userId: string): Promise<boolean> {
  if (!db) return false;
  const rows = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return rows[0]?.role === "admin";
}

export async function adminAdjustHearts(
  targetUserId: string,
  delta: number,
  reason: string,
  actorId: string
): Promise<{ hearts: number; maxHearts: number }> {
  if (!db) {
    throw new Error("Database not configured");
  }
  const now = new Date();
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, targetUserId))
      .limit(1);

    const prevHearts = rows[0]?.hearts ?? MAX_HEARTS;
    const nextHearts = Math.max(0, Math.min(MAX_HEARTS, prevHearts + delta));

    if (!rows[0]) {
      await tx.insert(userProgress).values({
        userId: targetUserId,
        xp: 0,
        streak: 0,
        hearts: nextHearts,
        heartsUpdatedAt: now,
        lastActiveDate: null,
        completedLessonIds: [],
      });
    } else {
      await tx
        .update(userProgress)
        .set({
          hearts: nextHearts,
          heartsUpdatedAt: now,
          updatedAt: now,
        })
        .where(eq(userProgress.userId, targetUserId));
    }

    await tx.insert(heartTransactions).values({
      id: crypto.randomUUID(),
      userId: targetUserId,
      delta,
      reason,
      actorId,
    });

    return { hearts: nextHearts, maxHearts: MAX_HEARTS };
  });
}

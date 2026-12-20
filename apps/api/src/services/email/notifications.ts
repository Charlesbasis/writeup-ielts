import crypto from "node:crypto";
import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "../../db";
import {
  emailLogs,
  emailPreferences,
  evaluationUsage,
  userProgress,
  users,
  userStudyPlans,
} from "../../db/schema";
import { sendBrevoEmail } from "./brevo";

export type NotificationCategory =
  | "progress"
  | "personalized_plan"
  | "product_update";

export interface EmailPreferencesDto {
  userId: string;
  progressUpdates: boolean;
  personalizedPlans: boolean;
  productUpdates: boolean;
  unsubscribeToken: string;
}

export async function getOrCreateEmailPreferences(
  userId: string,
): Promise<EmailPreferencesDto> {
  if (!db) {
    return {
      userId,
      progressUpdates: true,
      personalizedPlans: true,
      productUpdates: true,
      unsubscribeToken: "demo-token",
    };
  }
  const existing = await db.query.emailPreferences.findFirst({
    where: eq(emailPreferences.userId, userId),
  });
  if (existing) {
    return existing;
  }

  const token = crypto.randomBytes(24).toString("hex");
  await db.insert(emailPreferences).values({
    userId,
    progressUpdates: true,
    personalizedPlans: true,
    productUpdates: true,
    unsubscribeToken: token,
  });

  return {
    userId,
    progressUpdates: true,
    personalizedPlans: true,
    productUpdates: true,
    unsubscribeToken: token,
  };
}

export async function updateEmailPreferences(
  userId: string,
  updates: Partial<
    Pick<
      EmailPreferencesDto,
      "progressUpdates" | "personalizedPlans" | "productUpdates"
    >
  >,
): Promise<EmailPreferencesDto> {
  const current = await getOrCreateEmailPreferences(userId);
  const next = {
    progressUpdates: updates.progressUpdates ?? current.progressUpdates,
    personalizedPlans: updates.personalizedPlans ?? current.personalizedPlans,
    productUpdates: updates.productUpdates ?? current.productUpdates,
  };

  if (db) {
    await db
      .update(emailPreferences)
      .set({ ...next, updatedAt: new Date() })
      .where(eq(emailPreferences.userId, userId));
  }

  return { ...current, ...next };
}

export async function unsubscribeByToken(
  token: string,
  category?: NotificationCategory,
): Promise<boolean> {
  if (!db) return false;
  const pref = await db.query.emailPreferences.findFirst({
    where: eq(emailPreferences.unsubscribeToken, token),
  });
  if (!pref) {
    return false;
  }

  const updates =
    category === "progress"
      ? { progressUpdates: false }
      : category === "personalized_plan"
        ? { personalizedPlans: false }
        : category === "product_update"
          ? { productUpdates: false }
          : {
              progressUpdates: false,
              personalizedPlans: false,
              productUpdates: false,
            };

  await db
    .update(emailPreferences)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(emailPreferences.userId, pref.userId));

  return true;
}

function buildUnsubscribeUrl(token: string, category: NotificationCategory) {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  return `${baseUrl}/unsubscribe?token=${encodeURIComponent(token)}&category=${category}`;
}

function renderEmailShell(
  title: string,
  bodyHtml: string,
  unsubscribeUrl: string,
): string {
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937; background: #ffffff;">
    <div style="border-bottom: 2px solid #58cc02; padding-bottom: 12px; margin-bottom: 20px;">
      <strong style="font-size: 18px; color: #58cc02;">WriteUp IELTS</strong>
    </div>
    <h2 style="margin: 0 0 12px; font-size: 20px; color: #111827;">${title}</h2>
    ${bodyHtml}
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 28px 0 16px;" />
    <p style="font-size: 12px; color: #6b7280; margin: 0;">
      You received this email because you have an account on WriteUp IELTS.
      <a href="${unsubscribeUrl}" style="color: #4b5563;">Unsubscribe from these emails</a>.
    </p>
  </div>`;
}

async function wasRecentlySent(
  userId: string,
  templateKey: string,
  hours = 24,
): Promise<boolean> {
  if (!db) return false;
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  const recent = await db.query.emailLogs.findFirst({
    where: and(
      eq(emailLogs.userId, userId),
      eq(emailLogs.templateKey, templateKey),
      eq(emailLogs.status, "sent"),
      gte(emailLogs.sentAt, cutoff),
    ),
    orderBy: [desc(emailLogs.sentAt)],
  });
  return Boolean(recent);
}

export interface NotificationRunSummary {
  processed: number;
  sent: number;
  skipped: number;
  failed: number;
}

export async function runNotificationCycle(options?: {
  productAnnouncement?: {
    templateKey: string;
    subject: string;
    headline: string;
    messageHtml: string;
  };
}): Promise<NotificationRunSummary> {
  const summary: NotificationRunSummary = {
    processed: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
  };

  if (!db) return summary;

  const allUsers = await db.select().from(users);

  for (const user of allUsers) {
    if (!user.email) continue;
    summary.processed += 1;

    const prefs = await getOrCreateEmailPreferences(user.id);
    const progress = await db.query.userProgress.findFirst({
      where: eq(userProgress.userId, user.id),
    });

    // 1. Progress & streak notifications
    if (prefs.progressUpdates && progress && progress.streak >= 3) {
      const templateKey = `streak_milestone_${progress.streak >= 7 ? "7plus" : "3plus"}`;
      if (!(await wasRecentlySent(user.id, templateKey, 72))) {
        const unsub = buildUnsubscribeUrl(prefs.unsubscribeToken, "progress");
        const html = renderEmailShell(
          `🔥 ${progress.streak}-Day IELTS Streak!`,
          `<p>Great consistency, ${user.name || "Learner"}! You have <strong>${progress.xp} XP</strong> and a <strong>${progress.streak}-day streak</strong>.</p>
           <p>Keep your momentum going with a quick 10-minute Task 1 or Task 2 practice today.</p>`,
          unsub,
        );
        try {
          const res = await sendBrevoEmail({
            toEmail: user.email,
            toName: user.name || undefined,
            subject: `🔥 You're on a ${progress.streak}-day IELTS writing streak!`,
            htmlContent: html,
            tags: ["progress", templateKey],
          });
          await db.insert(emailLogs).values({
            id: crypto.randomUUID(),
            userId: user.id,
            category: "progress",
            templateKey,
            providerMessageId: res.messageId,
            status: "sent",
            metadata: { streak: progress.streak, xp: progress.xp },
          });
          summary.sent += 1;
        } catch (err) {
          await db.insert(emailLogs).values({
            id: crypto.randomUUID(),
            userId: user.id,
            category: "progress",
            templateKey,
            status: "failed",
            metadata: { error: err instanceof Error ? err.message : String(err) },
          });
          summary.failed += 1;
        }
      } else {
        summary.skipped += 1;
      }
    }

    // 2. Personalized plan & localized BDT offer
    if (prefs.personalizedPlans) {
      const studyPlan = await db.query.userStudyPlans.findFirst({
        where: eq(userStudyPlans.userId, user.id),
      });
      const usage = await db.query.evaluationUsage.findFirst({
        where: eq(evaluationUsage.subjectKey, `user:${user.id}`),
      });

      const recommendedTier =
        studyPlan?.recommendedTier === "pro" || (usage?.count ?? 0) >= 8
          ? "pro"
          : "sprint";
      const templateKey = `personalized_plan_${recommendedTier}`;

      if (!(await wasRecentlySent(user.id, templateKey, 168))) {
        const unsub = buildUnsubscribeUrl(
          prefs.unsubscribeToken,
          "personalized_plan",
        );
        const priceBdt = recommendedTier === "pro" ? 1490 : 790;
        const couponCode = recommendedTier === "pro" ? "PRO20BD" : "SPRINT15";
        const html = renderEmailShell(
          `Your Personalized IELTS Plan: ${recommendedTier.toUpperCase()}`,
          `<p>Based on your recent practice${usage ? ` (${usage.count} evaluations this period)` : ""}, we recommend the <strong>${recommendedTier === "pro" ? "Pro" : "Sprint"}</strong> plan.</p>
           <p><strong>Bangladesh Pricing:</strong> ৳${priceBdt} BDT via bKash Checkout.</p>
           <p>Use code <strong>${couponCode}</strong> at checkout for an exclusive discount.</p>`,
          unsub,
        );
        try {
          const res = await sendBrevoEmail({
            toEmail: user.email,
            toName: user.name || undefined,
            subject: `A personalized ${recommendedTier.toUpperCase()} plan + bKash offer for you`,
            htmlContent: html,
            tags: ["personalized_plan", templateKey],
          });
          await db.insert(emailLogs).values({
            id: crypto.randomUUID(),
            userId: user.id,
            category: "personalized_plan",
            templateKey,
            providerMessageId: res.messageId,
            status: "sent",
            metadata: { recommendedTier, priceBdt, couponCode },
          });
          summary.sent += 1;
        } catch (err) {
          await db.insert(emailLogs).values({
            id: crypto.randomUUID(),
            userId: user.id,
            category: "personalized_plan",
            templateKey,
            status: "failed",
            metadata: { error: err instanceof Error ? err.message : String(err) },
          });
          summary.failed += 1;
        }
      }
    }

    // 3. Optional product update broadcast
    if (prefs.productUpdates && options?.productAnnouncement) {
      const { templateKey, subject, headline, messageHtml } =
        options.productAnnouncement;
      if (!(await wasRecentlySent(user.id, templateKey, 720))) {
        const unsub = buildUnsubscribeUrl(
          prefs.unsubscribeToken,
          "product_update",
        );
        const html = renderEmailShell(headline, messageHtml, unsub);
        try {
          const res = await sendBrevoEmail({
            toEmail: user.email,
            toName: user.name || undefined,
            subject,
            htmlContent: html,
            tags: ["product_update", templateKey],
          });
          await db.insert(emailLogs).values({
            id: crypto.randomUUID(),
            userId: user.id,
            category: "product_update",
            templateKey,
            providerMessageId: res.messageId,
            status: "sent",
          });
          summary.sent += 1;
        } catch (err) {
          await db.insert(emailLogs).values({
            id: crypto.randomUUID(),
            userId: user.id,
            category: "product_update",
            templateKey,
            status: "failed",
            metadata: { error: err instanceof Error ? err.message : String(err) },
          });
          summary.failed += 1;
        }
      }
    }
  }

  return summary;
}

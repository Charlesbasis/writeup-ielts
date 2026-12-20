import crypto from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
  bkashTransactions,
  coupons,
  paymentEvents,
  userSubscriptions,
} from "../db/schema";

export type PaidTier = "sprint" | "pro";
export type BkashMode = "0011" | "0000";

export const BDT_PRICING: Record<PaidTier, number> = {
  sprint: 790,
  pro: 1490,
};

const DEFAULT_COUPONS: Record<
  string,
  { discountPercent: number; applicableTier: "sprint" | "pro" | "all" }
> = {
  SPRINT15: { discountPercent: 15, applicableTier: "sprint" },
  PRO20BD: { discountPercent: 20, applicableTier: "pro" },
  WELCOME10: { discountPercent: 10, applicableTier: "all" },
};

export interface CouponValidationResult {
  valid: boolean;
  code: string;
  discountPercent: number;
  originalAmountBdt: number;
  finalAmountBdt: number;
  reason?: string;
}

export async function validateCoupon(
  rawCode: string | undefined,
  tier: PaidTier,
): Promise<CouponValidationResult> {
  const originalAmountBdt = BDT_PRICING[tier];
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) {
    return {
      valid: false,
      code: "",
      discountPercent: 0,
      originalAmountBdt,
      finalAmountBdt: originalAmountBdt,
    };
  }

  const dbCoupon = db
    ? await db.query.coupons.findFirst({
        where: eq(coupons.code, code),
      })
    : null;

  if (dbCoupon) {
    if (!dbCoupon.isActive) {
      return {
        valid: false,
        code,
        discountPercent: 0,
        originalAmountBdt,
        finalAmountBdt: originalAmountBdt,
        reason: "Coupon is inactive",
      };
    }
    if (dbCoupon.expiresAt && dbCoupon.expiresAt < new Date()) {
      return {
        valid: false,
        code,
        discountPercent: 0,
        originalAmountBdt,
        finalAmountBdt: originalAmountBdt,
        reason: "Coupon has expired",
      };
    }
    if (
      dbCoupon.maxUses !== null &&
      dbCoupon.usedCount >= dbCoupon.maxUses
    ) {
      return {
        valid: false,
        code,
        discountPercent: 0,
        originalAmountBdt,
        finalAmountBdt: originalAmountBdt,
        reason: "Coupon usage limit reached",
      };
    }
    if (
      dbCoupon.applicableTier !== "all" &&
      dbCoupon.applicableTier !== tier
    ) {
      return {
        valid: false,
        code,
        discountPercent: 0,
        originalAmountBdt,
        finalAmountBdt: originalAmountBdt,
        reason: `Coupon only applies to ${dbCoupon.applicableTier} tier`,
      };
    }

    const finalAmountBdt = Math.max(
      1,
      Math.round(originalAmountBdt * (1 - dbCoupon.discountPercent / 100)),
    );
    return {
      valid: true,
      code,
      discountPercent: dbCoupon.discountPercent,
      originalAmountBdt,
      finalAmountBdt,
    };
  }

  const fallback = DEFAULT_COUPONS[code];
  if (
    fallback &&
    (fallback.applicableTier === "all" || fallback.applicableTier === tier)
  ) {
    const finalAmountBdt = Math.max(
      1,
      Math.round(originalAmountBdt * (1 - fallback.discountPercent / 100)),
    );
    return {
      valid: true,
      code,
      discountPercent: fallback.discountPercent,
      originalAmountBdt,
      finalAmountBdt,
    };
  }

  return {
    valid: false,
    code,
    discountPercent: 0,
    originalAmountBdt,
    finalAmountBdt: originalAmountBdt,
    reason: "Invalid coupon code",
  };
}

function getBkashConfig() {
  const baseUrl =
    process.env.BKASH_BASE_URL?.trim() ||
    "https://tokenized.sandbox.bka.sh/v1.2.0-beta";
  const appKey = process.env.BKASH_APP_KEY?.trim();
  const appSecret = process.env.BKASH_APP_SECRET?.trim();
  const username = process.env.BKASH_USERNAME?.trim();
  const password = process.env.BKASH_PASSWORD?.trim();
  const appOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

  return {
    baseUrl,
    appKey,
    appSecret,
    username,
    password,
    appOrigin,
    isConfigured: Boolean(appKey && appSecret && username && password),
  };
}

async function grantBkashToken(): Promise<string> {
  const cfg = getBkashConfig();
  const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      username: cfg.username!,
      password: cfg.password!,
    },
    body: JSON.stringify({
      app_key: cfg.appKey!,
      app_secret: cfg.appSecret!,
    }),
  });

  if (!res.ok) {
    throw new Error(`bKash grant token failed (${res.status})`);
  }

  const data = (await res.json()) as { id_token?: string; statusMessage?: string };
  if (!data.id_token) {
    throw new Error(data.statusMessage || "Missing id_token from bKash");
  }
  return data.id_token;
}

export async function createBkashCheckout(params: {
  userId: string;
  tier: PaidTier;
  mode: BkashMode;
  couponCode?: string;
}): Promise<{
  paymentId: string;
  bkashURL: string;
  amountBdt: number;
  demo: boolean;
}> {
  const couponResult = await validateCoupon(params.couponCode, params.tier);
  const amountBdt = couponResult.valid
    ? couponResult.finalAmountBdt
    : BDT_PRICING[params.tier];

  const cfg = getBkashConfig();
  const callbackURL = `${cfg.appOrigin}/api/billing/bkash/callback`;
  const merchantInvoiceNumber = `WU-${params.tier.toUpperCase()}-${Date.now()}`;

  if (!cfg.isConfigured) {
    const paymentId = `DEMO-BKASH-${crypto.randomUUID().slice(0, 8)}`;
    if (db) {
      await db.insert(bkashTransactions).values({
        id: crypto.randomUUID(),
        userId: params.userId,
        paymentId,
        mode: params.mode,
        tier: params.tier,
        amountBdt,
        couponCode: couponResult.valid ? couponResult.code : null,
        status: "initiated",
        rawResponse: { demo: true, merchantInvoiceNumber },
      });
    }

    return {
      paymentId,
      bkashURL: `${cfg.appOrigin}/checkout?bkashDemoPaymentId=${encodeURIComponent(paymentId)}&amount=${amountBdt}&tier=${params.tier}`,
      amountBdt,
      demo: true,
    };
  }

  const idToken = await grantBkashToken();
  const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: idToken,
      "X-App-Key": cfg.appKey!,
    },
    body: JSON.stringify({
      mode: params.mode,
      payerReference: params.userId,
      callbackURL,
      amount: String(amountBdt),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber,
    }),
  });

  if (!res.ok) {
    throw new Error(`bKash create payment failed (${res.status})`);
  }

  const data = (await res.json()) as {
    paymentID?: string;
    bkashURL?: string;
    statusMessage?: string;
  };

  if (!data.paymentID || !data.bkashURL) {
    throw new Error(data.statusMessage || "Invalid bKash create response");
  }

  if (db) {
    await db.insert(bkashTransactions).values({
      id: crypto.randomUUID(),
      userId: params.userId,
      paymentId: data.paymentID,
      mode: params.mode,
      tier: params.tier,
      amountBdt,
      couponCode: couponResult.valid ? couponResult.code : null,
      status: "initiated",
      rawResponse: data as Record<string, unknown>,
    });
  }

  return {
    paymentId: data.paymentID,
    bkashURL: data.bkashURL,
    amountBdt,
    demo: false,
  };
}

export async function handleBkashCallback(params: {
  paymentID: string;
  status: string;
}): Promise<{ ok: boolean; status: string; tier?: PaidTier }> {
  if (!db) {
    return { ok: false, status: "db_unavailable" };
  }
  const tx = await db.query.bkashTransactions.findFirst({
    where: eq(bkashTransactions.paymentId, params.paymentID),
  });
  if (!tx) {
    return { ok: false, status: "not_found" };
  }

  if (params.status !== "success") {
    const mappedStatus =
      params.status === "cancel" ? "cancelled" : "failed";
    await db
      .update(bkashTransactions)
      .set({ status: mappedStatus, updatedAt: new Date() })
      .where(eq(bkashTransactions.paymentId, params.paymentID));
    return { ok: false, status: mappedStatus };
  }

  const cfg = getBkashConfig();
  let trxId = `DEMO-TRX-${Date.now()}`;
  let agreementId: string | null =
    tx.mode === "0000" ? `DEMO-AGR-${Date.now()}` : null;
  let rawExecute: Record<string, unknown> = { demo: true };

  if (cfg.isConfigured) {
    const idToken = await grantBkashToken();
    const res = await fetch(`${cfg.baseUrl}/tokenized/checkout/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: idToken,
        "X-App-Key": cfg.appKey!,
      },
      body: JSON.stringify({ paymentID: params.paymentID }),
    });
    if (!res.ok) {
      await db
        .update(bkashTransactions)
        .set({ status: "failed", updatedAt: new Date() })
        .where(eq(bkashTransactions.paymentId, params.paymentID));
      return { ok: false, status: "execute_failed" };
    }
    const data = (await res.json()) as {
      trxID?: string;
      agreementID?: string;
      transactionStatus?: string;
    };
    if (data.transactionStatus !== "Completed") {
      await db
        .update(bkashTransactions)
        .set({
          status: "failed",
          rawResponse: data as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(bkashTransactions.paymentId, params.paymentID));
      return { ok: false, status: data.transactionStatus || "failed" };
    }
    trxId = data.trxID || trxId;
    agreementId = data.agreementID || agreementId;
    rawExecute = data as Record<string, unknown>;
  }

  await db
    .update(bkashTransactions)
    .set({
      status: "completed",
      trxId,
      agreementId,
      rawResponse: rawExecute,
      updatedAt: new Date(),
    })
    .where(eq(bkashTransactions.paymentId, params.paymentID));

  if (tx.couponCode) {
    await db
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(eq(coupons.code, tx.couponCode));
  }

  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db
    .insert(userSubscriptions)
    .values({
      id: crypto.randomUUID(),
      userId: tx.userId,
      tier: "paid",
      status: "active",
      provider: "bkash",
      providerCustomerId: tx.userId,
      providerSubscriptionId: agreementId || tx.paymentId,
      providerPriceId: `bkash_${tx.tier}_bdt`,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
    })
    .onDuplicateKeyUpdate({
      set: {
        tier: "paid",
        status: "active",
        provider: "bkash",
        providerSubscriptionId: agreementId || tx.paymentId,
        providerPriceId: `bkash_${tx.tier}_bdt`,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        updatedAt: new Date(),
      },
    });

  await db.insert(paymentEvents).values({
    id: crypto.randomUUID(),
    provider: "bkash",
    providerEventId: trxId,
    eventType: "bkash.payment.completed",
    userId: tx.userId,
  });

  return { ok: true, status: "completed", tier: tx.tier };
}

export async function cancelBkashAgreement(
  userId: string,
  agreementId: string,
): Promise<{ ok: boolean }> {
  const cfg = getBkashConfig();
  if (cfg.isConfigured) {
    const idToken = await grantBkashToken();
    const res = await fetch(
      `${cfg.baseUrl}/tokenized/checkout/agreement/cancel`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: idToken,
          "X-App-Key": cfg.appKey!,
        },
        body: JSON.stringify({ agreementID: agreementId }),
      },
    );
    if (!res.ok) {
      return { ok: false };
    }
  }

  if (db) {
    await db
      .update(userSubscriptions)
      .set({ cancelAtPeriodEnd: true, updatedAt: new Date() })
      .where(eq(userSubscriptions.userId, userId));
  }

  return { ok: true };
}

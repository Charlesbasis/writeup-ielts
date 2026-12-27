import { randomUUID } from "node:crypto";
import { Environment, EventName, Paddle } from "@paddle/paddle-node-sdk";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { paymentEvents, userSubscriptions } from "../db/schema.js";

function requireDb() {
  if (!db) {
    throw new Error("Database is not configured");
  }
  return db;
}

function getPaddleClient(): Paddle {
  const apiKey = process.env.PADDLE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("PADDLE_API_KEY is not configured");
  }
  const env =
    process.env.PADDLE_ENV === "production"
      ? Environment.production
      : Environment.sandbox;
  return new Paddle(apiKey, { environment: env });
}

const inFlightCheckouts = new Map<string, Promise<{ checkoutUrl: string }>>();

export type PriceKey =
  | "pro_monthly"
  | "academy_monthly"
  | "exam_pass_30d"
  | "sprint_7d"
  | "pass_30d";

function getPriceMap(): Record<PriceKey, string | undefined> {
  return {
    pro_monthly: process.env.PADDLE_PRICE_ID_PRO_MONTHLY?.trim() || undefined,
    academy_monthly:
      process.env.PADDLE_PRICE_ID_B2B_ACADEMY?.trim() || undefined,
    exam_pass_30d:
      process.env.PADDLE_PRICE_ID_EXAM_PASS_30D?.trim() || undefined,
    sprint_7d:
      process.env.PADDLE_PRICE_ID_SPRINT_7D?.trim() || undefined,
    pass_30d:
      process.env.PADDLE_PRICE_ID_PASS_30D?.trim() ||
      process.env.PADDLE_PRICE_ID_EXAM_PASS_30D?.trim() ||
      undefined,
  };
}

function resolvePriceId(priceKeyOrId?: string): string {
  const map = getPriceMap();
  if (!priceKeyOrId) {
    const fallback = map.pro_monthly ?? process.env.PADDLE_PRICE_ID?.trim();
    if (!fallback) {
      throw new Error(
        "PADDLE_PRICE_ID_PRO_MONTHLY (or PADDLE_PRICE_ID) is not configured",
      );
    }
    return fallback;
  }

  if (priceKeyOrId in map) {
    const mapped = map[priceKeyOrId as PriceKey];
    if (!mapped) {
      throw new Error(`Price key "${priceKeyOrId}" is not configured`);
    }
    return mapped;
  }

  const configuredIds = Object.values(map).filter((v): v is string =>
    Boolean(v),
  );
  if (configuredIds.includes(priceKeyOrId)) {
    return priceKeyOrId;
  }

  throw new Error(`Unknown or unconfigured priceId: ${priceKeyOrId}`);
}

export async function createCheckoutSession(
  userId: string,
  email: string,
  priceKeyOrId?: string,
): Promise<{ checkoutUrl: string }> {
  const existing = inFlightCheckouts.get(userId);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const priceId = resolvePriceId(priceKeyOrId);

    const paddle = getPaddleClient();
    const checkoutUrlOverride = process.env.PADDLE_CHECKOUT_URL?.trim();
    const transaction = await paddle.transactions.create({
      items: [{ priceId, quantity: 1 }],
      customData: { userId, email },
      ...(checkoutUrlOverride ? { checkout: { url: checkoutUrlOverride } } : {}),
    });

    const checkoutUrl = transaction.checkout?.url;
    if (!checkoutUrl) {
      throw new Error("Paddle did not return a checkout URL");
    }

    return { checkoutUrl };
  })().finally(() => {
    inFlightCheckouts.delete(userId);
  });

  inFlightCheckouts.set(userId, promise);
  return promise;
}

export async function createPortalSession(
  userId: string,
): Promise<{ portalUrl: string }> {
  const database = requireDb();
  const rows = await database
    .select({ providerCustomerId: userSubscriptions.providerCustomerId })
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, userId))
    .limit(1);

  const customerId = rows[0]?.providerCustomerId;
  if (!customerId) {
    throw new Error("No Paddle customer found for this user");
  }

  const paddle = getPaddleClient();
  const session = await paddle.customerPortalSessions.create(customerId, []);
  return { portalUrl: session.urls.general.overview };
}

type SubscriptionStatus = "active" | "canceled" | "past_due" | "trialing";
type SubscriptionTier = "free" | "paid" | "pro" | "academy";

function tierFromPriceId(priceId: string | null): SubscriptionTier {
  if (!priceId) return "paid";
  const map = getPriceMap();
  if (map.academy_monthly && priceId === map.academy_monthly) {
    return "academy";
  }
  if (map.pro_monthly && priceId === map.pro_monthly) {
    return "pro";
  }
  return "paid";
}

function mapPaddleStatus(
  status: string,
  priceId: string | null = null,
): {
  status: SubscriptionStatus;
  tier: SubscriptionTier;
} {
  const activeTier = tierFromPriceId(priceId);
  switch (status) {
    case "active":
      return { status: "active", tier: activeTier };
    case "trialing":
      return { status: "trialing", tier: activeTier };
    case "canceled":
      return { status: "canceled", tier: activeTier };
    case "past_due":
    default:
      return { status: "past_due", tier: "free" };
  }
}

function isDuplicateKeyError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const record = err as Record<string, unknown>;
  if (record.code === "ER_DUP_ENTRY" || record.errno === 1062) return true;
  if (record.cause) return isDuplicateKeyError(record.cause);
  return false;
}

export async function handlePaddleWebhook(
  rawBody: string,
  signature: string,
): Promise<{ deduplicated: boolean; eventType: string }> {
  const webhookSecret = process.env.PADDLE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    throw new Error("PADDLE_WEBHOOK_SECRET is not configured");
  }

  const paddle = getPaddleClient();
  const event = await paddle.webhooks.unmarshal(
    rawBody,
    webhookSecret,
    signature,
  );

  const eventId = event.eventId;
  const eventType = event.eventType;

  let resolvedUserId: string | null = null;
  if (
    event.eventType === EventName.SubscriptionCreated ||
    event.eventType === EventName.SubscriptionActivated ||
    event.eventType === EventName.SubscriptionUpdated ||
    event.eventType === EventName.SubscriptionCanceled ||
    event.eventType === EventName.SubscriptionPastDue
  ) {
    const customData = event.data.customData as
      | Record<string, unknown>
      | null
      | undefined;
    if (customData && typeof customData.userId === "string") {
      resolvedUserId = customData.userId;
    }
  }

  try {
    const database = requireDb();
    await database.transaction(async (tx) => {
      await tx.insert(paymentEvents).values({
        id: randomUUID(),
        provider: "paddle",
        providerEventId: eventId,
        eventType,
        userId: resolvedUserId,
        processedAt: new Date(),
      });

      if (
        event.eventType === EventName.SubscriptionCreated ||
        event.eventType === EventName.SubscriptionActivated ||
        event.eventType === EventName.SubscriptionUpdated ||
        event.eventType === EventName.SubscriptionCanceled ||
        event.eventType === EventName.SubscriptionPastDue
      ) {
        const sub = event.data;
        const priceId = sub.items[0]?.price?.id ?? null;
        const { status, tier } = mapPaddleStatus(sub.status, priceId);
        const currentPeriodEnd = sub.currentBillingPeriod?.endsAt
          ? new Date(sub.currentBillingPeriod.endsAt)
          : null;
        const cancelAtPeriodEnd = sub.scheduledChange?.action === "cancel";

        let targetUserId = resolvedUserId;
        if (!targetUserId) {
          const existing = await tx
            .select({ userId: userSubscriptions.userId })
            .from(userSubscriptions)
            .where(eq(userSubscriptions.providerSubscriptionId, sub.id))
            .limit(1);
          targetUserId = existing[0]?.userId ?? null;
        }

        if (targetUserId) {
          const now = new Date();
          await tx
            .insert(userSubscriptions)
            .values({
              id: randomUUID(),
              userId: targetUserId,
              tier,
              status,
              provider: "paddle",
              providerCustomerId: sub.customerId,
              providerSubscriptionId: sub.id,
              providerPriceId: priceId,
              currentPeriodEnd,
              cancelAtPeriodEnd,
              createdAt: now,
              updatedAt: now,
            })
            .onDuplicateKeyUpdate({
              set: {
                tier,
                status,
                provider: "paddle",
                providerCustomerId: sub.customerId,
                providerSubscriptionId: sub.id,
                providerPriceId: priceId,
                currentPeriodEnd,
                cancelAtPeriodEnd,
                updatedAt: now,
              },
            });
        }
      }
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return { deduplicated: true, eventType };
    }
    throw err;
  }

  return { deduplicated: false, eventType };
}

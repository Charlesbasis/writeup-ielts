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

export async function createCheckoutSession(
  userId: string,
  email: string,
): Promise<{ checkoutUrl: string }> {
  const existing = inFlightCheckouts.get(userId);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const priceId = process.env.PADDLE_PRICE_ID?.trim();
    if (!priceId) {
      throw new Error("PADDLE_PRICE_ID is not configured");
    }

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

function mapPaddleStatus(status: string): {
  status: SubscriptionStatus;
  tier: "free" | "paid";
} {
  switch (status) {
    case "active":
      return { status: "active", tier: "paid" };
    case "trialing":
      return { status: "trialing", tier: "paid" };
    case "canceled":
      return { status: "canceled", tier: "paid" };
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
        const { status, tier } = mapPaddleStatus(sub.status);
        const currentPeriodEnd = sub.currentBillingPeriod?.endsAt
          ? new Date(sub.currentBillingPeriod.endsAt)
          : null;
        const cancelAtPeriodEnd = sub.scheduledChange?.action === "cancel";
        const priceId = sub.items[0]?.price?.id ?? null;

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

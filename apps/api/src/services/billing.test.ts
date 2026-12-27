import { afterEach, describe, expect, it } from "bun:test";
import { createCheckoutSession, handlePaddleWebhook } from "./billing.js";

describe("billing service", () => {
  const originalPriceId = process.env.PADDLE_PRICE_ID;
  const originalProMonthlyPriceId = process.env.PADDLE_PRICE_ID_PRO_MONTHLY;
  const originalApiKey = process.env.PADDLE_API_KEY;
  const originalWebhookSecret = process.env.PADDLE_WEBHOOK_SECRET;

  afterEach(() => {
    if (originalPriceId === undefined) delete process.env.PADDLE_PRICE_ID;
    else process.env.PADDLE_PRICE_ID = originalPriceId;

    if (originalProMonthlyPriceId === undefined) delete process.env.PADDLE_PRICE_ID_PRO_MONTHLY;
    else process.env.PADDLE_PRICE_ID_PRO_MONTHLY = originalProMonthlyPriceId;

    if (originalApiKey === undefined) delete process.env.PADDLE_API_KEY;
    else process.env.PADDLE_API_KEY = originalApiKey;

    if (originalWebhookSecret === undefined) delete process.env.PADDLE_WEBHOOK_SECRET;
    else process.env.PADDLE_WEBHOOK_SECRET = originalWebhookSecret;
  });

  it("throws when PADDLE_PRICE_ID is missing in createCheckoutSession", async () => {
    delete process.env.PADDLE_PRICE_ID;
    delete process.env.PADDLE_PRICE_ID_PRO_MONTHLY;
    await expect(
      createCheckoutSession("user-1", "user@example.com"),
    ).rejects.toThrow("PADDLE_PRICE_ID_PRO_MONTHLY (or PADDLE_PRICE_ID) is not configured");
  });

  it("throws when PADDLE_API_KEY is missing in createCheckoutSession", async () => {
    process.env.PADDLE_PRICE_ID = "pri_test_123";
    delete process.env.PADDLE_API_KEY;
    await expect(
      createCheckoutSession("user-1", "user@example.com"),
    ).rejects.toThrow("PADDLE_API_KEY is not configured");
  });

  it("throws when PADDLE_WEBHOOK_SECRET is missing in handlePaddleWebhook", async () => {
    delete process.env.PADDLE_WEBHOOK_SECRET;
    await expect(handlePaddleWebhook("{}", "sig")).rejects.toThrow(
      "PADDLE_WEBHOOK_SECRET is not configured",
    );
  });

  it("rejects invalid webhook signature", async () => {
    process.env.PADDLE_WEBHOOK_SECRET = "pdl_ntfset_test_secret";
    process.env.PADDLE_API_KEY = "pdl_sdbx_apikey_test";

    await expect(
      handlePaddleWebhook('{"event_id":"evt_1"}', "ts=123;h1=invalid"),
    ).rejects.toThrow();
  });
});

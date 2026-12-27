import { afterEach, describe, expect, it } from "bun:test";
import type { Context } from "hono";
import {
  getClientIp,
  getOrCreateGuestSubjectKey,
  getUtcDayKey,
  getUtcMonthKey,
  TIER_LIMITS,
} from "./quota.js";

function createMockContext(options: {
  headers?: Record<string, string>;
  cookieHeader?: string;
} = {}): { ctx: Context; setCookieCalls: Array<{ name: string; value: string }> } {
  const setCookieCalls: Array<{ name: string; value: string }> = [];
  const headers = new Map<string, string>();
  for (const [k, v] of Object.entries(options.headers ?? {})) {
    headers.set(k.toLowerCase(), v);
  }
  if (options.cookieHeader) {
    headers.set("cookie", options.cookieHeader);
  }

  const ctx = {
    req: {
      header: (name: string) => headers.get(name.toLowerCase()),
      raw: {
        headers: {
          get: (name: string) => headers.get(name.toLowerCase()) ?? null,
        },
      },
    },
    header: (name: string, value: string) => {
      if (name.toLowerCase() === "set-cookie") {
        const [pair] = value.split(";");
        if (!pair) return;
        const eqIdx = pair.indexOf("=");
        if (eqIdx > 0) {
          setCookieCalls.push({
            name: pair.slice(0, eqIdx),
            value: decodeURIComponent(pair.slice(eqIdx + 1)),
          });
        }
      }
    },
  } as unknown as Context;

  return { ctx, setCookieCalls };
}

describe("quota service", () => {
  const originalTrustProxy = process.env.TRUST_PROXY;

  afterEach(() => {
    if (originalTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = originalTrustProxy;
  });

  it("defines expected tier limits for guest and free", () => {
    expect(TIER_LIMITS.guest).toBe(1);
    expect(TIER_LIMITS.free).toBe(1);
  });

  it("formats UTC day key as YYYY-MM-DD", () => {
    const date = new Date("2026-12-15T23:59:59.000Z");
    expect(getUtcDayKey(date)).toBe("2026-12-15");
  });

  it("formats UTC month key as YYYY-MM", () => {
    const date = new Date("2026-12-15T23:59:59.000Z");
    expect(getUtcMonthKey(date)).toBe("2026-12");
  });

  it("extracts first IP from x-forwarded-for", () => {
    process.env.TRUST_PROXY = "true";
    const { ctx } = createMockContext({
      headers: { "x-forwarded-for": "203.0.113.1, 10.0.0.1" },
    });
    expect(getClientIp(ctx)).toBe("203.0.113.1");
  });

  it("falls back to x-real-ip then unknown", () => {
    process.env.TRUST_PROXY = "true";
    const { ctx: ctxReal } = createMockContext({
      headers: { "x-real-ip": "198.51.100.2" },
    });
    expect(getClientIp(ctxReal)).toBe("198.51.100.2");

    const { ctx: ctxNone } = createMockContext();
    expect(getClientIp(ctxNone)).toBe("unknown");
  });

  it("creates a signed guest cookie and returns a guest subject key", () => {
    const { ctx, setCookieCalls } = createMockContext({
      headers: { "x-real-ip": "198.51.100.2" },
    });

    const key = getOrCreateGuestSubjectKey(ctx);
    expect(key.startsWith("guest:")).toBe(true);
    expect(key.length).toBe("guest:".length + 32);
    expect(setCookieCalls.length).toBe(1);
    expect(setCookieCalls[0]?.name).toBe("writeup_guest_id");
    expect(setCookieCalls[0]?.value).toContain(".");
  });

  it("reuses valid signed guest cookie without setting a new one", () => {
    const { ctx: firstCtx, setCookieCalls: firstCookies } = createMockContext({
      headers: { "x-real-ip": "198.51.100.2" },
    });
    const firstKey = getOrCreateGuestSubjectKey(firstCtx);
    const cookieVal = firstCookies[0]!.value;

    const { ctx: secondCtx, setCookieCalls: secondCookies } = createMockContext({
      headers: { "x-real-ip": "198.51.100.2" },
      cookieHeader: `writeup_guest_id=${encodeURIComponent(cookieVal)}`,
    });
    const secondKey = getOrCreateGuestSubjectKey(secondCtx);

    expect(secondKey).toBe(firstKey);
    expect(secondCookies.length).toBe(0);
  });

  it("rejects tampered guest cookie and issues a fresh one", () => {
    const { ctx, setCookieCalls } = createMockContext({
      headers: { "x-real-ip": "198.51.100.2" },
      cookieHeader: "writeup_guest_id=fake-id.invalidsig",
    });

    const key = getOrCreateGuestSubjectKey(ctx);
    expect(key.startsWith("guest:")).toBe(true);
    expect(setCookieCalls.length).toBe(1);
  });
});

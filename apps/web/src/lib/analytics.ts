import posthog from "posthog-js";

export type AnalyticsEvent =
  | "lesson_started"
  | "lesson_completed"
  | "word_challenge_submitted"
  | "ai_coach_requested"
  | "streak_achieved";

let initialized = false;

export function initAnalytics(): boolean {
  if (typeof window === "undefined") return false;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  if (!key) return false;

  if (!initialized) {
    posthog.init(key, {
      api_host:
        process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() ??
        "https://us.i.posthog.com",
      capture_pageview: false,
      capture_pageleave: true,
    });
    initialized = true;
  }
  return true;
}

export function capturePageview(): void {
  if (!initAnalytics()) return;
  posthog.capture("$pageview");
}

export function trackEvent(
  event: AnalyticsEvent,
  properties?: Record<string, string | number | boolean>
): void {
  if (!initAnalytics()) return;
  posthog.capture(event, properties);
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, AlertTriangle, Loader2 } from "lucide-react";
import {
  createCheckoutSession,
  getUsage,
  type UsageInfo,
} from "@/lib/api";
import { openCheckout } from "@/lib/paddle";

interface UsageBannerProps {
  /** Increment to re-fetch usage after an evaluation. */
  refreshKey?: number;
  /** Set when a 429 RateLimitError was just caught. */
  rateLimited?: boolean;
}

export function UsageBanner({
  refreshKey = 0,
  rateLimited = false,
}: UsageBannerProps) {
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getUsage()
      .then((data) => {
        if (active) setUsage(data);
      })
      .catch(() => {
        // Non-fatal: banner stays hidden if API is unreachable
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (!usage) return null;

  const isExhausted =
    rateLimited || (usage.remaining !== null && usage.remaining <= 0);

  async function handleUpgrade() {
    setUpgrading(true);
    setUpgradeError(null);
    try {
      const { checkoutUrl } = await createCheckoutSession();
      await openCheckout(checkoutUrl);
      setUpgrading(false);
    } catch (err) {
      setUpgradeError(
        err instanceof Error ? err.message : "Could not start checkout."
      );
      setUpgrading(false);
    }
  }

  if (usage.tier === "paid") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
        <span className="flex items-center gap-2 font-medium">
          <Sparkles className="h-4 w-4 text-emerald-600" />
          Pro Plan — Unlimited AI evaluations
        </span>
      </div>
    );
  }

  const periodLabel = usage.tier === "guest" ? "today" : "this month";
  const remaining = usage.remaining ?? 0;
  const limit = usage.limit ?? 2;

  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm ${
        isExhausted
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {isExhausted ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0 text-sky-600" />
          )}
          <span>
            {isExhausted ? (
              <>
                <strong>
                  {usage.tier === "guest"
                    ? "Daily guest limit reached"
                    : "Monthly free limit reached"}
                </strong>{" "}
                ({usage.used}/{limit} AI evaluations used {periodLabel}).
              </>
            ) : (
              <>
                <strong>
                  {usage.tier === "guest" ? "Guest" : "Free"} Plan:
                </strong>{" "}
                {remaining} of {limit} AI evaluations left {periodLabel}.
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {usage.tier === "guest" ? (
            <Link
              href="/login"
              className="inline-flex items-center rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Sign in / Create free account
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleUpgrade}
              disabled={upgrading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {upgrading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Upgrade to Pro
            </button>
          )}
        </div>
      </div>

      {upgradeError && (
        <p className="mt-1.5 text-xs text-rose-600">{upgradeError}</p>
      )}
    </div>
  );
}

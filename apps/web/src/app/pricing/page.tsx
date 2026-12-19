"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TestDateBanner } from "@/components/TestDateBanner";
import { createCheckoutSession } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { openCheckout } from "@/lib/paddle";

const PLANS = [
  {
    name: "Guest",
    price: "$0",
    period: "no account",
    description: "Try IELTS writing evaluation without signing up.",
    features: [
      "1 AI evaluation per month",
      "Task 1 & Task 2 prompts",
      "Band score & feedback",
    ],
    cta: "Start practicing",
    href: "/writing-practice",
    highlighted: false,
  },
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Track your progress with a free account.",
    features: [
      "1 AI evaluation per month",
      "Saved evaluation history",
      "Vocabulary & lesson practice",
    ],
    cta: "Create free account",
    href: "/signup",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$9.99",
    period: "/ month",
    description: "Unlimited AI evaluations for serious IELTS prep.",
    features: [
      "Unlimited AI evaluations",
      "Unlimited lesson generation",
      "Full band score & criteria breakdown",
      "Manage or cancel anytime",
    ],
    cta: "Upgrade to Pro",
    highlighted: true,
  },
  {
    name: "Academy",
    price: "$49",
    period: "/ month",
    description: "For IELTS tutors & coaching centers.",
    features: [
      "500 shared AI evaluations/mo",
      "5 seats included (+$8/extra seat)",
      "Multi-seat cohort management",
      "Priority support",
    ],
    cta: "Coming Soon",
    highlighted: false,
    disabled: true,
  },
] as const;

export default function PricingPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpgrade() {
    if (!session?.user) {
      router.push("/login?callbackUrl=%2Fpricing");
      return;
    }
    setUpgrading(true);
    setError(null);
    try {
      const { checkoutUrl } = await createCheckoutSession();
      await openCheckout(checkoutUrl, () => {
        router.push("/account");
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start checkout."
      );
    } finally {
      setUpgrading(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-8">
          <TestDateBanner />
        </div>
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Simple, transparent pricing
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Start free, upgrade when you need unlimited IELTS writing feedback.
          </p>
        </div>

        {error && (
          <div className="mx-auto mt-6 max-w-md rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                plan.highlighted
                  ? "border-sky-500 bg-sky-50/40 shadow-sm"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">
                    {plan.name}
                  </h2>
                  {plan.highlighted && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                      <Sparkles className="h-3 w-3" />
                      Recommended
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-500">/ {plan.period}</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                {plan.highlighted ? (
                  <button
                    type="button"
                    onClick={handleUpgrade}
                    disabled={upgrading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    {upgrading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {session?.user ? plan.cta : "Sign in to Upgrade"}
                  </button>
                ) : "disabled" in plan && plan.disabled ? (
                  <button
                    type="button"
                    disabled
                    className="inline-flex w-full cursor-not-allowed items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-500"
                  >
                    {plan.cta}
                  </button>
                ) : "href" in plan ? (
                  <Link
                    href={plan.href}
                    className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {plan.cta}
                  </Link>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

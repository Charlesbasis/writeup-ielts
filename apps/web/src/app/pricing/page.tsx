"use client";

import { authClient } from "@/lib/auth-client";
import { Check, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Currency = "USD" | "BDT";

interface Plan {
  id: "sprint_7d" | "pro_monthly" | "pass_30d";
  name: string;
  badge?: string;
  price: Record<Currency, string>;
  period: string;
  description: string;
  features: string[];
  cta: string;
  highlighted: boolean;
}

const PLANS: Plan[] = [
  {
    id: "sprint_7d",
    name: "7-Day Exam Sprint",
    price: { USD: "$5.99", BDT: "৳299" },
    period: "one-time",
    description: "Impulse buy for last-minute test-takers who need fast fixes.",
    features: [
      "15 full evaluations + line-by-line feedback",
      "Line-by-line inline grammar & lexical fixes",
      "Custom Task 1 visual upload grading",
      "PDF examiner reports",
      "Zero auto-renewal",
    ],
    cta: "Get 7-Day Sprint",
    highlighted: false,
  },
  {
    id: "pro_monthly",
    name: "Pro Monthly",
    badge: "Most Popular",
    price: { USD: "$9.99", BDT: "৳590" },
    period: "/ mo",
    description: "Lowest monthly price for steady IELTS prep before test day.",
    features: [
      "60 full evaluations/mo (fair use)",
      "Side-by-side annotated feedback & improvement tips",
      "Full line-by-line inline fixes",
      "Custom Task 1 visual upload grading",
      "Unlimited practice path lessons",
      "Cancel anytime",
    ],
    cta: "Upgrade to Pro",
    highlighted: true,
  },
  {
    id: "pass_30d",
    name: "30-Day Exam Pass",
    price: { USD: "$12.99", BDT: "৳790" },
    period: "one-time",
    description: "Small premium for a full month with zero auto-renewal.",
    features: [
      "60 full evaluations + line-by-line feedback",
      "Line-by-line inline grammar & lexical fixes",
      "Custom Task 1 visual upload grading",
      "PDF examiner reports",
      "Zero auto-renewal",
    ],
    cta: "Get 30-Day Pass",
    highlighted: false,
  },
];

export default function PricingPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [currency, setCurrency] = useState<Currency>("USD");

  function handleSelectPlan(planId: Plan["id"]) {
    const target = `/checkout?plan=${planId}&currency=${currency}`;
    if (!session?.user) {
      router.push(`/login?callbackUrl=${encodeURIComponent(target)}`);
      return;
    }
    router.push(target);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight text-white">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-sm font-black text-slate-950">
              W
            </span>
            <span>WriteUp IELTS</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/writing-practice"
              className="text-sm font-semibold text-slate-300 transition hover:text-white"
            >
              Free Evaluation
            </Link>
            <Link
              href={session?.user ? "/learn" : "/login"}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:border-slate-500"
            >
              {session?.user ? "Open App" : "Sign In"}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            1 lifetime free evaluation included — no card required
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Don’t risk a ৳18,600+ Writing retake (or $200+ global retake).
          </h1>
          <p className="mt-4 text-base text-slate-300 sm:text-lg">
            Get rubric-based band scores and line-by-line feedback on your own essays before test day. Start free, unlock detailed evaluation insights when you’re ready.
          </p>

          <div className="mt-8 inline-flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setCurrency("USD")}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                currency === "USD"
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              USD $
            </button>
            <button
              type="button"
              onClick={() => setCurrency("BDT")}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                currency === "BDT"
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              BDT ৳
            </button>
          </div>
          {currency === "BDT" && (
            <p className="mt-3 text-xs text-slate-400">
              BDT checkout is gated behind bKash / Nagad mobile payment methods (+880 verification).
            </p>
          )}
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between overflow-visible rounded-3xl border p-7 ${
                plan.highlighted
                  ? "border-emerald-500 bg-slate-900 shadow-lg shadow-emerald-500/10"
                  : "border-slate-800 bg-slate-900/70"
              }`}
            >
              {plan.badge && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-500 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-slate-950">
                  {plan.badge}
                </span>
              )}

              <div>
                <h2 className="text-xl font-extrabold text-white">{plan.name}</h2>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black tracking-tight text-white">
                    {plan.price[currency]}
                  </span>
                  <span className="text-sm font-medium text-slate-400">
                    {plan.period}
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-300">{plan.description}</p>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan.id)}
                className={`mt-8 inline-flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-extrabold transition ${
                  plan.highlighted
                    ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                    : "border border-slate-700 bg-slate-800 text-white hover:border-emerald-500 hover:bg-slate-800/80"
                }`}
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate-400">
          <Lock className="h-3.5 w-3.5" />
          Free accounts include 1 lifetime free evaluation with overall band, 4 criterion scores, top 2 strengths, and 1 real inline fix.
        </p>

        <section className="mt-12 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <h3 className="text-base font-extrabold text-white">
              Running an IELTS Coaching Center or Tutoring Batch?
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              Cohort plans starting at{" "}
              <span className="font-bold text-emerald-400">
                {currency === "BDT" ? "৳4,500/mo" : "$49/mo"}
              </span>{" "}
              for 25 student seats.
            </p>
          </div>
          <a
            href="https://wa.me/?text=Hi%20WriteUp%20IELTS%2C%20I%27m%20interested%20in%20a%20cohort%20plan%20for%20my%20students."
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-5 py-2.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/20 sm:mt-0"
          >
            WhatsApp / Contact
          </a>
        </section>
      </main>
    </div>
  );
}

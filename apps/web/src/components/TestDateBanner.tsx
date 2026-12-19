"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Sparkles, X } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

interface StudyPlanSummary {
  testDate: string;
  targetBand: number;
  weeklyHours: number;
  recommendedTier: "free" | "sprint" | "pro";
  tierReason: string;
  daysRemaining: number;
}

export function TestDateBanner() {
  const [plan, setPlan] = useState<StudyPlanSummary | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [testDate, setTestDate] = useState("");
  const [targetBand, setTargetBand] = useState(75);
  const [weeklyHours, setWeeklyHours] = useState(6);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/study-plan`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.plan) {
          setPlan(data.plan);
        }
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || dismissed) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!testDate || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/study-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ testDate, targetBand, weeklyHours }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlan(data.plan);
      }
    } finally {
      setSaving(false);
    }
  }

  if (plan) {
    return (
      <div className="relative rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {plan.daysRemaining} days until your IELTS exam (Target Band{" "}
                {(plan.targetBand / 10).toFixed(1)})
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {plan.tierReason}
              </p>
            </div>
          </div>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            View {plan.recommendedTier.toUpperCase()} Plan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl border border-amber-200 bg-amber-50/90 p-4 shadow-md dark:border-amber-900/60 dark:bg-amber-950/40">
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss test date banner"
        className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-amber-100 hover:text-slate-600 dark:hover:bg-amber-900/40"
      >
        <X className="h-4 w-4" />
      </button>
      <form
        onSubmit={handleSave}
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            When is your official IELTS test date?
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Get a personalized weekly study schedule and plan recommendation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            required
            value={testDate}
            onChange={(e) => setTestDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <select
            value={targetBand}
            onChange={(e) => setTargetBand(Number(e.target.value))}
            aria-label="Target Band"
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value={65}>Band 6.5</option>
            <option value={70}>Band 7.0</option>
            <option value={75}>Band 7.5</option>
            <option value={80}>Band 8.0</option>
            <option value={85}>Band 8.5</option>
          </select>
          <select
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(Number(e.target.value))}
            aria-label="Weekly Hours"
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value={3}>3 hrs/wk</option>
            <option value={6}>6 hrs/wk</option>
            <option value={10}>10 hrs/wk</option>
            <option value={15}>15 hrs/wk</option>
          </select>
          <button
            type="submit"
            disabled={saving || !testDate}
            className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-700"
          >
            {saving ? "Saving..." : "Build My Plan"}
          </button>
        </div>
      </form>
    </div>
  );
}

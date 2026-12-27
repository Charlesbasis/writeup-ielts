"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import type { EvaluateWritingResponse } from "@/lib/api";

interface EvaluationModalProps {
  result: EvaluateWritingResponse;
  onClose: () => void;
  isPaid?: boolean;
}

export function EvaluationModal({
  result,
  onClose,
  isPaid = false,
}: EvaluationModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeCriterion = result.criteria[activeIndex];
  const visibleStrengths = isPaid
    ? (result.strengths ?? [])
    : (result.strengths ?? []).slice(0, 2);
  const visibleFixes = isPaid
    ? result.grammarFixes ?? []
    : (result.grammarFixes ?? []).slice(0, 1);
  const lockedFixCount = Math.max(
    0,
    (result.grammarFixes?.length ?? 0) - visibleFixes.length
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="IELTS Writing Evaluation"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-slate-200 bg-white shadow-2xl">
        {/* Top celebratory banner */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-5 text-white">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-white/40 bg-white/15 shadow-inner">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/90">
                Band
              </span>
              <span className="text-2xl font-black leading-none">
                {result.overallBand.toFixed(1)}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5" />
                <h2 className="text-lg font-extrabold tracking-tight">
                  IELTS-Aligned Feedback
                </h2>
              </div>
              <p className="mt-1 text-sm font-medium text-white/95">
                {result.bandSummary}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close evaluation"
            className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {result.isOffTopic && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Off-topic detected: this response does not appear to directly address the prompt. Task Achievement/Response is capped at Band 1–3.
              </span>
            </div>
          )}

          {result.isFallback && (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-800"
            >
              AI busy—showing instant structural check
            </div>
          )}

          {/* Quick stats row */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <span className="font-bold text-slate-700">
              Words: <span className="text-slate-900">{result.wordCount}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" />+{result.xpEarned} XP Earned
            </span>
          </div>

          {/* 4 IELTS-Aligned Criteria Tabs */}
          {result.criteria.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                4 Official IELTS Criteria
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {result.criteria.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.criterion}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`rounded-2xl border-2 px-3 py-2.5 text-left transition ${
                        isActive
                          ? "border-emerald-500 bg-emerald-50 shadow-xs"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-500 line-clamp-2">
                        {item.label}
                      </div>
                      <div className="mt-0.5 text-lg font-black text-slate-900">
                        {item.band.toFixed(1)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeCriterion && (
                <div className="mt-3 space-y-3 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900">
                      {activeCriterion.label}
                    </h3>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                      Band {activeCriterion.band.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-700">
                    {activeCriterion.descriptorSummary}
                  </p>

                  {visibleStrengths.length > 0 && (
                    <div className="rounded-xl bg-emerald-50 p-3">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> Top Strengths
                      </p>
                      <ul className="list-disc space-y-1 pl-5 text-xs font-medium text-emerald-900">
                        {visibleStrengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {isPaid ? (
                    <>
                      {activeCriterion.mistakes.length > 0 && (
                        <div className="rounded-xl bg-rose-50 p-3">
                          <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase text-rose-700">
                            <AlertTriangle className="h-4 w-4" /> Mistakes & Gaps
                          </p>
                          <ul className="list-disc space-y-1 pl-5 text-xs font-medium text-rose-900">
                            {activeCriterion.mistakes.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase text-amber-800">
                          <ArrowUpRight className="h-4 w-4" /> How to Reach Next Band
                        </p>
                        <p className="text-xs font-semibold text-amber-950">
                          {activeCriterion.nextBandTip}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
                      <div className="select-none blur-sm">
                        <p className="text-xs font-bold text-rose-700">
                          Mistakes & Gaps: Detailed paragraph-level feedback locked.
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          Next Band Tip: Unlock actionable rewrite steps tailored to your essay.
                        </p>
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center bg-white/55">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white shadow">
                          <Lock className="h-3 w-3" /> Unlock full breakdown
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Grammar Fixes */}
          {visibleFixes.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {isPaid ? "Specific Grammar Corrections" : "1 Free Inline Grammar Fix"}
              </p>
              <div className="space-y-2">
                {visibleFixes.map((fix, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <p className="font-semibold text-rose-600 line-through">
                      {fix.original}
                    </p>
                    <p className="mt-0.5 font-bold text-emerald-700">
                      → {fix.suggestion}
                    </p>
                    <p className="mt-1 text-slate-600">{fix.reason}</p>
                  </div>
                ))}

                {!isPaid && lockedFixCount > 0 && (
                  <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="select-none blur-sm">
                      <p className="font-semibold text-rose-600 line-through">
                        Additional inline grammar & lexical fixes hidden
                      </p>
                      <p className="mt-0.5 font-bold text-emerald-700">
                        Upgrade to see every line-by-line correction
                      </p>
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center bg-white/55">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
                        <Lock className="h-3 w-3" /> +{lockedFixCount} more fixes locked
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Band 8.0 Rewrite Section */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              Band 8.0 Rewrite of Your Essay
            </p>
            {isPaid && result.band8Rewrite ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
                {result.band8Rewrite}
              </p>
            ) : (
              <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-white p-4">
                <p className="select-none text-sm leading-relaxed text-slate-600 blur-sm">
                  While some argue that traditional methods remain effective, a balanced evaluation demonstrates that targeted feedback paired with structured revision yields substantially stronger academic outcomes prior to examination day.
                </p>
                <div className="absolute inset-0 flex items-center justify-center bg-white/40">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow">
                    <Lock className="h-3.5 w-3.5" /> Side-by-side Band 8.0 rewrite locked
                  </span>
                </div>
              </div>
            )}
          </div>

          {isPaid ? (
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-2xl border-b-4 border-emerald-700 bg-emerald-600 py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition active:translate-y-0.5 active:border-b-0"
            >
              Continue Writing
            </button>
          ) : (
            <div className="space-y-2">
              <Link
                href="/pricing"
                className="flex w-full items-center justify-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-600 py-3.5 text-center text-sm font-extrabold tracking-wide text-white transition hover:bg-emerald-500 active:translate-y-0.5 active:border-b-0"
              >
                Unlock My Band 8.0 Rewrite & Full Fixes →
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 text-xs font-semibold text-slate-500 transition hover:text-slate-700"
              >
                Close report
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

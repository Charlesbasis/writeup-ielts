"use client";

import { useState } from "react";
import { Award, CheckCircle2, AlertTriangle, ArrowUpRight, Sparkles, X } from "lucide-react";
import type { EvaluateWritingResponse } from "@/lib/api";

interface EvaluationModalProps {
  result: EvaluateWritingResponse;
  onClose: () => void;
}

export function EvaluationModal({ result, onClose }: EvaluationModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeCriterion = result.criteria[activeIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="IELTS Writing Evaluation"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-slate-200 bg-white shadow-2xl">
        {/* Top Duolingo-style celebratory banner */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-[#58CC02] to-[#46A302] px-6 py-5 text-white">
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
                  Official IELTS Feedback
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

          {/* 4 Official IELTS Criteria Tabs */}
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
                          ? "border-[#1CB0F6] bg-sky-50 shadow-xs"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-500 line-clamp-1">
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
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-extrabold text-sky-800">
                      Band {activeCriterion.band.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-700">
                    {activeCriterion.descriptorSummary}
                  </p>

                  {activeCriterion.strengths.length > 0 && (
                    <div className="rounded-xl bg-emerald-50 p-3">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> Strengths
                      </p>
                      <ul className="list-disc space-y-1 pl-5 text-xs font-medium text-emerald-900">
                        {activeCriterion.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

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
                </div>
              )}
            </div>
          )}

          {/* Grammar Fixes if any */}
          {(result.grammarFixes?.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Specific Grammar Corrections
              </p>
              <div className="space-y-2">
                {result.grammarFixes.map((fix, idx) => (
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
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl border-b-4 border-[#46A302] bg-[#58CC02] py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition active:translate-y-0.5 active:border-b-0"
          >
            Continue Writing
          </button>
        </div>
      </div>
    </div>
  );
}

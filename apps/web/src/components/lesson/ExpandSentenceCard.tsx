"use client";

import type { ExpandSentenceExercise } from "@/types/learning";

interface ExpandSentenceCardProps {
  exercise: ExpandSentenceExercise;
  value: string;
  isSubmitted: boolean;
  onChange: (text: string) => void;
}

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}

export function ExpandSentenceCard({
  exercise,
  value,
  isSubmitted,
  onChange,
}: ExpandSentenceCardProps) {
  const wordCount = countWords(value);
  const meetsMin = wordCount >= exercise.minWords;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700">
          Expand the Sentence
        </span>
        <h2 className="text-xl font-extrabold text-slate-900">
          {exercise.prompt}
        </h2>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Base Sentence
        </p>
        <p className="mt-1 text-base font-bold text-slate-800">
          {exercise.baseSentence}
        </p>
      </div>

      <div className="space-y-2">
        <textarea
          rows={4}
          disabled={isSubmitted}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Rewrite and expand the sentence here..."
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          className="w-full rounded-2xl border-2 border-slate-200 bg-white p-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
        />

        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-500">{exercise.guidingHint}</span>
          <span
            className={meetsMin ? "text-emerald-600" : "text-amber-600"}
          >
            {wordCount} / {exercise.minWords}+ words
          </span>
        </div>
      </div>
    </div>
  );
}

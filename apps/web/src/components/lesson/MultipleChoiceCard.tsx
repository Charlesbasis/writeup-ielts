"use client";

import type { MultipleChoiceExercise } from "@/types/learning";

interface MultipleChoiceCardProps {
  exercise: MultipleChoiceExercise;
  selectedIndex: number | null;
  isSubmitted: boolean;
  onSelect: (index: number) => void;
}

export function MultipleChoiceCard({
  exercise,
  selectedIndex,
  isSubmitted,
  onSelect,
}: MultipleChoiceCardProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700">
          Multiple Choice
        </span>
        <h2 className="text-xl font-extrabold text-slate-900">
          {exercise.prompt}
        </h2>
      </div>

      <div className="space-y-3">
        {exercise.options.map((option, idx) => {
          const isSelected = selectedIndex === idx;
          const isCorrectOption = idx === exercise.correctIndex;

          let cardStyle =
            "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50";

          if (isSubmitted) {
            if (isCorrectOption) {
              cardStyle =
                "border-emerald-500 bg-emerald-50 text-emerald-900";
            } else if (isSelected && !isCorrectOption) {
              cardStyle = "border-rose-400 bg-rose-50 text-rose-900";
            } else {
              cardStyle = "border-slate-200 bg-white text-slate-400 opacity-70";
            }
          } else if (isSelected) {
            cardStyle =
              "border-sky-500 bg-sky-50 text-sky-900 ring-2 ring-sky-200";
          }

          return (
            <button
              key={option}
              type="button"
              disabled={isSubmitted}
              onClick={() => onSelect(idx)}
              className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left text-base font-semibold transition-all ${cardStyle}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/20 text-xs font-bold">
                {idx + 1}
              </span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

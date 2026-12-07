"use client";

import type { TapToBuildExercise } from "@/types/learning";

interface TapToBuildCardProps {
  exercise: TapToBuildExercise;
  selectedIndices: number[];
  isSubmitted: boolean;
  onToggleTile: (tileIndex: number) => void;
}

export function TapToBuildCard({
  exercise,
  selectedIndices,
  isSubmitted,
  onToggleTile,
}: TapToBuildCardProps) {
  const selectedSet = new Set(selectedIndices);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <span className="inline-block rounded-full bg-sky-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-700">
          Tap to Build
        </span>
        <h2 className="text-xl font-extrabold text-slate-900">
          {exercise.prompt}
        </h2>
      </div>

      {/* Answer Tray */}
      <div className="min-h-24 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-4">
        {selectedIndices.length === 0 ? (
          <p className="text-sm font-medium text-slate-400">
            Tap word tiles below to build your sentence...
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {selectedIndices.map((tileIdx) => (
              <button
                key={`placed-${tileIdx}`}
                type="button"
                disabled={isSubmitted}
                onClick={() => onToggleTile(tileIdx)}
                className="rounded-xl border-2 border-sky-400 border-b-4 bg-sky-50 px-3.5 py-2 text-sm font-bold text-sky-900 transition-transform active:translate-y-0.5 disabled:cursor-default"
              >
                {exercise.tiles[tileIdx]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Word Bank */}
      <div className="flex flex-wrap justify-center gap-2.5 pt-2">
        {exercise.tiles.map((tile, idx) => {
          const isUsed = selectedSet.has(idx);
          return (
            <button
              key={`bank-${idx}`}
              type="button"
              disabled={isSubmitted || isUsed}
              onClick={() => onToggleTile(idx)}
              className={`rounded-xl border-2 border-b-4 px-3.5 py-2 text-sm font-bold transition-all ${
                isUsed
                  ? "border-slate-200 bg-slate-100 text-transparent select-none"
                  : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 active:translate-y-0.5"
              }`}
            >
              {tile}
            </button>
          );
        })}
      </div>
    </div>
  );
}

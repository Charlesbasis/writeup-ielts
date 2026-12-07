"use client";

import { Flame, Heart, Star } from "lucide-react";

interface StatusBarProps {
  streak: number;
  xp: number;
  hearts: number;
}

export function StatusBar({ streak, xp, hearts }: StatusBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <span className="text-lg font-extrabold tracking-tight text-emerald-600 md:hidden">
          WriteUp IELTS
        </span>
        <div className="hidden text-sm font-semibold text-slate-500 md:block">
          IELTS Writing Path
        </div>

        <div className="flex items-center gap-4">
          <div
            className="flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-orange-600"
            title="Day Streak"
          >
            <Flame className="h-4 w-4 fill-orange-500 text-orange-500" />
            <span>{streak}</span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-600"
            title="XP Points"
          >
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
            <span>{xp}</span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-sm font-bold text-rose-600"
            title="Hearts"
          >
            <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
            <span>{hearts}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

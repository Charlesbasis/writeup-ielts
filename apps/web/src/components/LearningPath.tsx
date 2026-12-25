"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Lock, Play } from "lucide-react";
import { ALL_LESSONS, CURRICULUM_UNITS } from "@/data/curriculum";
import { useUserProgress } from "@/hooks/useUserProgress";
import { fetchServerHearts } from "@/lib/sync";
import type { Unit } from "@/types/learning";

const UNIT_STYLES: Record<
  Unit["accentColor"],
  { banner: string; badge: string; ring: string }
> = {
  emerald: {
    banner: "bg-emerald-500 text-white",
    badge: "bg-emerald-600/30 text-white",
    ring: "ring-emerald-200",
  },
  sky: {
    banner: "bg-sky-500 text-white",
    badge: "bg-sky-600/30 text-white",
    ring: "ring-sky-200",
  },
  amber: {
    banner: "bg-amber-500 text-white",
    badge: "bg-amber-600/30 text-white",
    ring: "ring-amber-200",
  },
};

const NODE_OFFSETS = ["translate-x-0", "translate-x-8", "-translate-x-8"];

export function LearningPath() {
  const { progress } = useUserProgress();
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    let active = true;
    fetchServerHearts().then((state) => {
      if (active && state) {
        setIsPro(Boolean(state.isPro));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const completedSet = new Set(progress.completedLessonIds);
  const firstIncompleteLesson = ALL_LESSONS.find(
    (lesson) => !completedSet.has(lesson.id)
  );
  const currentLessonId = firstIncompleteLesson?.id ?? null;

  return (
    <div className="space-y-10 pb-8">
      {CURRICULUM_UNITS.map((unit) => {
        const style = UNIT_STYLES[unit.accentColor];

        return (
          <section key={unit.id} className="space-y-6">
            {/* Unit Banner */}
            <div className={`rounded-2xl p-5 shadow-sm ${style.banner}`}>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wider ${style.badge}`}
                >
                  Unit {unit.order}
                </span>
                <span className="text-xs font-semibold opacity-90">
                  {
                    unit.lessons.filter((l) => completedSet.has(l.id)).length
                  }{" "}
                  / {unit.lessons.length} completed
                </span>
              </div>
              <h2 className="mt-2 text-lg font-extrabold">{unit.title}</h2>
              <p className="mt-0.5 text-sm opacity-90">{unit.subtitle}</p>
            </div>

            {/* Winding Vertical Lesson Nodes */}
            <div className="flex flex-col items-center gap-6 py-2">
              {unit.lessons.map((lesson, idx) => {
                const isCompleted = completedSet.has(lesson.id);
                const isCurrent = lesson.id === currentLessonId;
                const isUnlocked = isPro || isCompleted || isCurrent;
                const offsetClass = NODE_OFFSETS[idx % NODE_OFFSETS.length];

                return (
                  <div
                    key={lesson.id}
                    className={`flex flex-col items-center ${offsetClass}`}
                  >
                    {isUnlocked ? (
                      <Link
                        href={`/lesson/${lesson.id}`}
                        className={`group relative flex h-20 w-20 items-center justify-center rounded-full border-b-4 transition-transform active:translate-y-0.5 ${
                          isCompleted
                            ? "border-emerald-700 bg-emerald-500 text-white shadow-md hover:bg-emerald-600"
                            : `border-emerald-700 bg-emerald-500 text-white shadow-lg ring-8 ${style.ring} hover:scale-105`
                        }`}
                        aria-label={lesson.title}
                      >
                        {isCompleted ? (
                          <Check className="h-8 w-8 stroke-[3]" />
                        ) : (
                          <Play className="h-8 w-8 fill-white pl-0.5" />
                        )}

                        {isCurrent && (
                          <span className="absolute -top-8 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-white shadow">
                            START
                          </span>
                        )}
                      </Link>
                    ) : (
                      <div
                        className="flex h-20 w-20 cursor-not-allowed items-center justify-center rounded-full border-b-4 border-slate-300 bg-slate-200 text-slate-400"
                        aria-label={`${lesson.title} (Locked)`}
                      >
                        <Lock className="h-7 w-7" />
                      </div>
                    )}

                    <div className="mt-2 max-w-[180px] text-center">
                      <p
                        className={`text-sm font-bold ${
                          isUnlocked ? "text-slate-800" : "text-slate-400"
                        }`}
                      >
                        {lesson.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        +{lesson.xpReward} XP
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

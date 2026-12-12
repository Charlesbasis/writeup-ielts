"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Heart,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useUserProgress } from "@/hooks/useUserProgress";

interface BadgeDef {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function ProgressPage() {
  const { progress, refillHearts } = useUserProgress();
  const [selectedBadge, setSelectedBadge] = useState<BadgeDef | null>(null);

  const level = Math.floor(progress.xp / 100) + 1;
  const xpIntoLevel = progress.xp % 100;
  const dailyGoalXp = 50;
  const dailyPercent = Math.min(100, Math.round((xpIntoLevel / dailyGoalXp) * 100));

  const leagueName =
    level >= 10 ? "Diamond League" : level >= 5 ? "Gold League" : "Bronze League";

  const badges: BadgeDef[] = [
    {
      id: "first-lesson",
      title: "First Step",
      description: "Complete your first IELTS writing lesson.",
      unlocked: progress.completedLessonIds.length >= 1,
      progressText: `${Math.min(1, progress.completedLessonIds.length)} / 1 lessons`,
    },
    {
      id: "streak-3",
      title: "On Fire",
      description: "Maintain a 3-day writing streak.",
      unlocked: progress.streak >= 3,
      progressText: `${Math.min(3, progress.streak)} / 3 days`,
    },
    {
      id: "xp-100",
      title: "Century Club",
      description: "Earn 100 total XP across lessons and practice.",
      unlocked: progress.xp >= 100,
      progressText: `${Math.min(100, progress.xp)} / 100 XP`,
    },
    {
      id: "scholar-5",
      title: "Band Climber",
      description: "Complete 5 IELTS writing lessons.",
      unlocked: progress.completedLessonIds.length >= 5,
      progressText: `${Math.min(5, progress.completedLessonIds.length)} / 5 lessons`,
    },
  ];

  const activeDaysCount = Math.min(7, progress.streak);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Hero: League & Level Progress */}
        <section className="rounded-3xl border-2 border-[#58CC02]/30 bg-gradient-to-br from-[#58CC02] to-[#46A302] p-6 text-white shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
                <Trophy className="h-3.5 w-3.5" /> {leagueName}
              </span>
              <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                Level {level} Writer
              </h1>
              <p className="mt-1 text-sm font-medium text-white/90">
                {100 - xpIntoLevel} XP to reach Level {level + 1}
              </p>
            </div>

            <Link
              href="/writing-practice"
              className="rounded-2xl border-b-4 border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-[#46A302] transition hover:bg-slate-50 active:translate-y-0.5 active:border-b-0"
            >
              Practice Now
            </Link>
          </div>

          <div className="mt-5">
            <div className="h-4 w-full overflow-hidden rounded-full bg-black/20">
              <div
                className="h-full rounded-full bg-amber-300 transition-all duration-500"
                style={{ width: `${Math.max(8, xpIntoLevel)}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-xs font-bold text-white/85">
              <span>{xpIntoLevel} XP</span>
              <span>100 XP</span>
            </div>
          </div>
        </section>

        {/* Daily Goal Ring + 7-Day Streak Calendar */}
        <div className="grid gap-4 md:grid-cols-2">
          <section className="flex items-center gap-5 rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xs">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="10"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#1CB0F6"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={264}
                  strokeDashoffset={264 - (264 * dailyPercent) / 100}
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <Target className="h-4 w-4 text-[#1CB0F6]" />
                <span className="text-sm font-black text-slate-900">
                  {dailyPercent}%
                </span>
              </div>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Daily XP Goal
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {xpIntoLevel} / {dailyGoalXp} XP toward today&apos;s target
              </p>
              <Link
                href="/learn"
                className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#1CB0F6] hover:underline"
              >
                <Zap className="h-3.5 w-3.5" /> Earn quick XP in Learn
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Flame className="h-5 w-5 text-orange-500" />
                {progress.streak}-Day Streak
              </h2>
              <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-extrabold text-orange-700">
                This Week
              </span>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-2">
              {WEEK_DAYS.map((day, idx) => {
                const active = idx < activeDaysCount;
                return (
                  <div key={day} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-extrabold ${
                        active
                          ? "border-orange-500 bg-orange-500 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      {active ? "✓" : day[0]}
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">
                      {day}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Tactile Stat Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border-2 border-b-4 border-amber-200 bg-amber-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-amber-700">
              <Sparkles className="h-4 w-4" /> Total XP
            </div>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {progress.xp}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-b-4 border-orange-200 bg-orange-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-orange-700">
              <Flame className="h-4 w-4" /> Streak
            </div>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {progress.streak}d
            </p>
          </div>

          <div className="rounded-2xl border-2 border-b-4 border-rose-200 bg-rose-50/60 p-4">
            <div className="flex items-center justify-between gap-1.5 text-xs font-extrabold uppercase text-rose-700">
              <span className="flex items-center gap-1.5">
                <Heart className="h-4 w-4" /> Hearts
              </span>
              {progress.hearts < 5 && (
                <button
                  type="button"
                  onClick={refillHearts}
                  className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white hover:bg-rose-700"
                >
                  Refill
                </button>
              )}
            </div>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {progress.hearts}
              <span className="text-sm font-bold text-slate-500">/5</span>
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">
              Lesson lives
            </p>
          </div>

          <div className="rounded-2xl border-2 border-b-4 border-emerald-200 bg-emerald-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-700">
              <BookOpen className="h-4 w-4" /> Lessons
            </div>
            <p className="mt-1.5 text-2xl font-black text-slate-900">
              {progress.completedLessonIds.length}
            </p>
          </div>
        </div>

        {/* Interactive Achievement Badges */}
        <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Award className="h-5 w-5 text-[#CE82FF]" />
              Achievements
            </h2>
            <span className="text-xs font-bold text-slate-500">
              Click a badge to inspect
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {badges.map((badge) => (
              <button
                key={badge.id}
                type="button"
                onClick={() => setSelectedBadge(badge)}
                className={`rounded-2xl border-2 border-b-4 p-4 text-left transition active:translate-y-0.5 ${
                  badge.unlocked
                    ? "border-emerald-300 bg-emerald-50 hover:bg-emerald-100/70"
                    : "border-slate-200 bg-slate-50 opacity-75 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between">
                  <CheckCircle2
                    className={`h-6 w-6 ${
                      badge.unlocked ? "text-emerald-600" : "text-slate-300"
                    }`}
                  />
                  <span className="text-[11px] font-extrabold text-slate-500">
                    {badge.progressText}
                  </span>
                </div>
                <p className="mt-2 font-extrabold text-slate-900">
                  {badge.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                  {badge.description}
                </p>
              </button>
            ))}
          </div>

          {selectedBadge && (
            <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs">
              <div>
                <span className="font-extrabold text-sky-900">
                  {selectedBadge.title}:{" "}
                </span>
                <span className="font-medium text-sky-800">
                  {selectedBadge.description} ({selectedBadge.progressText})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                className="font-extrabold text-sky-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

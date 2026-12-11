"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { authClient } from "@/lib/auth-client";
import { useUserProgress } from "@/hooks/useUserProgress";
import { Flame, Heart, Trophy, CheckCircle2, Calendar, LogIn } from "lucide-react";

export default function ProgressPage() {
  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const { progress, isHydrated } = useUserProgress();

  const isLoading = isSessionPending || !isHydrated;

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Your Progress</h1>
          <p className="text-sm text-slate-600">
            Track your IELTS writing milestones, daily streak, and completed lessons.
          </p>
        </header>

        {isLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Loading your progress...
          </div>
        ) : !session?.user ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-amber-900">
                Sign in to view your synced progress
              </h2>
              <p className="text-sm text-amber-800">
                Create an account or sign in to save your XP, streak, hearts, and completed lessons across devices.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 transition-colors"
            >
              <LogIn className="h-4 w-4" />
              Sign In / Create Account
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Signed in as
                </p>
                <p className="text-lg font-semibold text-slate-900">
                  {session.user.name || session.user.email}
                </p>
                {session.user.name && (
                  <p className="text-sm text-slate-500">{session.user.email}</p>
                )}
              </div>
              {progress.lastActiveDate && (
                <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>Last active: {progress.lastActiveDate}</span>
                </div>
              )}
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <span>Total XP</span>
                </div>
                <p className="text-2xl font-bold text-slate-900">{progress.xp}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
                  <Flame className="h-4 w-4 text-orange-500" />
                  <span>Day Streak</span>
                </div>
                <p className="text-2xl font-bold text-slate-900">{progress.streak}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
                  <Heart className="h-4 w-4 text-rose-500" />
                  <span>Hearts</span>
                </div>
                <p className="text-2xl font-bold text-slate-900">{progress.hearts}</p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Completed Lessons ({progress.completedLessonIds.length})
                  </h2>
                </div>
                <Link
                  href="/learn"
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Continue Learning →
                </Link>
              </div>

              {progress.completedLessonIds.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No lessons completed yet. Head over to Learn to start your first lesson.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {progress.completedLessonIds.map((lessonId) => (
                    <li
                      key={lessonId}
                      className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span className="truncate">{lessonId}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}

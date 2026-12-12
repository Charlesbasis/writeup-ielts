"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flame, Heart, LogOut, Star, User } from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface StatusBarProps {
  streak: number;
  xp: number;
  hearts: number;
}

export function StatusBar({ streak, xp, hearts }: StatusBarProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  async function handleSignOut() {
    setMenuOpen(false);
    await authClient.signOut();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-3 sm:px-4">
        <span className="truncate text-base font-extrabold tracking-tight text-emerald-600 sm:text-lg md:hidden">
          WriteUp IELTS
        </span>
        <div className="hidden text-sm font-semibold text-slate-500 md:block">
          IELTS Writing Path
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div
            className="flex items-center gap-1 rounded-full bg-orange-50 px-2 py-1 text-xs font-bold text-orange-600 sm:gap-1.5 sm:px-3 sm:text-sm"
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

          {session?.user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
                aria-label="User menu"
                aria-expanded={menuOpen}
              >
                {session.user.name ? (
                  session.user.name.charAt(0).toUpperCase()
                ) : (
                  <User className="h-4 w-4" />
                )}
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {session.user.name || "Account"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {session.user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

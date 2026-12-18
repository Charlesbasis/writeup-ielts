"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BookOpen, Loader2, PenTool } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBar } from "@/components/StatusBar";
import { useUserProgress } from "@/hooks/useUserProgress";
import { authClient } from "@/lib/auth-client";

const NAV_ITEMS = [
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/writing-practice", label: "Writing Practice", icon: PenTool },
  { href: "/progress", label: "Progress", icon: BarChart3 },
] as const;

interface AppShellProps {
  children: ReactNode;
}

const AUTH_ROUTES = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
]);

const PUBLIC_APP_ROUTES = new Set([
  "/pricing",
  "/writing-practice",
  "/challenge",
]);

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const { progress } = useUserProgress();
  const [mounted, setMounted] = useState(false);
  const isAuthRoute = AUTH_ROUTES.has(pathname);
  const isPublicRoute = isAuthRoute || PUBLIC_APP_ROUTES.has(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isPublicRoute && !isPending && !session) {
      const target = pathname || "/learn";
      router.replace(`/login?callbackUrl=${encodeURIComponent(target)}`);
    }
  }, [isPublicRoute, isPending, session, pathname, router]);

  if (!isPublicRoute && (!mounted || isPending || !session)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white px-4 py-6 md:flex">
        <Link
          href="/learn"
          className="mb-8 px-3 text-xl font-extrabold tracking-tight text-emerald-600"
        >
          WriteUp IELTS
        </Link>

        <nav className="flex flex-col gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition-colors ${
                  isActive
                    ? "border-2 border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col pb-20 md:pl-60 md:pb-8">
        <StatusBar
          streak={progress.streak}
          xp={progress.xp}
          hearts={progress.hearts}
        />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white md:hidden">
        <div className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                  isActive
                    ? "text-emerald-600"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

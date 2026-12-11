import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Cookie Policy — WriteUp IELTS",
  description: "How WriteUp IELTS uses cookies and local storage.",
};

export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-slate-950 px-6 py-16 text-slate-200">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <h1 className="mt-6 text-3xl font-bold tracking-tight text-white">
          Cookie Policy
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Last updated: December 11, 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
          <section>
            <h2 className="text-lg font-semibold text-white">
              1. Essential Cookies
            </h2>
            <p className="mt-2">
              WriteUp IELTS uses strictly necessary session cookies to keep you
              signed in and protect your account against unauthorized requests.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              2. Local Storage &amp; Offline Support
            </h2>
            <p className="mt-2">
              We use browser local storage and service worker caching to
              preserve your draft state, preferences, and fast offline-ready
              navigation.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              3. Managing Cookies
            </h2>
            <p className="mt-2">
              You can clear or block cookies through your browser settings,
              though disabling essential session cookies will prevent you from
              signing in.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

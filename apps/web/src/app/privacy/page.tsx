import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — WriteUp IELTS",
  description: "How WriteUp IELTS collects, uses, and protects your data.",
};

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Last updated: December 11, 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
          <section>
            <h2 className="text-lg font-semibold text-white">
              1. Information We Collect
            </h2>
            <p className="mt-2">
              We collect account details you provide (such as name and email
              address), your submitted practice essays, AI evaluation results,
              and learning progress metrics (XP, streaks, and completed
              lessons).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              2. How We Use Your Information
            </h2>
            <p className="mt-2">
              Your data is used to authenticate your account, deliver
              personalized IELTS writing feedback, track your band-score
              progress, and maintain platform security.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              3. Data Retention &amp; Security
            </h2>
            <p className="mt-2">
              We apply industry-standard safeguards to protect your account and
              essays. You may request deletion of your account data at any time
              from your account settings.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              4. Third-Party Services
            </h2>
            <p className="mt-2">
              Essay evaluations may be processed by AI inference providers
              strictly to generate feedback for your submissions. We do not sell
              your personal data.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

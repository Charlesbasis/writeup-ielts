import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms and Conditions — WriteUp IELTS",
  description: "Terms and Conditions for using WriteUp IELTS.",
};

export default function TermsPage() {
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
          Terms and Conditions
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Last updated: December 11, 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
          <section>
            <h2 className="text-lg font-semibold text-white">
              1. Acceptance of Terms
            </h2>
            <p className="mt-2">
              By creating an account or accessing WriteUp IELTS, you agree to be
              bound by these Terms and Conditions and our Privacy Policy. If you
              do not agree, please do not use the service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              2. Account Registration
            </h2>
            <p className="mt-2">
              Access to learning paths, writing practice, and progress tracking
              requires a registered account. You are responsible for maintaining
              the confidentiality of your credentials and all activity under
              your account.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              3. Educational Purpose &amp; AI Feedback
            </h2>
            <p className="mt-2">
              WriteUp IELTS provides AI-assisted band-score estimates and
              writing feedback for educational practice. Scores are indicative
              estimates and are not affiliated with or endorsed by official
              IELTS test partners (British Council, IDP, or Cambridge).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              4. Acceptable Use
            </h2>
            <p className="mt-2">
              You agree not to misuse the platform, attempt unauthorized access,
              automate bulk scraping, or submit unlawful or abusive content.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white">
              5. Changes to Terms
            </h2>
            <p className="mt-2">
              We may update these terms periodically. Continued use of the
              platform after updates constitutes acceptance of the revised
              terms.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

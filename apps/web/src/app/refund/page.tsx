import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Refund Policy — WriteUp IELTS",
  description: "Refund and cancellation policy for WriteUp IELTS paid plans.",
};

export default function RefundPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-200">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <h1 className="text-3xl font-bold tracking-tight text-white">
          Refund Policy
        </h1>
        <p className="text-sm text-slate-400">
          Last updated: {new Date().toISOString().slice(0, 10)}
        </p>

        <section className="space-y-4 text-sm leading-relaxed text-slate-300">
          <p>
            WriteUp IELTS provides instant AI writing evaluations and study
            tools. Because evaluation credits incur immediate compute costs,
            refunds are <strong className="text-white">not available</strong>{" "}
            once any paid evaluation quota has been used during the billing
            period.
          </p>
          <p>
            If you purchased a paid plan (Exam Pass or Pro) by mistake and have{" "}
            <strong className="text-white">not</strong> used any paid AI
            evaluations, you may request a refund within 7 days of purchase by
            contacting us.
          </p>
          <p>
            Recurring Pro subscriptions can be canceled anytime from your{" "}
            <Link href="/account" className="text-emerald-400 hover:underline">
              Account page
            </Link>{" "}
            to prevent future renewals.
          </p>
          <p>
            For refund requests or billing questions, email{" "}
            <a
              href="mailto:support@writeupband.com"
              className="text-emerald-400 hover:underline"
            >
              support@writeupband.com
            </a>{" "}
            with your account email and receipt details.
          </p>
        </section>
      </div>
    </main>
  );
}

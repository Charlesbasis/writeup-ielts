import type { Metadata } from "next";
import Link from "next/link";
import { TestDateBanner } from "@/components/TestDateBanner";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  PenTool,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";

export const metadata: Metadata = {
  title: "WriteUp IELTS — AI-Powered IELTS Writing Mastery",
  description:
    "Master IELTS Academic & General Writing with instant AI band-score evaluation across all 4 official criteria, structured learning paths, and adaptive daily practice.",
};

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Diagnose & Plan",
    description:
      "Start with a structured path tailored to Academic or General Training, targeting your weak criteria first.",
    icon: Target,
  },
  {
    step: "02",
    title: "Write & Submit",
    description:
      "Draft Task 1 reports or Task 2 essays in a distraction-free editor with real-time word count and timing.",
    icon: PenTool,
  },
  {
    step: "03",
    title: "Review & Improve",
    description:
      "Receive instant Band 1–9 scoring, line-by-line grammar fixes, and Band 8+ vocabulary upgrades.",
    icon: Sparkles,
  },
];

const CRITERIA = [
  {
    name: "Task Achievement / Response",
    band: "TR",
    detail:
      "Checks whether you answered every part of the prompt with a clear position, relevant ideas, and well-supported examples.",
  },
  {
    name: "Coherence & Cohesion",
    band: "CC",
    detail:
      "Evaluates paragraphing, logical progression, topic sentences, and natural linking without mechanical overuse.",
  },
  {
    name: "Lexical Resource",
    band: "LR",
    detail:
      "Measures vocabulary precision, collocations, academic register, and avoidance of repetitive phrasing.",
  },
  {
    name: "Grammatical Range & Accuracy",
    band: "GRA",
    detail:
      "Analyzes complex sentence variety, clause control, punctuation, and error-free syntactic accuracy.",
  },
];

const FAQS = [
  {
    q: "Do I need an account to use WriteUp IELTS?",
    a: "No — you can paste your essay and submit 1 lifetime free evaluation as a guest. Create a free account to unlock your saved score report, top 2 strengths, and 1 real inline fix.",
  },
  {
    q: "Do you offer plans for IELTS academies or tutors?",
    a: "Yes. Visit our Pricing page or contact us for multi-seat academy and tutor bulk-credit plans.",
  },
  {
    q: "How accurate is the AI Band evaluation?",
    a: "Essays are scored against the four official IELTS public band descriptors (TR, CC, LR, GRA) with actionable feedback per criterion.",
  },
  {
    q: "Does it support both Academic and General Training?",
    a: "Yes. You can practice Task 1 Academic data/process reports, Task 1 General letters, and Task 2 argumentative/discussion essays.",
  },
];

export default function LandingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "WriteUp IELTS",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    description:
      "AI-powered IELTS Writing preparation platform with instant Band 1–9 feedback, structured lessons, and daily streaks.",
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6 sm:py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <PenTool className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              WriteUp <span className="text-emerald-400">IELTS</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
            <a href="#workflow" className="transition hover:text-white">
              How it works
            </a>
            <a href="#criteria" className="transition hover:text-white">
              Band Criteria
            </a>
            <Link href="/pricing" className="transition hover:text-white">
              Pricing
            </Link>
            <a href="#faq" className="transition hover:text-white">
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white sm:px-3.5"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400 sm:px-4"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <TestDateBanner />
      </div>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
              <Award className="h-3.5 w-3.5" />
              Built for Band 7.0 – 9.0 Targets
            </div>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Master IELTS Writing with{" "}
              <span className="text-emerald-400">examiner-grade</span> feedback.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">
              Practice Task 1 and Task 2 under real exam conditions, get instant
              scoring across all four official IELTS criteria, and turn daily
              streaks into measurable band-score gains.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <Link
                href="/signup"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 sm:w-auto"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/writing-practice"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-base font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-900 sm:w-auto"
              >
                Try free evaluation
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-400">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                4-criteria Band breakdown
              </span>
              <span className="inline-flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-400" />
                Daily XP &amp; streak tracking
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-sky-400" />
                Private &amp; saved progress
              </span>
            </div>
          </div>

          {/* Evaluation Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Sample AI Evaluation
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    Task 2 · Technology &amp; Society
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-500/15 px-3.5 py-2 text-center ring-1 ring-emerald-500/30">
                  <div className="text-xs text-emerald-300">Overall</div>
                  <div className="text-xl font-bold text-emerald-400">7.5</div>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {[
                  { label: "Task Response", score: "7.5", pct: "83%" },
                  { label: "Coherence & Cohesion", score: "8.0", pct: "89%" },
                  { label: "Lexical Resource", score: "7.5", pct: "83%" },
                  { label: "Grammatical Range & Accuracy", score: "7.0", pct: "78%" },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-300">{item.label}</span>
                      <span className="text-emerald-400">{item.score}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: item.pct }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs leading-relaxed text-slate-300">
                <span className="font-semibold text-emerald-400">
                  Actionable tip:
                </span>{" "}
                Replace &ldquo;a lot of people think&rdquo; with &ldquo;a
                growing body of opinion holds&rdquo; to lift Lexical Resource
                toward Band 8.0.
              </div>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section
          id="workflow"
          className="border-t border-slate-900 bg-slate-900/30 py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-white">
                A focused loop built for rapid band-score gains
              </h2>
              <p className="mt-3 text-slate-400">
                Stop guessing what examiners want. Every session follows a
                structured three-step loop.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-xs font-bold tracking-widest text-slate-500">
                        STEP {item.step}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4 Official Criteria */}
        <section id="criteria" className="border-t border-slate-900 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-white">
                  Scored on all 4 official IELTS criteria
                </h2>
                <p className="mt-3 max-w-2xl text-slate-400">
                  Every submission is broken down using the same rubric
                  examiners use on test day.
                </p>
              </div>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <BookOpen className="h-4 w-4" />
                Start your learning path
              </Link>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {CRITERIA.map((c) => (
                <div
                  key={c.band}
                  className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-emerald-400">
                      {c.band}
                    </span>
                    <h3 className="text-base font-semibold text-white">
                      {c.name}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {c.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="border-t border-slate-900 bg-slate-900/30 py-20"
        >
          <div className="mx-auto max-w-4xl px-6">
            <h2 className="text-center text-3xl font-bold tracking-tight text-white">
              Frequently asked questions
            </h2>
            <div className="mt-10 space-y-4">
              {FAQS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
                >
                  <h3 className="text-base font-semibold text-white">
                    {item.q}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-10 text-sm text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <p>© {new Date().getFullYear()} WriteUp IELTS. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/pricing" className="transition hover:text-white">
              Pricing
            </Link>
            <Link href="/refund" className="transition hover:text-white">
              Refund Policy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/cookies" className="transition hover:text-white">
              Cookie Policy
            </Link>
            <a
              href="mailto:support@writeupband.com"
              className="transition hover:text-white"
            >
              support@writeupband.com
            </a>
          </div>
        </div>
        <div className="mx-auto mt-4 max-w-6xl px-6 text-center text-xs text-slate-500 sm:text-left">
          IELTS is a registered trademark of University of Cambridge ESOL, the
          British Council, and IDP Education Australia. WriteUp IELTS is not
          affiliated with, approved, or endorsed by any of these organizations.
        </div>
      </footer>
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { LessonEngine } from "@/components/lesson/LessonEngine";
import { ALL_LESSONS } from "@/data/curriculum";
import { LESSON_EXERCISES } from "@/data/exercises";

interface LessonPageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return ALL_LESSONS.map((lesson) => ({ id: lesson.id }));
}

async function LessonContent({ params }: LessonPageProps) {
  const { id } = await params;
  const lesson = ALL_LESSONS.find((item) => item.id === id);
  const exercises = LESSON_EXERCISES[id];

  if (!lesson || !exercises || exercises.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Lesson not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We couldn&apos;t find that lesson. Return to the learning path to
          continue.
        </p>
        <Link
          href="/learn"
          className="mt-6 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-sm font-extrabold text-white hover:bg-emerald-600"
        >
          Back to Learn
        </Link>
      </div>
    );
  }

  return <LessonEngine lesson={lesson} exercises={exercises} />;
}

export default function LessonPage({ params }: LessonPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-500">
          Loading lesson...
        </div>
      }
    >
      <LessonContent params={params} />
    </Suspense>
  );
}

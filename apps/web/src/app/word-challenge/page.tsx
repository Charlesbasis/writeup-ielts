import { Construction, PenTool } from "lucide-react";
import { AppShell } from "@/components/AppShell";

export default function WordChallengePage() {
  return (
    <AppShell>
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
          <PenTool className="h-7 w-7" />
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
          <Construction className="h-3.5 w-3.5" />
          Under Construction
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">
          Word Challenge
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          Practice expanding short ideas into 100, 150, and 250-word IELTS
          responses with AI-guided feedback. Coming soon!
        </p>
      </div>
    </AppShell>
  );
}

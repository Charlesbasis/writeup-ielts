"use client";

import { useState } from "react";
import { Star, X } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

interface PostPracticeFeedbackModalProps {
  open: boolean;
  onClose: () => void;
  taskType?: "task1" | "task2";
  bandScore?: number;
}

export function PostPracticeFeedbackModal({
  open,
  onClose,
  taskType,
  bandScore,
}: PostPracticeFeedbackModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0 || submitting) return;
    setSubmitting(true);
    try {
      await fetch(`${API_BASE}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          context: "post_practice",
          rating,
          comment: comment.trim() || undefined,
          metadata: {
            taskType: taskType ?? null,
            bandScore: bandScore ?? null,
          },
        }),
      });
      setSubmitted(true);
      setTimeout(() => {
        onClose();
      }, 1200);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-practice-feedback-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close feedback modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>

        {submitted ? (
          <div className="py-6 text-center">
            <p className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
              Thanks for your feedback!
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Your response helps us sharpen IELTS scoring &amp; prompts.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h3
                id="post-practice-feedback-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                How was this practice evaluation?
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Rate the prompt clarity and AI band feedback.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} out of 5`}
                  className="rounded-lg p-1.5 transition hover:scale-110"
                >
                  <Star
                    className={`h-7 w-7 ${
                      star <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300 dark:text-slate-600"
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Optional: what felt accurate or what should we improve?"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Skip
              </button>
              <button
                type="submit"
                disabled={rating === 0 || submitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Submit feedback"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

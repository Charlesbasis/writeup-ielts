"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getPaddle } from "@/lib/paddle";
import { BkashCheckoutPanel } from "@/components/BkashCheckoutPanel";

export default function CheckoutPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const transactionId = params.get("_ptxn");
    if (!transactionId) {
      setError("Missing checkout transaction.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      const paddle = await getPaddle();
      if (cancelled) return;
      if (!paddle) {
        setError("Unable to load Paddle checkout.");
        setLoading(false);
        return;
      }

      paddle.Checkout.open({
        transactionId,
        settings: {
          displayMode: "inline",
          frameTarget: "paddle-inline-checkout",
          frameInitialHeight: 650,
          frameStyle:
            "width: 100%; min-width: 0; background-color: transparent; border: none;",
        },
      });
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 px-0 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto w-full max-w-lg">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        {loading && (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </div>
        ) : (
          <div className="paddle-inline-checkout w-full" />
        )}
        <div className="mt-8">
          <BkashCheckoutPanel />
        </div>
      </div>
    </main>
  );
}

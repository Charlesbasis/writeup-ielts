"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CreditCard, Loader2, Smartphone } from "lucide-react";
import { getPaddle } from "@/lib/paddle";
import { createCheckoutSession } from "@/lib/api";
import { BkashCheckoutPanel } from "@/components/BkashCheckoutPanel";

type PaymentTab = "bkash" | "paddle";

export default function CheckoutPage() {
  const [activeTab, setActiveTab] = useState<PaymentTab>("bkash");
  const [bkashStatus, setBkashStatus] = useState<string | null>(null);
  const [hasPtxn, setHasPtxn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const transactionId = params.get("_ptxn");
    const bkashParam = params.get("bkash");

    if (bkashParam === "failed" || bkashParam === "cancelled") {
      setBkashStatus(bkashParam);
    }

    if (transactionId) {
      setHasPtxn(true);
      setActiveTab("paddle");
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "paddle") return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        let transactionId = params.get("_ptxn");

        if (!transactionId) {
          const { checkoutUrl } = await createCheckoutSession();
          if (cancelled) return;
          transactionId = new URL(
            checkoutUrl,
            window.location.origin
          ).searchParams.get("_ptxn");

          if (!transactionId) {
            window.location.href = checkoutUrl;
            return;
          }
        }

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
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to start international card checkout."
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-6 sm:px-4 sm:py-10">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        {bkashStatus && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              {bkashStatus === "cancelled"
                ? "bKash payment was cancelled. You can try again below."
                : "bKash payment could not be completed. Please try again or use another method."}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("bkash")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
              activeTab === "bkash"
                ? "bg-pink-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <Smartphone className="h-4 w-4" />
            bKash (BDT)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("paddle")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
              activeTab === "paddle"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <CreditCard className="h-4 w-4" />
            Card / International
          </button>
        </div>

        {activeTab === "bkash" ? (
          <BkashCheckoutPanel />
        ) : (
          <div>
            {loading && (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            )}

            {error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                {error}
                {!hasPtxn && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab("bkash")}
                      className="font-semibold text-pink-700 underline underline-offset-2 hover:text-pink-800"
                    >
                      Switch to bKash (BDT)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="paddle-inline-checkout w-full" />
            )}
          </div>
        )}
      </div>
    </main>
  );
}

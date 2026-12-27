"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Smartphone,
} from "lucide-react";
import { getPaddle } from "@/lib/paddle";
import { createCheckoutSession } from "@/lib/api";
import { BkashCheckoutPanel } from "@/components/BkashCheckoutPanel";

type PaymentTab = "bkash" | "paddle";
type BkashTier = "sprint" | "pro" | "pass_30d";

function mapPlanToBkashTier(plan: string | null): BkashTier {
  if (plan === "sprint_7d") return "sprint";
  if (plan === "pass_30d") return "pass_30d";
  return "pro";
}

export default function CheckoutPage() {
  const [activeTab, setActiveTab] = useState<PaymentTab>("bkash");
  const [bkashInitialTier, setBkashInitialTier] = useState<BkashTier>("pro");
  const [bkashStatus, setBkashStatus] = useState<string | null>(null);
  const [bkashTier, setBkashTier] = useState<string | null>(null);
  const [hasPtxn, setHasPtxn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const cachedTransactionIdRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const transactionId = params.get("_ptxn");
    const bkashParam = params.get("bkashStatus") || params.get("bkash");
    const tierParam = params.get("tier");
    const planParam = params.get("plan");
    const currencyParam = params.get("currency")?.toUpperCase() ?? null;

    setBkashInitialTier(mapPlanToBkashTier(planParam));

    if (bkashParam) {
      setBkashStatus(bkashParam);
      if (tierParam) setBkashTier(tierParam);
    }

    if (transactionId) {
      setHasPtxn(true);
      setActiveTab("paddle");
    } else if (currencyParam) {
      setActiveTab(currencyParam === "BDT" ? "bkash" : "paddle");
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "paddle") return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    const handleLoaded = () => {
      if (!cancelled) setLoading(false);
    };
    const handleError = (event: Event) => {
      if (!cancelled) {
        const detail = (event as CustomEvent<unknown>).detail;
        let msg = "Unable to load Paddle checkout.";
        if (typeof detail === "string" && detail.trim()) {
          msg = detail.trim();
        } else if (detail && typeof detail === "object") {
          const obj = detail as Record<string, unknown>;
          if (typeof obj.detail === "string" && obj.detail.trim()) {
            msg = obj.detail.trim();
          } else if (typeof obj.message === "string" && obj.message.trim()) {
            msg = obj.message.trim();
          }
        }
        setError(msg);
        setLoading(false);
      }
    };
    window.addEventListener("paddle:checkout-loaded", handleLoaded);
    window.addEventListener("paddle:checkout-error", handleError);

    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        let transactionId = params.get("_ptxn") || cachedTransactionIdRef.current;

        if (!transactionId) {
          const plan = params.get("plan") || undefined;
          const currency = params.get("currency") || undefined;
          const { checkoutUrl } = await createCheckoutSession({
            plan,
            currency,
          });
          if (cancelled) return;
          transactionId = new URL(
            checkoutUrl,
            window.location.origin
          ).searchParams.get("_ptxn");

          if (!transactionId) {
            window.location.href = checkoutUrl;
            return;
          }
          cachedTransactionIdRef.current = transactionId;
        }

        const paddle = await getPaddle();
        if (cancelled) return;
        if (!paddle) {
          const msg = "Unable to load Paddle checkout.";
          setError(msg);
          setLoading(false);
          return;
        }

        paddle.Checkout.open({
          transactionId,
          settings: {
            displayMode: "inline",
            variant: "one-page",
            theme: "light",
            frameTarget: "paddle-inline-checkout",
            frameInitialHeight: 650,
            frameStyle:
              "width: 100%; min-width: 0; background-color: transparent; border: none;",
          },
        });
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to start international card checkout.";
        setError(msg);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      window.removeEventListener("paddle:checkout-loaded", handleLoaded);
      window.removeEventListener("paddle:checkout-error", handleError);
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

        {bkashStatus &&
          (bkashStatus === "completed" || bkashStatus === "success" ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">bKash payment successful</p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  {bkashTier
                    ? `Your ${bkashTier} plan is now active. `
                    : "Your plan is now active. "}
                  <Link
                    href="/account"
                    className="font-semibold underline underline-offset-2 hover:text-emerald-950"
                  >
                    View account
                  </Link>
                </p>
              </div>
            </div>
          ) : (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                {bkashStatus === "cancelled"
                  ? "bKash payment was cancelled. You can try again below."
                  : "bKash payment could not be completed. Please try again or use another method."}
              </div>
            </div>
          ))}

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
          <BkashCheckoutPanel initialTier={bkashInitialTier} />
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

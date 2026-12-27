"use client";

import { useEffect, useState } from "react";
import { API_BASE_URL as API_URL } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

type BkashTier = "sprint" | "pro" | "pass_30d";

const BDT_PRICES: Record<BkashTier, number> = {
  sprint: 299,
  pro: 590,
  pass_30d: 790,
};

export function BkashCheckoutPanel({
  initialTier = "pro",
}: {
  initialTier?: BkashTier;
}) {
  const { data: session } = authClient.useSession();
  const [tier, setTier] = useState<BkashTier>(initialTier);

  useEffect(() => {
    setTier(initialTier);
    setDiscountInfo(null);
  }, [initialTier]);
  const [mode, setMode] = useState<"0011" | "0000">("0011");
  const [email, setEmail] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [discountInfo, setDiscountInfo] = useState<{
    finalAmountBdt: number;
    discountPercent: number;
    message?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (session?.user?.email && !email) {
      setEmail(session.user.email);
    }
  }, [session?.user?.email, email]);

  const basePrice = BDT_PRICES[tier];
  const displayPrice = discountInfo ? discountInfo.finalAmountBdt : basePrice;

  async function handleApplyCoupon() {
    if (!couponCode.trim()) return;
    setError("");
    const res = await fetch(`${API_URL}/api/billing/coupon/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode.trim(), tier }),
    });
    const data = await res.json();
    if (data.valid) {
      setDiscountInfo({
        finalAmountBdt: data.finalAmountBdt,
        discountPercent: data.discountPercent,
        message: `${data.discountPercent}% off applied`,
      });
    } else {
      setDiscountInfo(null);
      setError(data.reason || "Invalid coupon");
    }
  }

  async function handlePayWithBkash() {
    setError("");
    setSuccessMessage("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email so we can send payment instructions.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/billing/bkash/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: trimmedEmail,
          tier,
          mode,
          amountBdt: displayPrice,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Unable to submit bKash request.");
        return;
      }
      const data = (await res.json()) as { message?: string };
      setSuccessMessage(
        data.message || "We will contact you shortly through your email."
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-pink-200 bg-pink-50/40 p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">
          Pay with bKash (BDT)
        </h3>
        <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-medium text-pink-700">
          Bangladesh
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => {
            setTier("sprint");
            setDiscountInfo(null);
          }}
          className={`rounded-lg border p-3 text-left text-sm text-gray-900 ${
            tier === "sprint"
              ? "border-pink-600 bg-white font-semibold"
              : "border-gray-200 bg-white/80"
          }`}
        >
          <div>Sprint</div>
          <div className="text-gray-600">৳{BDT_PRICES.sprint} BDT</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setTier("pro");
            setDiscountInfo(null);
          }}
          className={`rounded-lg border p-3 text-left text-sm text-gray-900 ${
            tier === "pro"
              ? "border-pink-600 bg-white font-semibold"
              : "border-gray-200 bg-white/80"
          }`}
        >
          <div>Pro</div>
          <div className="text-gray-600">৳{BDT_PRICES.pro} BDT</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setTier("pass_30d");
            setDiscountInfo(null);
          }}
          className={`rounded-lg border p-3 text-left text-sm text-gray-900 ${
            tier === "pass_30d"
              ? "border-pink-600 bg-white font-semibold"
              : "border-gray-200 bg-white/80"
          }`}
        >
          <div>30-Day Pass</div>
          <div className="text-gray-600">৳{BDT_PRICES.pass_30d} BDT</div>
        </button>
      </div>

      <div className="mt-4 flex gap-4 text-sm text-gray-900">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="bkashMode"
            checked={mode === "0011"}
            onChange={() => setMode("0011")}
          />
          One-time payment
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="bkashMode"
            checked={mode === "0000"}
            onChange={() => setMode("0000")}
          />
          Recurring subscription
        </label>
      </div>

      <div className="mt-4 flex gap-2">
        <input
          type="text"
          value={couponCode}
          onChange={(e) => setCouponCode(e.target.value)}
          placeholder="Coupon code (e.g. PRO20BD)"
          className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400"
        />
        <button
          type="button"
          onClick={handleApplyCoupon}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
        >
          Apply
        </button>
      </div>

      <div className="mt-4">
        <label className="block text-xs font-medium text-gray-700">
          Your email for bKash payment instructions
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400"
        />
      </div>

      {discountInfo?.message && (
        <p className="mt-2 text-xs text-emerald-700">{discountInfo.message}</p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {successMessage && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
        >
          {successMessage}
        </div>
      )}

      <button
        type="button"
        disabled={loading}
        onClick={handlePayWithBkash}
        className="mt-4 w-full rounded-lg bg-pink-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-50"
      >
        {loading ? "Submitting request..." : "Pay with bKash"}
      </button>
    </section>
  );
}

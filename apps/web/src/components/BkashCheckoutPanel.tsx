"use client";

import { useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3001";

const BDT_PRICES = { sprint: 790, pro: 1490 } as const;

export function BkashCheckoutPanel() {
  const [tier, setTier] = useState<"sprint" | "pro">("pro");
  const [mode, setMode] = useState<"0011" | "0000">("0011");
  const [couponCode, setCouponCode] = useState("");
  const [discountInfo, setDiscountInfo] = useState<{
    finalAmountBdt: number;
    discountPercent: number;
    message?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/billing/bkash/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          tier,
          mode,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Please sign in to pay with bKash");
        return;
      }
      const data = await res.json();
      if (data.bkashURL) {
        window.location.href = data.bkashURL;
      }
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

      <div className="mt-4 grid grid-cols-2 gap-3">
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

      {discountInfo?.message && (
        <p className="mt-2 text-xs text-emerald-700">{discountInfo.message}</p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      <button
        type="button"
        disabled={loading}
        onClick={handlePayWithBkash}
        className="mt-4 w-full rounded-lg bg-pink-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-50"
      >
        {loading ? "Redirecting to bKash..." : `Pay ৳${displayPrice} BDT with bKash`}
      </button>
    </section>
  );
}

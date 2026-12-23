"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { authClient } from "@/lib/auth-client";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3001";

type BkashRequestStatus = "pending" | "contacted" | "paid" | "cancelled";

interface BkashRequestRow {
  id: string;
  userId: string | null;
  email: string;
  tier: "sprint" | "pro";
  mode: "0011" | "0000";
  amountBdt: number;
  couponCode: string | null;
  status: BkashRequestStatus;
  createdAt: string;
  updatedAt: string;
}

const STATUS_OPTIONS: BkashRequestStatus[] = [
  "pending",
  "contacted",
  "paid",
  "cancelled",
];

export default function AdminPage() {
  const { data: session, isPending: sessionLoading } = authClient.useSession();
  const [requests, setRequests] = useState<BkashRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function fetchRequests() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/bkash-requests`, {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401) {
        setError("Please sign in with an admin account to view this page.");
        return;
      }
      if (res.status === 403) {
        setError("Access denied. Admin privileges are required.");
        return;
      }
      if (!res.ok) {
        setError(`Failed to load requests (HTTP ${res.status}).`);
        return;
      }
      const data = (await res.json()) as { requests?: BkashRequestRow[] };
      setRequests(Array.isArray(data.requests) ? data.requests : []);
    } catch {
      setError("Network error while loading bKash requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (sessionLoading) return;
    if (!session?.user) {
      setLoading(false);
      setError("Please sign in with an admin account to view this page.");
      return;
    }
    void fetchRequests();
  }, [session?.user, sessionLoading]);

  async function handleStatusChange(id: string, nextStatus: BkashRequestStatus) {
    setUpdatingId(id);
    try {
      const res = await fetch(`${API_URL}/api/admin/bkash-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        setError(`Failed to update status (HTTP ${res.status}).`);
        return;
      }
      setRequests((prev) =>
        prev.map((row) =>
          row.id === id ? { ...row, status: nextStatus } : row
        )
      );
    } catch {
      setError("Network error while updating status.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to site
            </Link>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              bKash Payment Requests (Admin)
            </h1>
            <p className="text-sm text-slate-600">
              Manual bKash requests submitted from checkout. Email each user with payment instructions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchRequests()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : error ? (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Unable to access admin view</p>
              <p className="mt-1">{error}</p>
              {!session?.user && (
                <Link
                  href="/login?callbackUrl=%2Fadmin"
                  className="mt-3 inline-block font-semibold underline underline-offset-2"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No bKash requests yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Amount (BDT)</th>
                  <th className="px-4 py-3">Coupon</th>
                  <th className="px-4 py-3">Requested</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <a
                        href={`mailto:${row.email}?subject=${encodeURIComponent(
                          `WriteUp IELTS bKash payment instructions (${row.tier.toUpperCase()})`
                        )}`}
                        className="text-sky-700 hover:underline"
                      >
                        {row.email}
                      </a>
                    </td>
                    <td className="px-4 py-3 uppercase text-slate-700">
                      {row.tier}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {row.mode === "0000" ? "Recurring" : "One-time"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      ৳{row.amountBdt}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {row.couponCode || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={updatingId === row.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            row.id,
                            e.target.value as BkashRequestStatus
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 disabled:opacity-50"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}

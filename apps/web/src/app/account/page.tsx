"use client";

import { EmailPreferencesCard } from "@/components/EmailPreferencesCard";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { authClient } from "@/lib/auth-client";
import {
  createCheckoutSession,
  createPortalSession,
  getUsage,
  type UsageInfo,
} from "@/lib/api";
import { openCheckout } from "@/lib/paddle";

export default function AccountPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<
    "confirming" | "active" | "pending" | null
  >(null);
  const [rechecking, setRechecking] = useState(false);
  const handledCheckoutParamRef = useRef(false);

  const pollUsageStatus = useCallback(
    async (delays: number[], isActive: () => boolean = () => true) => {
      let latestUsage: UsageInfo | null = null;
      for (const delay of delays) {
        if (delay > 0) {
          await new Promise((r) => setTimeout(r, delay));
        }
        if (!isActive()) return null;
        try {
          const data = await getUsage();
          if (!isActive()) return null;
          latestUsage = data;
          setUsage(data);
          setUsageLoading(false);
          if (data.tier === "paid") break;
        } catch {
          // ignore transient errors while webhook finishes syncing
        }
      }
      return latestUsage;
    },
    []
  );

  useEffect(() => {
    if (!isPending && !session?.user) {
      const search = window.location.search;
      const callbackUrl = `/account${search}`;
      router.replace(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
    }
  }, [isPending, session, router]);

  useEffect(() => {
    if (!session?.user || handledCheckoutParamRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "success") {
      handledCheckoutParamRef.current = true;
      setCheckoutBanner("confirming");
      params.delete("checkout");
      params.delete("provider");
      params.delete("tier");
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }
  }, [session?.user]);

  useEffect(() => {
    if (!session?.user) return;
    const handleConfirming = () => {
      setCheckoutBanner("confirming");
    };
    const handleUpdated = (event: Event) => {
      const detail = (
        event as CustomEvent<{ usage?: UsageInfo | null; verified?: boolean }>
      ).detail;
      if (detail?.usage) {
        setUsage(detail.usage);
        setUsageLoading(false);
      }
      if (detail?.verified) {
        setCheckoutBanner(detail.usage?.tier === "paid" ? "active" : "pending");
      }
    };
    window.addEventListener("subscription:confirming", handleConfirming);
    window.addEventListener("subscription:updated", handleUpdated);
    return () => {
      window.removeEventListener("subscription:confirming", handleConfirming);
      window.removeEventListener("subscription:updated", handleUpdated);
    };
  }, [session?.user]);

  useEffect(() => {
    if (!session?.user) return;
    if (checkoutBanner === "active" || checkoutBanner === "pending") return;
    let active = true;
    setUsageLoading(true);
    const shouldPoll = checkoutBanner === "confirming";

    (async () => {
      const delays = shouldPoll ? [0, 1500, 3000, 5000, 8000] : [0];
      const latestUsage = await pollUsageStatus(delays, () => active);
      if (!active) return;
      setUsageLoading(false);
      if (shouldPoll) {
        setCheckoutBanner(latestUsage?.tier === "paid" ? "active" : "pending");
      }
    })();

    return () => {
      active = false;
    };
  }, [session?.user, checkoutBanner, pollUsageStatus]);

  async function handleRecheckStatus() {
    setRechecking(true);
    try {
      const latestUsage = await pollUsageStatus([0, 1500, 3000]);
      setCheckoutBanner(latestUsage?.tier === "paid" ? "active" : "pending");
    } finally {
      setRechecking(false);
    }
  }

  async function handleUpgrade() {
    setBillingLoading(true);
    setBillingError(null);
    try {
      const { checkoutUrl } = await createCheckoutSession();
      await openCheckout(checkoutUrl);
      setBillingLoading(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to start checkout.";
      setBillingError(msg);
      setBillingLoading(false);
      window.dispatchEvent(
        new CustomEvent("checkout:notice", {
          detail: {
            type: "error",
            title: "Checkout failed",
            message: msg,
          },
        })
      );
    }
  }

  async function handleManageBilling() {
    setBillingLoading(true);
    setBillingError(null);
    try {
      const { portalUrl } = await createPortalSession();
      window.location.href = portalUrl;
    } catch (err) {
      setBillingError(
        err instanceof Error ? err.message : "Failed to open billing portal."
      );
      setBillingLoading(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthers,
      });
      if (res.error) {
        setError(res.error.message ?? "Could not change password.");
        return;
      }
      setMessage("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    } catch {
      setError("Network error while updating password.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRevokeOtherSessions() {
    setLoading(true);
    setMessage(null);
    setError(null);
    try {
      const res = await authClient.revokeOtherSessions();
      if (res.error) {
        setError(res.error.message ?? "Could not revoke other sessions.");
        return;
      }
      setMessage("All other active sessions have been signed out.");
    } catch {
      setError("Network error while revoking sessions.");
    } finally {
      setLoading(false);
    }
  }

  if (isPending || !session?.user) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
          Loading account...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-6">
        {checkoutBanner && (
          <div
            role={checkoutBanner === "pending" ? "alert" : "status"}
            aria-live="polite"
            className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm shadow-sm ${
              checkoutBanner === "active"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : checkoutBanner === "pending"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-sky-200 bg-sky-50 text-sky-900"
            }`}
          >
            {checkoutBanner === "active" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : checkoutBanner === "pending" ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            ) : (
              <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-sky-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {checkoutBanner === "active"
                  ? "Pro subscription active"
                  : checkoutBanner === "pending"
                    ? "Payment received — activation pending"
                    : "Confirming your subscription"}
              </p>
              <p
                className={`mt-0.5 text-xs ${
                  checkoutBanner === "active"
                    ? "text-emerald-800"
                    : checkoutBanner === "pending"
                      ? "text-amber-800"
                      : "text-sky-800"
                }`}
              >
                {checkoutBanner === "confirming"
                  ? "Checking your payment status. This usually takes a few seconds."
                  : checkoutBanner === "active"
                    ? "You are currently using your paid Pro subscription."
                    : "Your account is still on the Free plan while we finish syncing your payment."}
              </p>
              {checkoutBanner === "pending" && (
                <button
                  type="button"
                  onClick={handleRecheckStatus}
                  disabled={rechecking}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${rechecking ? "animate-spin" : ""}`}
                  />
                  {rechecking ? "Checking..." : "Check status again"}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCheckoutBanner(null)}
              aria-label="Dismiss payment notice"
              className={`rounded-md p-0.5 opacity-70 transition hover:opacity-100 ${
                checkoutBanner === "active"
                  ? "text-emerald-700"
                  : checkoutBanner === "pending"
                    ? "text-amber-700"
                    : "text-sky-700"
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-sky-600" />
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Account & Security
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as {session.user.name} ({session.user.email})
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Change Password
          </h2>
          <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="current-password"
                className="block text-xs font-bold text-slate-700"
              >
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-bold text-slate-700"
              >
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={revokeOthers}
                onChange={(e) => setRevokeOthers(e.target.checked)}
                className="rounded border-slate-300"
              />
              Sign out of all other devices after changing password
            </label>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}
            {message && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Update Password
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Plan &amp; Usage
              </h2>
              {usage && (
                <p className="mt-0.5 text-xs text-slate-600">
                  {usage.tier === "paid"
                    ? "Active paid subscription (Pro)"
                    : usage.tier === "free"
                      ? "Free plan — upgrade to unlock Pro"
                      : "Guest access"}
                </p>
              )}
            </div>
            {usage && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                  usage.tier === "paid"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {usage.tier === "paid" ? "Pro" : usage.tier}
              </span>
            )}
          </div>

          {usageLoading && !usage ? (
            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading usage...
            </div>
          ) : usage ? (
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Monthly evaluations</span>
                  <span className="font-bold text-slate-900">
                    {usage.limit === null
                      ? `${usage.used} used (Unlimited)`
                      : `${usage.used} / ${usage.limit} used`}
                  </span>
                </div>
                {usage.limit !== null && (
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        usage.remaining === 0 ? "bg-rose-500" : "bg-sky-600"
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((usage.used / usage.limit) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                )}
                <p className="mt-1.5 text-xs text-slate-500">
                  Resets on {new Date(usage.resetAt).toLocaleDateString()}
                </p>
              </div>

              {billingError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {billingError}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {usage.tier !== "paid" ? (
                  <button
                    type="button"
                    onClick={handleUpgrade}
                    disabled={billingLoading}
                    className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-700 disabled:opacity-60"
                  >
                    {billingLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Upgrade to Pro
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleManageBilling}
                    disabled={billingLoading}
                    className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                  >
                    {billingLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CreditCard className="h-4 w-4" />
                    )}
                    Manage Billing
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Unable to load usage right now.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Active Sessions
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            If you signed in on another browser or device, you can revoke all
            other sessions here.
          </p>
          <button
            type="button"
            onClick={handleRevokeOtherSessions}
            disabled={loading}
            className="mt-4 flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            Sign Out Other Sessions
          </button>
        </div>
        <EmailPreferencesCard />
      </div>
    </AppShell>
  );
}

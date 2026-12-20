"use client";

import { EmailPreferencesCard } from "@/components/EmailPreferencesCard";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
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

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login?callbackUrl=/account");
    }
  }, [isPending, session, router]);

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    setUsageLoading(true);
    getUsage()
      .then((data) => {
        if (active) setUsage(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setUsageLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user]);

  async function handleUpgrade() {
    setBillingLoading(true);
    setBillingError(null);
    try {
      const { checkoutUrl } = await createCheckoutSession();
      await openCheckout(checkoutUrl);
      setBillingLoading(false);
    } catch (err) {
      setBillingError(
        err instanceof Error ? err.message : "Failed to start checkout."
      );
      setBillingLoading(false);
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
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Plan &amp; Usage
            </h2>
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

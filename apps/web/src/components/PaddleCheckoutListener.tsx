"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { getUsage, type UsageInfo } from "@/lib/api";
import { getPaddle } from "@/lib/paddle";

type Notice = {
  type: "success" | "warning" | "error" | "info" | "pending";
  title: string;
  message: string;
  action?: {
    label: string;
    href: string;
  };
};

type CheckoutNoticeDetail = Notice & {
  autoDismissMs?: number;
};

const USAGE_POLL_DELAYS_MS = [0, 1500, 3000, 5000, 8000];

function extractErrorMessage(detail: unknown): string {
  if (typeof detail === "string" && detail.trim()) return detail.trim();
  if (detail && typeof detail === "object") {
    const obj = detail as Record<string, unknown>;
    if (typeof obj.detail === "string" && obj.detail.trim()) return obj.detail.trim();
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message.trim();
    if (obj.error && typeof obj.error === "object") {
      const errObj = obj.error as Record<string, unknown>;
      if (typeof errObj.detail === "string" && errObj.detail.trim()) {
        return errObj.detail.trim();
      }
      if (typeof errObj.message === "string" && errObj.message.trim()) {
        return errObj.message.trim();
      }
    }
    if (typeof obj.code === "string" && obj.code.trim()) {
      return `Payment error (${obj.code.trim()}). Please try again.`;
    }
  }
  return "Payment could not be completed. Please try again.";
}

export function PaddleCheckoutListener() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [notice, setNotice] = useState<Notice | null>(null);
  const suppressCloseNoticeRef = useRef(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const dismissNotice = useCallback(() => {
    clearDismissTimer();
    setNotice(null);
  }, [clearDismissTimer]);

  useEffect(() => {
    let active = true;

    const scheduleAutoDismiss = (ms: number) => {
      clearDismissTimer();
      dismissTimerRef.current = setTimeout(() => {
        if (active) setNotice(null);
      }, ms);
    };

    const params = new URLSearchParams(window.location.search);
    if (params.has("_ptxn")) {
      void getPaddle();
    }

    const handleCompleted = async () => {
      suppressCloseNoticeRef.current = true;
      clearDismissTimer();
      const onAccountPage = pathnameRef.current === "/account";

      if (active && !onAccountPage) {
        setNotice({
          type: "pending",
          title: "Confirming payment",
          message: "Activating your Pro subscription...",
        });
      }

      if (onAccountPage) {
        window.dispatchEvent(new CustomEvent("subscription:confirming"));
      }

      let latestUsage: UsageInfo | null = null;
      let upgraded = false;
      for (const delay of USAGE_POLL_DELAYS_MS) {
        if (delay > 0) {
          await new Promise((r) => setTimeout(r, delay));
        }
        if (!active) return;
        try {
          const data = await getUsage();
          if (!active) return;
          latestUsage = data;
          if (data.tier === "paid") {
            upgraded = true;
            break;
          }
        } catch {
          // ignore transient network errors during webhook sync
        }
      }

      if (!active) return;
      window.dispatchEvent(
        new CustomEvent("subscription:updated", {
          detail: { usage: latestUsage, verified: true },
        })
      );

      if (!onAccountPage) {
        setNotice(
          upgraded
            ? {
                type: "success",
                title: "Pro subscription active",
                message: "Your paid plan is now active.",
                action: { label: "View account", href: "/account" },
              }
            : {
                type: "warning",
                title: "Payment received — activation pending",
                message:
                  "Your account is still syncing. Check your account status in a moment.",
                action: {
                  label: "Check status",
                  href: "/account?checkout=success&provider=paddle",
                },
              }
        );
      }
      router.refresh();
    };

    const handleError = (event: Event) => {
      suppressCloseNoticeRef.current = true;
      clearDismissTimer();
      const detail = (event as CustomEvent<unknown>).detail;
      if (active) {
        setNotice({
          type: "error",
          title: "Checkout failed",
          message: extractErrorMessage(detail),
        });
      }
    };

    const handleClosed = () => {
      if (suppressCloseNoticeRef.current) {
        suppressCloseNoticeRef.current = false;
        return;
      }
      if (active) {
        setNotice({
          type: "info",
          title: "Checkout closed",
          message: "No payment was completed. You can retry anytime.",
        });
        scheduleAutoDismiss(5000);
      }
    };

    const handleCustomNotice = (event: Event) => {
      const detail = (event as CustomEvent<CheckoutNoticeDetail>).detail;
      if (!detail || !active) return;
      clearDismissTimer();
      setNotice({
        type: detail.type,
        title: detail.title,
        message: detail.message,
        action: detail.action,
      });
      if (typeof detail.autoDismissMs === "number" && detail.autoDismissMs > 0) {
        scheduleAutoDismiss(detail.autoDismissMs);
      }
    };

    window.addEventListener("paddle:checkout-completed", handleCompleted);
    window.addEventListener("paddle:checkout-error", handleError);
    window.addEventListener("paddle:checkout-closed", handleClosed);
    window.addEventListener("checkout:notice", handleCustomNotice);
    return () => {
      active = false;
      clearDismissTimer();
      window.removeEventListener("paddle:checkout-completed", handleCompleted);
      window.removeEventListener("paddle:checkout-error", handleError);
      window.removeEventListener("paddle:checkout-closed", handleClosed);
      window.removeEventListener("checkout:notice", handleCustomNotice);
    };
  }, [clearDismissTimer, router]);

  if (!notice) return null;

  const styles =
    notice.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : notice.type === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : notice.type === "error"
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : notice.type === "pending"
            ? "border-sky-200 bg-sky-50 text-sky-900"
            : "border-slate-200 bg-white text-slate-900";

  const Icon =
    notice.type === "success"
      ? CheckCircle2
      : notice.type === "warning" || notice.type === "error"
        ? AlertCircle
        : notice.type === "pending"
          ? Loader2
          : Info;

  const iconColor =
    notice.type === "success"
      ? "text-emerald-600"
      : notice.type === "warning"
        ? "text-amber-600"
        : notice.type === "error"
          ? "text-rose-600"
          : notice.type === "pending"
            ? "animate-spin text-sky-600"
            : "text-slate-500";

  return (
    <div
      role={notice.type === "error" || notice.type === "warning" ? "alert" : "status"}
      aria-live="polite"
      className={`fixed top-4 left-1/2 z-[9999] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-start gap-2.5 rounded-xl border p-3.5 text-sm shadow-lg ${styles}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{notice.title}</p>
        <p className="mt-0.5 text-xs opacity-90">{notice.message}</p>
        {notice.action && (
          <Link
            href={notice.action.href}
            onClick={dismissNotice}
            className="mt-1.5 inline-block text-xs font-semibold underline underline-offset-2 hover:opacity-80"
          >
            {notice.action.label}
          </Link>
        )}
      </div>
      <button
        type="button"
        onClick={dismissNotice}
        aria-label="Dismiss notification"
        className="rounded-md p-0.5 opacity-60 transition hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

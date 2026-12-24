"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { API_BASE_URL as API_URL } from "@/lib/api";

function UnsubscribeContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const category = params.get("category") || undefined;
  const [status, setStatus] = useState<"loading" | "done" | "error">(
    token ? "loading" : "error",
  );

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/email/unsubscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, category }),
    })
      .then((res) => setStatus(res.ok ? "done" : "error"))
      .catch(() => setStatus("error"));
  }, [token, category]);

  return (
    <main className="mx-auto max-w-lg px-6 py-16 text-center">
      <h1 className="text-2xl font-bold text-gray-900">Email Preferences</h1>
      {status === "loading" && (
        <p className="mt-4 text-gray-600">Updating your preferences...</p>
      )}
      {status === "done" && (
        <p className="mt-4 text-emerald-700">
          You have been unsubscribed from{" "}
          {category ? category.replace("_", " ") : "all"} notifications.
        </p>
      )}
      {status === "error" && (
        <p className="mt-4 text-red-600">
          Invalid or expired unsubscribe link.
        </p>
      )}
    </main>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
      <UnsubscribeContent />
    </Suspense>
  );
}

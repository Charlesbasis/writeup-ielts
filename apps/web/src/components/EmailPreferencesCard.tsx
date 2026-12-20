"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3001";

interface Prefs {
  progressUpdates: boolean;
  personalizedPlans: boolean;
  productUpdates: boolean;
}

export function EmailPreferencesCard() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/email/preferences`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.preferences) {
          setPrefs({
            progressUpdates: data.preferences.progressUpdates,
            personalizedPlans: data.preferences.personalizedPlans,
            productUpdates: data.preferences.productUpdates,
          });
        }
      })
      .catch(() => {});
  }, []);

  async function toggle(key: keyof Prefs) {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch(`${API_URL}/api/email/preferences`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(next),
      });
      if (res.ok) setSavedMsg("Saved");
    } finally {
      setSaving(false);
    }
  }

  if (!prefs) return null;

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">
          Email Notifications
        </h2>
        {savedMsg && (
          <span className="text-xs font-medium text-emerald-600">
            {savedMsg}
          </span>
        )}
      </div>
      <div className="mt-4 space-y-3 text-sm">
        <label className="flex items-center justify-between gap-4">
          <span>Progress & streak reminders</span>
          <input
            type="checkbox"
            checked={prefs.progressUpdates}
            disabled={saving}
            onChange={() => toggle("progressUpdates")}
            className="h-4 w-4 accent-emerald-600"
          />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>Personalized plan & BDT offers</span>
          <input
            type="checkbox"
            checked={prefs.personalizedPlans}
            disabled={saving}
            onChange={() => toggle("personalizedPlans")}
            className="h-4 w-4 accent-emerald-600"
          />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>New features & product updates</span>
          <input
            type="checkbox"
            checked={prefs.productUpdates}
            disabled={saving}
            onChange={() => toggle("productUpdates")}
            className="h-4 w-4 accent-emerald-600"
          />
        </label>
      </div>
    </section>
  );
}

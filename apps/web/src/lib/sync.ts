import { loadUserProgress, saveUserProgress } from "@/lib/storage";
import type { UserProgress } from "@/types/learning";

const SYNCED_USER_KEY = "writeup_ielts_synced_user_v1";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") ??
  "http://localhost:3001";

export async function syncLocalProgressOnce(userId: string): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    if (window.localStorage.getItem(SYNCED_USER_KEY) === userId) {
      return;
    }

    const localProgress = loadUserProgress();
    const res = await fetch(`${API_BASE_URL}/api/progress/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(localProgress),
    });

    if (!res.ok) {
      return;
    }

    const data = (await res.json()) as { progress?: UserProgress };
    if (data.progress) {
      saveUserProgress(data.progress);
    }
    window.localStorage.setItem(SYNCED_USER_KEY, userId);
  } catch {
    // Keep local progress intact if sync fails
  }
}

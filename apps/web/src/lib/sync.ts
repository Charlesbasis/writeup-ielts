import { loadUserProgress, saveUserProgress } from "@/lib/storage";
import type { UserProgress } from "@/types/learning";

const SYNCED_USER_KEY = "writeup_ielts_synced_user_v1";

import { API_BASE_URL } from "@/lib/api";

export async function syncProgressToServer(
  progress: UserProgress
): Promise<UserProgress | null> {
  if (typeof window === "undefined") return null;

  try {
    const res = await fetch(`${API_BASE_URL}/api/progress/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(progress),
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as { progress?: UserProgress };
    return data.progress ?? null;
  } catch {
    return null;
  }
}

export async function markLessonCompleteOnServer(
  lessonId: string
): Promise<UserProgress | null> {
  if (typeof window === "undefined") return null;

  try {
    const res = await fetch(
      `${API_BASE_URL}/api/lessons/${encodeURIComponent(lessonId)}/complete`,
      {
        method: "POST",
        credentials: "include",
      }
    );

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as { progress?: UserProgress };
    return data.progress ?? null;
  } catch {
    return null;
  }
}

export interface ServerHeartsState {
  hearts: number;
  maxHearts: number;
  nextHeartAt: string | null;
  isPro: boolean;
}

export async function fetchServerHearts(): Promise<ServerHeartsState | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/hearts`, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerHeartsState;
  } catch {
    return null;
  }
}

export async function deductServerHeart(): Promise<ServerHeartsState | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/hearts/deduct`, {
      method: "POST",
      credentials: "include",
    });
    if (res.status === 401 || res.status === 503) return null;
    return (await res.json()) as ServerHeartsState;
  } catch {
    return null;
  }
}

export function hasSyncedUser(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.localStorage.getItem(SYNCED_USER_KEY));
}

export async function syncLocalProgressOnce(userId: string): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    if (window.localStorage.getItem(SYNCED_USER_KEY) === userId) {
      return;
    }

    const localProgress = loadUserProgress();
    const synced = await syncProgressToServer(localProgress);
    if (!synced) {
      return;
    }

    saveUserProgress(synced);
    window.localStorage.setItem(SYNCED_USER_KEY, userId);
  } catch {
    // Keep local progress intact if sync fails
  }
}

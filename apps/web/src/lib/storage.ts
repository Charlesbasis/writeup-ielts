import type { UserProgress } from "@/types/learning";

const STORAGE_KEY = "writeup_ielts_progress_v1";

export const MAX_HEARTS = 5;

export const DEFAULT_USER_PROGRESS: UserProgress = {
  xp: 0,
  streak: 0,
  hearts: MAX_HEARTS,
  lastActiveDate: null,
  completedLessonIds: [],
};

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function loadUserProgress(): UserProgress {
  if (typeof window === "undefined") {
    return DEFAULT_USER_PROGRESS;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_USER_PROGRESS;
    }

    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      xp: typeof parsed.xp === "number" ? parsed.xp : DEFAULT_USER_PROGRESS.xp,
      streak:
        typeof parsed.streak === "number"
          ? parsed.streak
          : DEFAULT_USER_PROGRESS.streak,
      hearts:
        typeof parsed.hearts === "number"
          ? Math.min(MAX_HEARTS, Math.max(0, parsed.hearts))
          : DEFAULT_USER_PROGRESS.hearts,
      lastActiveDate:
        typeof parsed.lastActiveDate === "string"
          ? parsed.lastActiveDate
          : null,
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter(
            (id): id is string => typeof id === "string"
          )
        : [],
    };
  } catch {
    return DEFAULT_USER_PROGRESS;
  }
}

export function saveUserProgress(progress: UserProgress): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

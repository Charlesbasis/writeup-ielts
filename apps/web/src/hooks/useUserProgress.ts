"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_USER_PROGRESS,
  MAX_HEARTS,
  getTodayDateString,
  loadUserProgress,
  saveUserProgress,
} from "@/lib/storage";
import { authClient } from "@/lib/auth-client";
import {
  hasSyncedUser,
  markLessonCompleteOnServer,
  syncLocalProgressOnce,
  syncProgressToServer,
} from "@/lib/sync";
import type { UserProgress } from "@/types/learning";

const PROGRESS_SYNC_EVENT = "writeup:progress-updated";

export function useUserProgress() {
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;
  const [progress, setProgress] = useState<UserProgress>(DEFAULT_USER_PROGRESS);
  const [isHydrated, setIsHydrated] = useState(false);
  const localMutationVersionRef = useRef(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const versionAtStart = localMutationVersionRef.current;

    void syncLocalProgressOnce(userId).then(() => {
      if (cancelled) return;
      if (localMutationVersionRef.current !== versionAtStart) return;
      setProgress(loadUserProgress());
    });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    setProgress(loadUserProgress());
    setIsHydrated(true);

    const handleSync = () => {
      setProgress(loadUserProgress());
    };

    window.addEventListener(PROGRESS_SYNC_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(PROGRESS_SYNC_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const updateProgress = useCallback(
    (updater: (prev: UserProgress) => UserProgress) => {
      localMutationVersionRef.current += 1;
      setProgress((prev) => {
        const next = updater(prev);
        saveUserProgress(next);
        window.dispatchEvent(new Event(PROGRESS_SYNC_EVENT));
        if (userId || hasSyncedUser()) {
          if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
          }
          syncTimerRef.current = setTimeout(() => {
            void syncProgressToServer(next);
          }, 500);
        }
        return next;
      });
    },
    [userId]
  );

  const completeLesson = useCallback(
    (lessonId: string, xpEarned = 10) => {
      updateProgress((prev) => {
        const today = getTodayDateString();
        const isNewDay = prev.lastActiveDate !== today;
        const alreadyCompleted = prev.completedLessonIds.includes(lessonId);

        return {
          ...prev,
          xp: prev.xp + xpEarned,
          streak: isNewDay ? prev.streak + 1 : prev.streak,
          lastActiveDate: today,
          completedLessonIds: alreadyCompleted
            ? prev.completedLessonIds
            : [...prev.completedLessonIds, lessonId],
        };
      });
      if (userId) {
        void markLessonCompleteOnServer(lessonId);
      }
    },
    [updateProgress, userId]
  );

  const deductHeart = useCallback(() => {
    updateProgress((prev) => ({
      ...prev,
      hearts: Math.max(0, prev.hearts - 1),
    }));
  }, [updateProgress]);

  const deductXp = useCallback(
    (amount = 2) => {
      updateProgress((prev) => ({
        ...prev,
        xp: Math.max(0, prev.xp - amount),
      }));
    },
    [updateProgress]
  );

  const refillHearts = useCallback(() => {
    updateProgress((prev) => ({
      ...prev,
      hearts: MAX_HEARTS,
    }));
  }, [updateProgress]);

  return {
    progress,
    isHydrated,
    completeLesson,
    deductHeart,
    deductXp,
    refillHearts,
  };
}

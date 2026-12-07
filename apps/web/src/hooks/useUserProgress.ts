"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_USER_PROGRESS,
  MAX_HEARTS,
  getTodayDateString,
  loadUserProgress,
  saveUserProgress,
} from "@/lib/storage";
import type { UserProgress } from "@/types/learning";

export function useUserProgress() {
  const [progress, setProgress] = useState<UserProgress>(DEFAULT_USER_PROGRESS);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setProgress(loadUserProgress());
    setIsHydrated(true);
  }, []);

  const updateProgress = useCallback(
    (updater: (prev: UserProgress) => UserProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveUserProgress(next);
        return next;
      });
    },
    []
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
    },
    [updateProgress]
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

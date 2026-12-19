export type RecommendedTier = "free" | "sprint" | "pro";

export interface StudyPlanWeek {
  week: number;
  focus: string;
  task1Count: number;
  task2Count: number;
  drillsCount: number;
}

export interface ComputedStudyPlan {
  daysRemaining: number;
  weeksRemaining: number;
  recommendedTier: RecommendedTier;
  tierReason: string;
  schedule: StudyPlanWeek[];
}

export function computeStudyPlan(params: {
  testDate: Date;
  targetBand: number;
  weeklyHours: number;
  now?: Date;
}): ComputedStudyPlan {
  const now = params.now ?? new Date();
  const diffMs = Math.max(0, params.testDate.getTime() - now.getTime());
  const daysRemaining = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const weeksRemaining = Math.max(1, Math.ceil(daysRemaining / 7));

  let recommendedTier: RecommendedTier = "free";
  let tierReason = "Long runway (> 60 days): build foundations with free daily drills.";

  if (daysRemaining <= 21) {
    recommendedTier = "sprint";
    tierReason =
      "Exam Sprint (<= 21 days): intensive timed Task 1 + Task 2 evaluations to maximize band score quickly.";
  } else if (daysRemaining <= 60 || params.targetBand >= 75) {
    recommendedTier = "pro";
    tierReason =
      "Targeted Prep (22-60 days or Band 7.5+): unlimited AI scoring, mistake tracking, and full exam simulations.";
  }

  const totalWeeks = Math.min(weeksRemaining, 12);
  const schedule: StudyPlanWeek[] = [];

  for (let w = 1; w <= totalWeeks; w++) {
    const progress = w / totalWeeks;
    let focus = "Core grammar, cohesion & Task 2 essay structure";
    if (progress > 0.66) {
      focus = "Full timed 60-minute exam simulations & weak-criterion polish";
    } else if (progress > 0.33) {
      focus = "Task 1 data/process accuracy & Lexical Resource upgrades";
    }

    const intensity = Math.max(1, Math.round(params.weeklyHours / 3));
    schedule.push({
      week: w,
      focus,
      task1Count: intensity,
      task2Count: intensity,
      drillsCount: intensity * 2,
    });
  }

  return {
    daysRemaining,
    weeksRemaining,
    recommendedTier,
    tierReason,
    schedule,
  };
}

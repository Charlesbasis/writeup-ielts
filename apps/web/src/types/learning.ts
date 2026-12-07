export interface Lesson {
  id: string;
  unitId: string;
  title: string;
  description: string;
  xpReward: number;
  order: number;
}

export interface Unit {
  id: string;
  title: string;
  subtitle: string;
  order: number;
  accentColor: "emerald" | "sky" | "amber";
  lessons: Lesson[];
}

export interface UserProgress {
  xp: number;
  streak: number;
  hearts: number;
  lastActiveDate: string | null;
  completedLessonIds: string[];
}

export interface MultipleChoiceExercise {
  id: string;
  type: "multiple-choice";
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  naturalExample: string;
}

export interface TapToBuildExercise {
  id: string;
  type: "tap-to-build";
  prompt: string;
  tiles: string[];
  correctSentence: string;
  explanation: string;
  naturalExample: string;
}

export interface ExpandSentenceExercise {
  id: string;
  type: "expand-sentence";
  prompt: string;
  baseSentence: string;
  minWords: number;
  guidingHint: string;
  naturalExample: string;
}

export type Exercise =
  | MultipleChoiceExercise
  | TapToBuildExercise
  | ExpandSentenceExercise;

import type { Unit } from "@/types/learning";

export const CURRICULUM_UNITS: Unit[] = [
  {
    id: "unit-1",
    title: "Unit 1: Sentence Foundations",
    subtitle: "Build clear, accurate IELTS sentences without fragments",
    order: 1,
    accentColor: "emerald",
    lessons: [
      {
        id: "u1-l1",
        unitId: "unit-1",
        title: "Subject-Verb Clarity",
        description: "Express your main point directly in one clean clause.",
        xpReward: 10,
        order: 1,
      },
      {
        id: "u1-l2",
        unitId: "unit-1",
        title: "Avoiding Fragments",
        description: "Spot incomplete thoughts and turn them into full sentences.",
        xpReward: 10,
        order: 2,
      },
      {
        id: "u1-l3",
        unitId: "unit-1",
        title: "Connecting Simple Ideas",
        description: "Link related points naturally using core conjunctions.",
        xpReward: 10,
        order: 3,
      },
    ],
  },
  {
    id: "unit-2",
    title: "Unit 2: Sentence Expansion",
    subtitle: "Add reasons, mechanisms, and concrete examples",
    order: 2,
    accentColor: "sky",
    lessons: [
      {
        id: "u2-l1",
        unitId: "unit-2",
        title: "Adding Reasons with 'Because'",
        description: "Explain why your claim is true instead of stopping early.",
        xpReward: 10,
        order: 1,
      },
      {
        id: "u2-l2",
        unitId: "unit-2",
        title: "Explaining 'How'",
        description: "Describe the mechanism behind an effect in detail.",
        xpReward: 10,
        order: 2,
      },
      {
        id: "u2-l3",
        unitId: "unit-2",
        title: "Using Concrete Examples",
        description: "Support general claims with specific, realistic examples.",
        xpReward: 10,
        order: 3,
      },
    ],
  },
  {
    id: "unit-3",
    title: "Unit 3: Idea Development",
    subtitle: "Develop full paragraphs naturally to hit target word counts",
    order: 3,
    accentColor: "amber",
    lessons: [
      {
        id: "u3-l1",
        unitId: "unit-3",
        title: "Cause & Effect Chains",
        description: "Trace how one action leads to a broader consequence.",
        xpReward: 10,
        order: 1,
      },
      {
        id: "u3-l2",
        unitId: "unit-3",
        title: "Contrasting Views",
        description: "Balance your argument with 'However' and 'Although'.",
        xpReward: 10,
        order: 2,
      },
      {
        id: "u3-l3",
        unitId: "unit-3",
        title: "Reaching 40+ Words Naturally",
        description: "Combine reason, mechanism, and result without repetition.",
        xpReward: 10,
        order: 3,
      },
    ],
  },
];

export const ALL_LESSONS = CURRICULUM_UNITS.flatMap((unit) => unit.lessons);

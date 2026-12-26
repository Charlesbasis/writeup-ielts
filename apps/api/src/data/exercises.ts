import type { GeneratedExercise } from "../schemas/lesson";

export const LESSON_ORDER = [
  "u1-l1",
  "u1-l2",
  "u1-l3",
  "u2-l1",
  "u2-l2",
  "u2-l3",
  "u3-l1",
  "u3-l2",
  "u3-l3",
] as const;

export const LESSON_EXERCISES: Record<string, GeneratedExercise[]> = {
  "u1-l1": [
    {
      id: "u1-l1-e1",
      type: "multiple-choice",
      prompt: "Which sentence expresses a clear subject and verb for IELTS Writing?",
      options: [
        "Public transport in big cities.",
        "Public transport reduces traffic congestion in major cities.",
        "Reducing traffic congestion by public transport in cities.",
      ],
      correctIndex: 1,
      explanation:
        "A complete IELTS sentence needs a clear subject ('Public transport') and a main verb ('reduces').",
      naturalExample:
        "Public transport reduces traffic congestion in major cities.",
    },
    {
      id: "u1-l1-e2",
      type: "tap-to-build",
      prompt: "Arrange the tiles to form a clear IELTS topic sentence.",
      tiles: [
        "improves",
        "quality of life.",
        "Regular exercise",
        "overall",
      ],
      correctSentence: "Regular exercise improves overall quality of life.",
      explanation:
        "Start with the subject ('Regular exercise'), followed by the verb ('improves') and the object.",
      naturalExample: "Regular exercise improves overall quality of life.",
    },
    {
      id: "u1-l1-e3",
      type: "expand-sentence",
      prompt: "Expand this short sentence by adding who it helps or why.",
      baseSentence: "Online learning is popular.",
      minWords: 8,
      guidingHint: "Try adding 'for...' or 'because...' to explain who benefits.",
      naturalExample:
        "Online learning is popular among working adults because it offers flexible study hours.",
    },
  ],
  "u1-l2": [
    {
      id: "u1-l2-e1",
      type: "multiple-choice",
      prompt: "Which option fixes the fragment: 'Because many people work from home.'?",
      options: [
        "Because many people work from home, office demand has fallen.",
        "Working from home for many people.",
        "Since many people work from home every day.",
      ],
      correctIndex: 0,
      explanation:
        "A 'because' clause cannot stand alone; it must connect to a main clause.",
      naturalExample:
        "Because many people work from home, office demand has fallen.",
    },
    {
      id: "u1-l2-e2",
      type: "tap-to-build",
      prompt: "Build a complete sentence without any fragment.",
      tiles: [
        "Although",
        "cars are convenient,",
        "they cause",
        "air pollution.",
      ],
      correctSentence: "Although cars are convenient, they cause air pollution.",
      explanation:
        "'Although' introduces a dependent clause, so it must be followed by a main clause.",
      naturalExample:
        "Although cars are convenient, they cause air pollution.",
    },
    {
      id: "u1-l2-e3",
      type: "expand-sentence",
      prompt: "Turn this idea into a full, developed sentence.",
      baseSentence: "Fast food is unhealthy.",
      minWords: 9,
      guidingHint: "Mention what it contains or what health problem it causes.",
      naturalExample:
        "Fast food is unhealthy because it contains high levels of sugar and saturated fat.",
    },
  ],
  "u1-l3": [
    {
      id: "u1-l3-e1",
      type: "multiple-choice",
      prompt: "Which sentence links two related ideas most naturally?",
      options: [
        "Libraries are quiet. They offer free books.",
        "Libraries are quiet, and they offer free access to books.",
        "Libraries are quiet because free books.",
      ],
      correctIndex: 1,
      explanation:
        "Using 'and' connects two closely related independent clauses smoothly.",
      naturalExample:
        "Libraries are quiet, and they offer free access to books.",
    },
    {
      id: "u1-l3-e2",
      type: "tap-to-build",
      prompt: "Connect these two ideas into one natural sentence.",
      tiles: [
        "Cities",
        "need more parks,",
        "so residents",
        "can relax outdoors.",
      ],
      correctSentence:
        "Cities need more parks, so residents can relax outdoors.",
      explanation:
        "'So' clearly shows the practical result of building more parks.",
      naturalExample:
        "Cities need more parks, so residents can relax outdoors.",
    },
    {
      id: "u1-l3-e3",
      type: "expand-sentence",
      prompt: "Expand this sentence by adding a second connected idea.",
      baseSentence: "Smartphones are useful.",
      minWords: 10,
      guidingHint: "Use 'and' or 'so' to add a specific benefit.",
      naturalExample:
        "Smartphones are useful for students, and they make researching information much faster.",
    },
  ],
  "u2-l1": [
    {
      id: "u2-l1-e1",
      type: "multiple-choice",
      prompt: "Which sentence best explains WHY remote work saves money?",
      options: [
        "Remote work saves money.",
        "Remote work saves money because employees avoid daily commuting costs.",
        "Remote work saves money and is good.",
      ],
      correctIndex: 1,
      explanation:
        "Adding a specific reason ('avoid daily commuting costs') directly answers 'Why?'.",
      naturalExample:
        "Remote work saves money because employees avoid daily commuting costs.",
    },
    {
      id: "u2-l1-e2",
      type: "tap-to-build",
      prompt: "Build a sentence that explains why green spaces matter.",
      tiles: [
        "Green spaces",
        "reduce stress",
        "because",
        "nature calms the mind.",
      ],
      correctSentence:
        "Green spaces reduce stress because nature calms the mind.",
      explanation:
        "Place the claim first, then use 'because' to introduce the reason.",
      naturalExample:
        "Green spaces reduce stress because nature calms the mind.",
    },
    {
      id: "u2-l1-e3",
      type: "expand-sentence",
      prompt: "Expand this claim by explaining WHY it happens.",
      baseSentence: "University education is expensive.",
      minWords: 10,
      guidingHint: "Explain why costs are high (tuition, housing, or materials).",
      naturalExample:
        "University education is expensive because students must pay high tuition fees and living costs.",
    },
  ],
  "u2-l2": [
    {
      id: "u2-l2-e1",
      type: "multiple-choice",
      prompt: "Which sentence best explains HOW tourism boosts local economies?",
      options: [
        "Tourism is important for many countries.",
        "Tourism boosts local economies by creating jobs in hotels and restaurants.",
        "Tourism has many visitors every year.",
      ],
      correctIndex: 1,
      explanation:
        "Using 'by + -ing' ('by creating jobs...') clearly explains the mechanism ('How').",
      naturalExample:
        "Tourism boosts local economies by creating jobs in hotels and restaurants.",
    },
    {
      id: "u2-l2-e2",
      type: "tap-to-build",
      prompt: "Arrange the tiles to explain HOW reading helps learners.",
      tiles: [
        "Reading daily",
        "improves writing",
        "by exposing",
        "learners to natural phrasing.",
      ],
      correctSentence:
        "Reading daily improves writing by exposing learners to natural phrasing.",
      explanation:
        "'By exposing...' explains the exact mechanism behind the improvement.",
      naturalExample:
        "Reading daily improves writing by exposing learners to natural phrasing.",
    },
    {
      id: "u2-l2-e3",
      type: "expand-sentence",
      prompt: "Expand this sentence by explaining HOW it works.",
      baseSentence: "Recycling protects the environment.",
      minWords: 10,
      guidingHint: "Use 'by + -ing' to show how recycling helps.",
      naturalExample:
        "Recycling protects the environment by reducing the amount of plastic waste in landfills.",
    },
  ],
  "u2-l3": [
    {
      id: "u2-l3-e1",
      type: "multiple-choice",
      prompt: "Which option adds a strong, concrete IELTS example?",
      options: [
        "For example, many things happen in cities.",
        "For instance, cities like Singapore invest heavily in efficient metro systems.",
        "For example, transport is very good.",
      ],
      correctIndex: 1,
      explanation:
        "Specific, realistic examples (like Singapore's metro) make your argument convincing.",
      naturalExample:
        "For instance, cities like Singapore invest heavily in efficient metro systems.",
    },
    {
      id: "u2-l3-e2",
      type: "tap-to-build",
      prompt: "Build a sentence that introduces a concrete example.",
      tiles: [
        "For example,",
        "solar panels",
        "can power",
        "rural schools.",
      ],
      correctSentence: "For example, solar panels can power rural schools.",
      explanation:
        "Start with 'For example,' followed by a specific subject and action.",
      naturalExample: "For example, solar panels can power rural schools.",
    },
    {
      id: "u2-l3-e3",
      type: "expand-sentence",
      prompt: "Expand this idea with a concrete example.",
      baseSentence: "Technology helps healthcare.",
      minWords: 10,
      guidingHint: "Add 'For example,' and name a specific tool or service.",
      naturalExample:
        "Technology helps healthcare; for example, video consultations allow rural patients to see doctors.",
    },
  ],
  "u3-l1": [
    {
      id: "u3-l1-e1",
      type: "multiple-choice",
      prompt: "Which sentence shows a clear cause-and-effect chain?",
      options: [
        "Traffic is bad in cities.",
        "Heavy traffic delays commuters, which reduces workplace productivity.",
        "Commuters and traffic are in cities.",
      ],
      correctIndex: 1,
      explanation:
        "A cause-and-effect chain links an immediate effect ('delays commuters') to a broader consequence ('reduces productivity').",
      naturalExample:
        "Heavy traffic delays commuters, which reduces workplace productivity.",
    },
    {
      id: "u3-l1-e2",
      type: "tap-to-build",
      prompt: "Build a cause-and-effect chain sentence.",
      tiles: [
        "Poor sleep",
        "lowers concentration,",
        "which",
        "hurts exam performance.",
      ],
      correctSentence:
        "Poor sleep lowers concentration, which hurts exam performance.",
      explanation:
        "Use ', which' to connect the first effect to its wider consequence.",
      naturalExample:
        "Poor sleep lowers concentration, which hurts exam performance.",
    },
    {
      id: "u3-l1-e3",
      type: "expand-sentence",
      prompt: "Expand this into a cause-and-effect chain.",
      baseSentence: "Air pollution harms health.",
      minWords: 12,
      guidingHint: "Show what happens first, and then what that leads to.",
      naturalExample:
        "Air pollution harms health by irritating the lungs, which increases hospital admissions in winter.",
    },
  ],
  "u3-l2": [
    {
      id: "u3-l2-e1",
      type: "multiple-choice",
      prompt: "Which sentence balances two contrasting views naturally?",
      options: [
        "Online shopping is convenient. However, it can hurt small local shops.",
        "Online shopping is convenient. Therefore, it hurts small shops.",
        "Online shopping is convenient, and however small shops.",
      ],
      correctIndex: 0,
      explanation:
        "'However,' signals a clear contrast between a benefit and a drawback.",
      naturalExample:
        "Online shopping is convenient. However, it can hurt small local shops.",
    },
    {
      id: "u3-l2-e2",
      type: "tap-to-build",
      prompt: "Build a balanced contrasting sentence.",
      tiles: [
        "Although",
        "automation cuts costs,",
        "it may",
        "reduce entry-level jobs.",
      ],
      correctSentence:
        "Although automation cuts costs, it may reduce entry-level jobs.",
      explanation:
        "'Although' acknowledges one side before introducing the contrasting point.",
      naturalExample:
        "Although automation cuts costs, it may reduce entry-level jobs.",
    },
    {
      id: "u3-l2-e3",
      type: "expand-sentence",
      prompt: "Add a contrasting point to this statement.",
      baseSentence: "Working from home offers flexibility.",
      minWords: 12,
      guidingHint: "Use 'However,' or 'Although' to mention a downside.",
      naturalExample:
        "Working from home offers flexibility; however, it can make team collaboration more difficult.",
    },
  ],
  "u3-l3": [
    {
      id: "u3-l3-e1",
      type: "multiple-choice",
      prompt: "Which response develops an idea naturally without repeating words?",
      options: [
        "Sports are good because sports are very good for people who like sports.",
        "Team sports build communication skills because players must coordinate under pressure, which prepares them for workplace teamwork.",
        "Sports are important for everyone in society today.",
      ],
      correctIndex: 1,
      explanation:
        "Combining a reason ('because...') and a consequence ('which...') adds depth and word count naturally.",
      naturalExample:
        "Team sports build communication skills because players must coordinate under pressure, which prepares them for workplace teamwork.",
    },
    {
      id: "u3-l3-e2",
      type: "tap-to-build",
      prompt: "Build a well-developed IELTS sentence.",
      tiles: [
        "Investing in",
        "public libraries",
        "empowers",
        "low-income students",
        "with free resources.",
      ],
      correctSentence:
        "Investing in public libraries empowers low-income students with free resources.",
      explanation:
        "Specific nouns ('public libraries', 'low-income students') add clarity and natural length.",
      naturalExample:
        "Investing in public libraries empowers low-income students with free resources.",
    },
    {
      id: "u3-l3-e3",
      type: "expand-sentence",
      prompt: "Develop this idea into a rich, 40+ word paragraph.",
      baseSentence: "Governments should fund art.",
      minWords: 40,
      guidingHint: "Combine a reason (why), a mechanism (how), and a result (consequence) without repeating 'art'.",
      naturalExample:
        "Governments should fund the arts because cultural programs preserve national heritage and inspire creativity among young people. By subsidizing museums, theaters, and community workshops, policymakers make creative expression accessible to everyone regardless of income, which ultimately strengthens social cohesion and enriches everyday public life.",
    },
  ],
};

import {
  boolean,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: varchar("role", { length: 32 }).notNull().default("user"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: text("user_agent"),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
});

export const accounts = mysqlTable("accounts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  accountId: varchar("account_id", { length: 255 }).notNull(),
  providerId: varchar("provider_id", { length: 255 }).notNull(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verifications = mysqlTable("verifications", {
  id: varchar("id", { length: 64 }).primaryKey(),
  identifier: varchar("identifier", { length: 255 }).notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const userProgress = mysqlTable("user_progress", {
  userId: varchar("user_id", { length: 64 })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  xp: int("xp").notNull().default(0),
  streak: int("streak").notNull().default(0),
  hearts: int("hearts").notNull().default(5),
  heartsUpdatedAt: timestamp("hearts_updated_at").notNull().defaultNow(),
  lastActiveDate: varchar("last_active_date", { length: 32 }),
  completedLessonIds: json("completed_lesson_ids")
    .$type<string[]>()
    .notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const heartTransactions = mysqlTable("heart_transactions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  delta: int("delta").notNull(),
  reason: varchar("reason", { length: 128 }).notNull(),
  actorId: varchar("actor_id", { length: 64 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const mistakeLogs = mysqlTable("mistake_logs", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  lessonId: varchar("lesson_id", { length: 128 }).notNull(),
  category: varchar("category", { length: 128 }).notNull(),
  prompt: text("prompt").notNull(),
  userAnswer: text("user_answer").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userSubscriptions = mysqlTable("user_subscriptions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  tier: mysqlEnum("tier", ["free", "paid", "pro", "academy"])
    .notNull()
    .default("free"),
  status: mysqlEnum("status", ["active", "canceled", "past_due", "trialing"])
    .notNull()
    .default("active"),
  provider: varchar("provider", { length: 32 }),
  providerCustomerId: varchar("provider_customer_id", { length: 255 }),
  providerSubscriptionId: varchar("provider_subscription_id", { length: 255 }),
  providerPriceId: varchar("provider_price_id", { length: 255 }),
  currentPeriodEnd: timestamp("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const paymentEvents = mysqlTable("payment_events", {
  id: varchar("id", { length: 36 }).primaryKey(),
  provider: varchar("provider", { length: 32 }).notNull(),
  providerEventId: varchar("provider_event_id", { length: 255 })
    .notNull()
    .unique(),
  eventType: varchar("event_type", { length: 128 }).notNull(),
  userId: varchar("user_id", { length: 64 }).references(() => users.id, {
    onDelete: "set null",
  }),
  processedAt: timestamp("processed_at").notNull().defaultNow(),
});

export const evaluationUsage = mysqlTable(
  "evaluation_usage",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    subjectKey: varchar("subject_key", { length: 128 }).notNull(),
    periodKey: varchar("period_key", { length: 16 }).notNull(),
    count: int("count").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("evaluation_usage_subject_period_idx").on(
      table.subjectKey,
      table.periodKey,
    ),
  ],
);

export const writingPrompts = mysqlTable("writing_prompts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  taskType: mysqlEnum("task_type", ["task1", "task2"]).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  prompt: text("prompt").notNull(),
  chartData: json("chart_data").$type<Record<string, unknown> | null>(),
  sourceLabel: varchar("source_label", { length: 128 }),
  difficulty: mysqlEnum("difficulty", ["foundation", "standard", "advanced"])
    .notNull()
    .default("standard"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const userFeedback = mysqlTable("user_feedback", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 64 }).references(() => users.id, {
    onDelete: "set null",
  }),
  context: mysqlEnum("context", [
    "post_practice",
    "dashboard_banner",
    "general",
  ]).notNull(),
  rating: int("rating"),
  comment: text("comment"),
  metadata: json("metadata").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userStudyPlans = mysqlTable("user_study_plans", {
  userId: varchar("user_id", { length: 64 })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  testDate: timestamp("test_date").notNull(),
  targetBand: int("target_band").notNull().default(75),
  weeklyHours: int("weekly_hours").notNull().default(6),
  recommendedTier: mysqlEnum("recommended_tier", [
    "free",
    "sprint",
    "pro",
  ]).notNull(),
  scheduleJson: json("schedule_json").$type<Record<string, unknown>>(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const emailPreferences = mysqlTable("email_preferences", {
  userId: varchar("user_id", { length: 64 })
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  progressUpdates: boolean("progress_updates").notNull().default(true),
  personalizedPlans: boolean("personalized_plans").notNull().default(true),
  productUpdates: boolean("product_updates").notNull().default(true),
  unsubscribeToken: varchar("unsubscribe_token", { length: 64 }).notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const emailLogs = mysqlTable("email_logs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: mysqlEnum("category", [
    "progress",
    "personalized_plan",
    "product_update",
  ]).notNull(),
  templateKey: varchar("template_key", { length: 64 }).notNull(),
  providerMessageId: varchar("provider_message_id", { length: 128 }),
  status: mysqlEnum("status", ["sent", "skipped", "failed"]).notNull(),
  metadata: json("metadata").$type<Record<string, unknown> | null>(),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
});

export const bkashTransactions = mysqlTable("bkash_transactions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  paymentId: varchar("payment_id", { length: 128 }).notNull().unique(),
  agreementId: varchar("agreement_id", { length: 128 }),
  trxId: varchar("trx_id", { length: 128 }),
  mode: mysqlEnum("mode", ["0011", "0000"]).notNull(),
  tier: mysqlEnum("tier", ["sprint", "pro"]).notNull(),
  amountBdt: int("amount_bdt").notNull(),
  couponCode: varchar("coupon_code", { length: 32 }),
  status: mysqlEnum("status", [
    "initiated",
    "completed",
    "failed",
    "cancelled",
  ]).notNull(),
  rawResponse: json("raw_response").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const bkashRequests = mysqlTable("bkash_requests", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 64 }).references(() => users.id, {
    onDelete: "set null",
  }),
  email: varchar("email", { length: 255 }).notNull(),
  tier: mysqlEnum("tier", ["sprint", "pro", "pass_30d"]).notNull(),
  mode: mysqlEnum("mode", ["0011", "0000"]).notNull().default("0011"),
  amountBdt: int("amount_bdt").notNull(),
  couponCode: varchar("coupon_code", { length: 32 }),
  status: mysqlEnum("status", ["pending", "contacted", "paid", "cancelled"])
    .notNull()
    .default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const coupons = mysqlTable("coupons", {
  code: varchar("code", { length: 32 }).primaryKey(),
  discountPercent: int("discount_percent").notNull(),
  applicableTier: mysqlEnum("applicable_tier", [
    "sprint",
    "pro",
    "all",
  ]).notNull(),
  maxUses: int("max_uses"),
  usedCount: int("used_count").notNull().default(0),
  expiresAt: timestamp("expires_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const lessonExerciseProgress = mysqlTable(
  "lesson_exercise_progress",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: varchar("lesson_id", { length: 64 }).notNull(),
    exerciseId: varchar("exercise_id", { length: 64 }).notNull(),
    passed: boolean("passed").notNull().default(false),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("lesson_exercise_progress_user_lesson_ex_idx").on(
      table.userId,
      table.lessonId,
      table.exerciseId,
    ),
  ],
);

export const aiGeneratedExercises = mysqlTable(
  "ai_generated_exercises",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: varchar("lesson_id", { length: 64 }).notNull(),
    exerciseId: varchar("exercise_id", { length: 64 }).notNull(),
    exerciseType: mysqlEnum("exercise_type", [
      "multiple-choice",
      "tap-to-build",
      "expand-sentence",
    ]).notNull(),
    payload: json("payload").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("ai_generated_exercises_user_lesson_ex_idx").on(
      table.userId,
      table.lessonId,
      table.exerciseId,
    ),
  ],
);

export const organizations = mysqlTable("organizations", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  ownerId: varchar("owner_id", { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  seatLimit: int("seat_limit").notNull().default(5),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const organizationMembers = mysqlTable(
  "organization_members",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    organizationId: varchar("organization_id", { length: 64 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: mysqlEnum("role", ["owner", "admin", "member"])
      .notNull()
      .default("member"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("organization_members_org_user_idx").on(
      table.organizationId,
      table.userId,
    ),
  ],
);

export const organizationUsage = mysqlTable(
  "organization_usage",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    organizationId: varchar("organization_id", { length: 64 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    periodKey: varchar("period_key", { length: 16 }).notNull(),
    count: int("count").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("organization_usage_org_period_idx").on(
      table.organizationId,
      table.periodKey,
    ),
  ],
);

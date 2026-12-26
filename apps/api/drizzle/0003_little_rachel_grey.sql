CREATE TABLE `ai_generated_exercises` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`lesson_id` varchar(64) NOT NULL,
	`exercise_id` varchar(64) NOT NULL,
	`exercise_type` enum('multiple-choice','tap-to-build','expand-sentence') NOT NULL,
	`payload` json NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_generated_exercises_id` PRIMARY KEY(`id`),
	CONSTRAINT `ai_generated_exercises_user_lesson_ex_idx` UNIQUE(`user_id`,`lesson_id`,`exercise_id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_exercise_progress` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`lesson_id` varchar(64) NOT NULL,
	`exercise_id` varchar(64) NOT NULL,
	`passed` boolean NOT NULL DEFAULT false,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lesson_exercise_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `lesson_exercise_progress_user_lesson_ex_idx` UNIQUE(`user_id`,`lesson_id`,`exercise_id`)
);
--> statement-breakpoint
CREATE TABLE `organization_members` (
	`id` varchar(64) NOT NULL,
	`organization_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`role` enum('owner','admin','member') NOT NULL DEFAULT 'member',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organization_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `organization_members_org_user_idx` UNIQUE(`organization_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `organization_usage` (
	`id` varchar(64) NOT NULL,
	`organization_id` varchar(64) NOT NULL,
	`period_key` varchar(16) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organization_usage_id` PRIMARY KEY(`id`),
	CONSTRAINT `organization_usage_org_period_idx` UNIQUE(`organization_id`,`period_key`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` varchar(64) NOT NULL,
	`name` varchar(255) NOT NULL,
	`owner_id` varchar(64) NOT NULL,
	`seat_limit` int NOT NULL DEFAULT 5,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `user_subscriptions` MODIFY COLUMN `tier` enum('free','paid','pro','academy') NOT NULL DEFAULT 'free';--> statement-breakpoint
ALTER TABLE `ai_generated_exercises` ADD CONSTRAINT `ai_generated_exercises_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lesson_exercise_progress` ADD CONSTRAINT `lesson_exercise_progress_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `organization_members` ADD CONSTRAINT `organization_members_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `organization_members` ADD CONSTRAINT `organization_members_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `organization_usage` ADD CONSTRAINT `organization_usage_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `organizations` ADD CONSTRAINT `organizations_owner_id_users_id_fk` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
CREATE TABLE `bkash_transactions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`payment_id` varchar(128) NOT NULL,
	`agreement_id` varchar(128),
	`trx_id` varchar(128),
	`mode` enum('0011','0000') NOT NULL,
	`tier` enum('sprint','pro') NOT NULL,
	`amount_bdt` int NOT NULL,
	`coupon_code` varchar(32),
	`status` enum('initiated','completed','failed','cancelled') NOT NULL,
	`raw_response` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bkash_transactions_id` PRIMARY KEY(`id`),
	CONSTRAINT `bkash_transactions_payment_id_unique` UNIQUE(`payment_id`)
);
--> statement-breakpoint
CREATE TABLE `coupons` (
	`code` varchar(32) NOT NULL,
	`discount_percent` int NOT NULL,
	`applicable_tier` enum('sprint','pro','all') NOT NULL,
	`max_uses` int,
	`used_count` int NOT NULL DEFAULT 0,
	`expires_at` timestamp,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `coupons_code` PRIMARY KEY(`code`)
);
--> statement-breakpoint
CREATE TABLE `email_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`category` enum('progress','personalized_plan','product_update') NOT NULL,
	`template_key` varchar(64) NOT NULL,
	`provider_message_id` varchar(128),
	`status` enum('sent','skipped','failed') NOT NULL,
	`metadata` json,
	`sent_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_preferences` (
	`user_id` varchar(64) NOT NULL,
	`progress_updates` boolean NOT NULL DEFAULT true,
	`personalized_plans` boolean NOT NULL DEFAULT true,
	`product_updates` boolean NOT NULL DEFAULT true,
	`unsubscribe_token` varchar(64) NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_preferences_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `heart_transactions` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`delta` int NOT NULL,
	`reason` varchar(128) NOT NULL,
	`actor_id` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `heart_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_feedback` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64),
	`context` enum('post_practice','dashboard_banner','general') NOT NULL,
	`rating` int,
	`comment` text,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_feedback_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_study_plans` (
	`user_id` varchar(64) NOT NULL,
	`test_date` timestamp NOT NULL,
	`target_band` int NOT NULL DEFAULT 75,
	`weekly_hours` int NOT NULL DEFAULT 6,
	`recommended_tier` enum('free','sprint','pro') NOT NULL,
	`schedule_json` json,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_study_plans_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `writing_prompts` (
	`id` varchar(64) NOT NULL,
	`task_type` enum('task1','task2') NOT NULL,
	`category` varchar(64) NOT NULL,
	`title` varchar(255) NOT NULL,
	`prompt` text NOT NULL,
	`chart_data` json,
	`source_label` varchar(128),
	`difficulty` enum('foundation','standard','advanced') NOT NULL DEFAULT 'standard',
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `writing_prompts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `user_progress` ADD `hearts_updated_at` timestamp DEFAULT (now()) NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `role` varchar(32) DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE `bkash_transactions` ADD CONSTRAINT `bkash_transactions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_logs` ADD CONSTRAINT `email_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_preferences` ADD CONSTRAINT `email_preferences_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `heart_transactions` ADD CONSTRAINT `heart_transactions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_feedback` ADD CONSTRAINT `user_feedback_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_study_plans` ADD CONSTRAINT `user_study_plans_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
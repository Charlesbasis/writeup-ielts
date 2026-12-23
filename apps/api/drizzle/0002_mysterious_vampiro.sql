CREATE TABLE `bkash_requests` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64),
	`email` varchar(255) NOT NULL,
	`tier` enum('sprint','pro') NOT NULL,
	`mode` enum('0011','0000') NOT NULL DEFAULT '0011',
	`amount_bdt` int NOT NULL,
	`coupon_code` varchar(32),
	`status` enum('pending','contacted','paid','cancelled') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bkash_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `bkash_requests` ADD CONSTRAINT `bkash_requests_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;
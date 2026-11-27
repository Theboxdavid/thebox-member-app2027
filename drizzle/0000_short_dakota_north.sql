CREATE TABLE `member_holds` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`pass_id` text NOT NULL,
	`class_date` text NOT NULL,
	`requested_at` text NOT NULL,
	`reason` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_holds_pass_date_idx` ON `member_holds` (`member_id`,`pass_id`,`class_date`);--> statement-breakpoint
CREATE TABLE `member_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `member_sessions_expiry_idx` ON `member_sessions` (`expires_at`);
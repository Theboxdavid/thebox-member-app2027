CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `member_passes` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`data_json` text NOT NULL,
	`created_at` text NOT NULL,
	`operation_key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_passes_operation_idx` ON `member_passes` (`operation_key`);--> statement-breakpoint
CREATE INDEX `member_passes_member_idx` ON `member_passes` (`member_id`);--> statement-breakpoint
CREATE TABLE `member_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`login_id` text,
	`salt` text,
	`password_hash` text,
	`data_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`baseline_json` text NOT NULL,
	`updated_at` text NOT NULL,
	`last_operation` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_profiles_phone_idx` ON `member_profiles` (`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `member_profiles_login_idx` ON `member_profiles` (`login_id`);--> statement-breakpoint
ALTER TABLE `member_holds` ADD `cancelled_at` text;
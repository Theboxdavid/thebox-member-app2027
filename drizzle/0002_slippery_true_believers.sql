CREATE TABLE `member_attendance` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`class_date` text NOT NULL,
	`pass_id` text NOT NULL,
	`status` text NOT NULL,
	`recorded_by` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_attendance_date_idx` ON `member_attendance` (`member_id`,`class_date`);--> statement-breakpoint
CREATE INDEX `member_attendance_member_idx` ON `member_attendance` (`member_id`);--> statement-breakpoint
CREATE TABLE `member_teachers` (
	`member_id` text NOT NULL,
	`teacher_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_teachers_unique_idx` ON `member_teachers` (`member_id`,`teacher_id`);--> statement-breakpoint
CREATE INDEX `member_teachers_teacher_idx` ON `member_teachers` (`teacher_id`);
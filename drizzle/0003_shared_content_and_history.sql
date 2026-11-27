CREATE TABLE `member_balance_audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` text NOT NULL,
	`before_pass_id` text,
	`after_pass_id` text,
	`before_paid` integer,
	`after_paid` integer,
	`before_remaining` integer,
	`after_remaining` integer,
	`source` text NOT NULL,
	`changed_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `balance_audit_member_idx` ON `member_balance_audit` (`member_id`,`id`);--> statement-breakpoint
CREATE TABLE `gallery_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`client_key` text NOT NULL,
	`object_key` text NOT NULL,
	`content_type` text NOT NULL,
	`caption` text DEFAULT '' NOT NULL,
	`uploaded_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gallery_photos_client_key_idx` ON `gallery_photos` (`client_key`);--> statement-breakpoint
CREATE TABLE `shared_content` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER member_balance_audit_update AFTER UPDATE OF data_json ON member_profiles
WHEN json_extract(OLD.data_json,'$.paidCount') IS NOT json_extract(NEW.data_json,'$.paidCount')
 OR json_extract(OLD.data_json,'$.remainingCount') IS NOT json_extract(NEW.data_json,'$.remainingCount')
 OR json_extract(OLD.data_json,'$.passId') IS NOT json_extract(NEW.data_json,'$.passId')
BEGIN
 INSERT INTO member_balance_audit (member_id,before_pass_id,after_pass_id,before_paid,after_paid,before_remaining,after_remaining,source,changed_at)
 VALUES (NEW.id,json_extract(OLD.data_json,'$.passId'),json_extract(NEW.data_json,'$.passId'),json_extract(OLD.data_json,'$.paidCount'),json_extract(NEW.data_json,'$.paidCount'),json_extract(OLD.data_json,'$.remainingCount'),json_extract(NEW.data_json,'$.remainingCount'),
 CASE WHEN NEW.last_operation LIKE 'sheet:%' THEN 'sheet' WHEN NEW.last_operation LIKE 'admin-balance:%' THEN 'admin_balance' WHEN NEW.last_operation LIKE 'admin-renew:%' THEN 'admin_renew' ELSE 'other' END,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
--> statement-breakpoint
CREATE TRIGGER member_balance_audit_insert AFTER INSERT ON member_profiles
WHEN json_extract(NEW.data_json,'$.paidCount') IS NOT NULL OR json_extract(NEW.data_json,'$.remainingCount') IS NOT NULL
BEGIN
 INSERT INTO member_balance_audit (member_id,after_pass_id,after_paid,after_remaining,source,changed_at)
 VALUES (NEW.id,json_extract(NEW.data_json,'$.passId'),json_extract(NEW.data_json,'$.paidCount'),json_extract(NEW.data_json,'$.remainingCount'),CASE WHEN NEW.last_operation LIKE 'sheet:%' THEN 'sheet' ELSE 'initial' END,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;

CREATE TABLE `topic_documents` (
 `id` text PRIMARY KEY NOT NULL,
 `file_name` text NOT NULL,
 `byte_size` integer NOT NULL,
 `content_hash` text NOT NULL,
 `object_key` text NOT NULL,
 `uploaded_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `topic_documents_hash_idx` ON `topic_documents` (`content_hash`);
--> statement-breakpoint
CREATE UNIQUE INDEX `topic_documents_object_idx` ON `topic_documents` (`object_key`);

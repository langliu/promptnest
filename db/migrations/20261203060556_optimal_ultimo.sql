CREATE TABLE `models` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`vendor` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `models` (`id`, `label`, `vendor`, `sort_order`, `created_at`, `updated_at`) VALUES
	('gpt-image-2', 'GPT-Image 2.0', 'OpenAI', 0, unixepoch(), unixepoch()),
	('nano-banana-2', 'Nano Banana 2', 'Google', 1, unixepoch(), unixepoch()),
	('grok-image-1.5', 'Grok-Image 1.5', 'xAI', 2, unixepoch(), unixepoch()),
	('seedream-5', 'Seedream 5.0', 'ByteDance', 3, unixepoch(), unixepoch()),
	('qwen-image-2', 'Qwen-Image 2.0', 'Alibaba', 4, unixepoch(), unixepoch());

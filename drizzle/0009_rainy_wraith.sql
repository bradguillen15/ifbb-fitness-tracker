-- Costa Rica is the only federation. The row has to exist before the new foreign keys,
-- and existing users and teams pick up 'CR' from the column default, so no session is rewritten.
CREATE TABLE `countries` (
	`code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `countries` (`code`, `name`) VALUES ('CR', 'Costa Rica');
--> statement-breakpoint
ALTER TABLE `teams` ADD `country_code` text DEFAULT 'CR' NOT NULL REFERENCES countries(code);--> statement-breakpoint
CREATE INDEX `teams_country_idx` ON `teams` (`country_code`);--> statement-breakpoint
ALTER TABLE `users` ADD `country_code` text DEFAULT 'CR' NOT NULL REFERENCES countries(code);--> statement-breakpoint
CREATE INDEX `users_country_idx` ON `users` (`country_code`);
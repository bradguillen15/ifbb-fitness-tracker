-- Teams and team sessions lose their sex and category labels. `team_sessions.category_id` and
-- `teams.category_id` are foreign keys, which SQLite cannot drop with ALTER TABLE ... DROP COLUMN,
-- so both tables are rebuilt (same pattern as 0002). The migrator turns foreign keys off for the
-- run, so the rebuild neither cascades into team_members / team_invitations nor nulls
-- sessions.team_session_id; every row is copied as is.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_teams` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_teams`("id", "name", "created_at") SELECT "id", "name", "created_at" FROM `teams`;--> statement-breakpoint
DROP TABLE `teams`;--> statement-breakpoint
ALTER TABLE `__new_teams` RENAME TO `teams`;--> statement-breakpoint
CREATE TABLE `__new_team_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`team_id` text NOT NULL,
	`date` text NOT NULL,
	`name` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_team_sessions`("id", "team_id", "date", "name", "created_at") SELECT "id", "team_id", "date", "name", "created_at" FROM `team_sessions`;--> statement-breakpoint
DROP TABLE `team_sessions`;--> statement-breakpoint
ALTER TABLE `__new_team_sessions` RENAME TO `team_sessions`;--> statement-breakpoint
CREATE INDEX `team_sessions_team_date_idx` ON `team_sessions` (`team_id`,`date`);--> statement-breakpoint
PRAGMA foreign_keys=ON;

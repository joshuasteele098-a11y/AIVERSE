CREATE TABLE `creators` (
	`uid` text PRIMARY KEY NOT NULL,
	`handle` text NOT NULL,
	`bio` text NOT NULL,
	`support` text NOT NULL,
	`trial` integer,
	`tier` text,
	`color` text,
	`tokens` integer DEFAULT 100 NOT NULL
);

--> statement-breakpoint
CREATE UNIQUE INDEX `creators_handle_unique` ON `creators` (`handle`);
--> statement-breakpoint
CREATE TABLE `posts` (
	`id` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`description` text NOT NULL,
	`data` text NOT NULL,
	`media` text NOT NULL,
	`stamp` integer NOT NULL
);

--> statement-breakpoint
CREATE TABLE `reactions` (
	`uid` text NOT NULL,
	`target` text NOT NULL,
	`kind` text NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`uid`, `target`, `kind`)
);

--> statement-breakpoint
CREATE TABLE `gifts` (
	`id` text PRIMARY KEY NOT NULL,
	`sender` text NOT NULL,
	`receiver` text NOT NULL,
	`post` text NOT NULL,
	`amount` integer NOT NULL,
	`stamp` integer NOT NULL
);


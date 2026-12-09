-- The dex entry is now a person with an occasion ("Petra · Geburtstag", "Michael · Weihnachten"),
-- stored in events. Every idea belongs to one of them (event_id). Birthdays keep their date on the
-- person, so their events have no date; other occasions may go without one too.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`person_id` integer NOT NULL,
	`occasion` text DEFAULT 'anytime' NOT NULL,
	`title` text,
	`date` text,
	`yearly` integer DEFAULT true NOT NULL,
	`created_by` integer,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_events`("id", "person_id", "occasion", "title", "date", "yearly", "created_by", "created_at") SELECT "id", "person_id", "occasion", "title", "date", "yearly", "created_by", "created_at" FROM `events`;--> statement-breakpoint
DROP TABLE `events`;--> statement-breakpoint
ALTER TABLE `__new_events` RENAME TO `events`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `events_person` ON `events` (`person_id`);--> statement-breakpoint
ALTER TABLE `ideas` ADD `event_id` integer REFERENCES events(id) ON DELETE cascade;--> statement-breakpoint
CREATE INDEX `ideas_event` ON `ideas` (`event_id`);--> statement-breakpoint
-- An entry for every person and occasion that has ideas (ideas without occasion: "Einfach so"),
-- unless the person already has an event for it. Christmas and Valentine's Day get their date.
INSERT INTO `events` (`person_id`, `occasion`, `date`, `yearly`, `created_by`)
SELECT i.person_id, coalesce(i.occasion, 'anytime'),
	CASE coalesce(i.occasion, 'anytime') WHEN 'christmas' THEN '12-24' WHEN 'valentine' THEN '02-14' END,
	1, p.owner_id
FROM `ideas` i JOIN `persons` p ON p.id = i.person_id
WHERE NOT EXISTS (
	SELECT 1 FROM `events` e WHERE e.person_id = i.person_id AND e.occasion = coalesce(i.occasion, 'anytime')
)
GROUP BY i.person_id, coalesce(i.occasion, 'anytime');
--> statement-breakpoint
-- Everyone with a birthday gets a birthday entry.
INSERT INTO `events` (`person_id`, `occasion`, `date`, `yearly`, `created_by`)
SELECT p.id, 'birthday', NULL, 1, p.owner_id FROM `persons` p
WHERE p.birthday IS NOT NULL
	AND NOT EXISTS (SELECT 1 FROM `events` e WHERE e.person_id = p.id AND e.occasion = 'birthday');
--> statement-breakpoint
UPDATE `ideas` SET `event_id` = (
	SELECT MIN(e.id) FROM `events` e
	WHERE e.person_id = ideas.person_id AND e.occasion = coalesce(ideas.occasion, 'anytime')
);
--> statement-breakpoint
ALTER TABLE `ideas` DROP COLUMN `occasion`;

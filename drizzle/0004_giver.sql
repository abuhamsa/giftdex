ALTER TABLE `ideas` ADD `giver` text;--> statement-breakpoint
-- The giver is searchable too ("Oma" finds what she gives).
DROP TRIGGER `ideas_search_ai`;
--> statement-breakpoint
DROP TRIGGER `ideas_search_au`;
--> statement-breakpoint
CREATE TRIGGER `ideas_search_ai` AFTER INSERT ON `ideas` BEGIN
	INSERT INTO search_idx (kind, ref_id, person_id, title, body) VALUES (
		'i', new.id, new.person_id, new.title,
		coalesce(new.description, '') || ' ' || coalesce(new.site, '') || ' ' || coalesce(new.giver, '')
	);
END;
--> statement-breakpoint
CREATE TRIGGER `ideas_search_au` AFTER UPDATE OF title, description, site, giver, person_id ON `ideas` BEGIN
	DELETE FROM search_idx WHERE kind = 'i' AND ref_id = old.id;
	INSERT INTO search_idx (kind, ref_id, person_id, title, body) VALUES (
		'i', new.id, new.person_id, new.title,
		coalesce(new.description, '') || ' ' || coalesce(new.site, '') || ' ' || coalesce(new.giver, '')
	);
END;

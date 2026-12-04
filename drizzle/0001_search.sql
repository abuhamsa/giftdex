-- Global search: one FTS5 index over persons and ideas, kept up to date by triggers.
-- Access is checked when querying (join on persons), never here.
CREATE VIRTUAL TABLE `search_idx` USING fts5(
	kind UNINDEXED,
	ref_id UNINDEXED,
	person_id UNINDEXED,
	title,
	body,
	tokenize = 'unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER `persons_search_ai` AFTER INSERT ON `persons` BEGIN
	INSERT INTO search_idx (kind, ref_id, person_id, title, body) VALUES (
		'p', new.id, new.id,
		new.name || ' ' || coalesce(new.nickname, ''),
		coalesce(new.likes, '') || ' ' || coalesce(new.notes, '') || ' ' || coalesce(new.has_already, '')
	);
END;
--> statement-breakpoint
CREATE TRIGGER `persons_search_au` AFTER UPDATE ON `persons` BEGIN
	DELETE FROM search_idx WHERE kind = 'p' AND ref_id = old.id;
	INSERT INTO search_idx (kind, ref_id, person_id, title, body) VALUES (
		'p', new.id, new.id,
		new.name || ' ' || coalesce(new.nickname, ''),
		coalesce(new.likes, '') || ' ' || coalesce(new.notes, '') || ' ' || coalesce(new.has_already, '')
	);
END;
--> statement-breakpoint
CREATE TRIGGER `persons_search_ad` AFTER DELETE ON `persons` BEGIN
	DELETE FROM search_idx WHERE person_id = old.id;
END;
--> statement-breakpoint
CREATE TRIGGER `ideas_search_ai` AFTER INSERT ON `ideas` BEGIN
	INSERT INTO search_idx (kind, ref_id, person_id, title, body) VALUES (
		'i', new.id, new.person_id, new.title,
		coalesce(new.description, '') || ' ' || coalesce(new.site, '')
	);
END;
--> statement-breakpoint
CREATE TRIGGER `ideas_search_au` AFTER UPDATE OF title, description, site, person_id ON `ideas` BEGIN
	DELETE FROM search_idx WHERE kind = 'i' AND ref_id = old.id;
	INSERT INTO search_idx (kind, ref_id, person_id, title, body) VALUES (
		'i', new.id, new.person_id, new.title,
		coalesce(new.description, '') || ' ' || coalesce(new.site, '')
	);
END;
--> statement-breakpoint
CREATE TRIGGER `ideas_search_ad` AFTER DELETE ON `ideas` BEGIN
	DELETE FROM search_idx WHERE kind = 'i' AND ref_id = old.id;
END;

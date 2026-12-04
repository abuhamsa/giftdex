// Global search over persons and ideas (FTS5 index search_idx). Only entries the user may see.
import { CAN_SEE } from './access';
import { sqlite } from './db';

export interface SearchHit {
	kind: 'person' | 'idea';
	id: number;
	personId: number;
	personName: string;
	personEmoji: string;
	title: string;
	snippet: string;
	category: string | null;
	image: string | null;
	status: string | null;
}

/** Turns user input into a safe FTS5 query: every word as a quoted prefix term, all must match. */
export function ftsQuery(input: string): string | null {
	const words = input
		.normalize('NFC')
		.split(/[\s"'()*:^+\-.,;!?]+/u)
		.map((w) => w.trim())
		.filter((w) => w.length > 0)
		.slice(0, 8);
	if (!words.length) return null;
	return words.map((w) => `"${w.replace(/"/g, '')}"*`).join(' ');
}

export function search(uid: number, input: string, limit = 50): SearchHit[] {
	const match = ftsQuery(input);
	if (!match) return [];
	const rows = sqlite()
		.prepare(
			`SELECT s.kind AS k, s.ref_id AS id, p.id AS personId, p.name AS personName, p.emoji AS personEmoji,
			   s.title AS title, snippet(search_idx, 4, '«', '»', '…', 12) AS snippet,
			   i.category AS category, i.image AS image, i.status AS status
			 FROM search_idx s
			 JOIN persons p ON p.id = s.person_id
			 LEFT JOIN ideas i ON s.kind = 'i' AND i.id = s.ref_id
			 WHERE search_idx MATCH @match AND ${CAN_SEE}
			 ORDER BY (s.kind = 'p') DESC, bm25(search_idx, 0, 0, 0, 10, 1)
			 LIMIT @limit`
		)
		.all({ uid, match, limit }) as (Omit<SearchHit, 'kind'> & { k: string })[];
	return rows.map(({ k, ...r }) => ({ ...r, kind: k === 'p' ? 'person' : 'idea' }));
}

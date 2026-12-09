import { describe, expect, it } from 'vitest';
import { AccessError } from '#lib/server/access.ts';
import {
	addComment,
	createIdea,
	deleteIdea,
	getIdea,
	giverSuggestions,
	listIdeas,
	rate,
	setFavorite,
	setStatus,
	updateIdea
} from '#lib/server/ideas.ts';
import {
	ShareError,
	createPerson,
	deletePerson,
	getPerson,
	listPersons,
	removeShare,
	setLinkedUser,
	setShare,
	updatePerson
} from '#lib/server/persons.ts';
import { search } from '#lib/server/search.ts';
import { entry, ideaInput, personInput, user } from './helpers';

function setup() {
	const jana = user('Jana');
	const tom = user('Tom');
	const mama = user('Mama');
	const stranger = user('Fremd');
	const pid = createPerson(jana.id, personInput('Mama', { likes: 'Orchideen und Krimis' }));
	const eid = entry(jana.id, pid, 'birthday');
	const iid = createIdea(jana.id, eid, ideaInput('Kaffeemaschine', { priceCents: 19900 }));
	return { jana, tom, mama, stranger, pid, eid, iid };
}

describe('access', () => {
	it('keeps persons private until shared', () => {
		const { jana, tom, pid, eid, iid } = setup();
		expect(listPersons(jana.id)).toHaveLength(1);
		expect(listPersons(tom.id)).toHaveLength(0);
		expect(getPerson(tom.id, pid)).toBeNull();
		expect(getIdea(tom.id, iid)).toBeNull();
		expect(() => rate(tom.id, iid, 5)).toThrow(AccessError);
		expect(() => createIdea(tom.id, eid, ideaInput('x'))).toThrow(AccessError);
	});

	it('lets viewers collaborate but not edit others', () => {
		const { jana, tom, pid, eid, iid } = setup();
		setShare(jana.id, pid, tom.id, 'view');
		expect(getPerson(tom.id, pid)?.role).toBe('view');
		const own = createIdea(tom.id, eid, ideaInput('Buch'));
		rate(tom.id, iid, 4);
		setFavorite(tom.id, iid, true);
		addComment(tom.id, iid, 'Gute Idee!');
		setStatus(tom.id, iid, 'reserved');
		const seen = getIdea(tom.id, iid)!;
		expect(seen.status).toBe('reserved');
		expect(seen.statusByName).toBe('Tom');
		expect(seen.favorite).toBe(true);
		expect(getIdea(jana.id, iid)!.favorite).toBe(false); // favorites are personal
		expect(getIdea(jana.id, iid)!.avgRating).toBe(4);
		expect(() => updateIdea(tom.id, iid, ideaInput('Anders'))).toThrow(AccessError);
		expect(() => deleteIdea(tom.id, iid)).toThrow(AccessError);
		expect(() => updatePerson(tom.id, pid, personInput('X'))).toThrow(AccessError);
		updateIdea(tom.id, own, ideaInput('Buch 2')); // own idea is fine
		expect(() => deletePerson(tom.id, pid)).toThrow(AccessError);
		expect(() => setShare(tom.id, pid, jana.id, 'edit')).toThrow(AccessError);
	});

	it('protects reservations of others from viewers, but not from editors', () => {
		const { jana, tom, stranger, pid, iid } = setup();
		setShare(jana.id, pid, tom.id, 'view');
		setShare(jana.id, pid, stranger.id, 'edit');
		setStatus(jana.id, iid, 'reserved');
		expect(() => setStatus(tom.id, iid, 'idea')).toThrow(AccessError);
		setStatus(stranger.id, iid, 'bought');
		expect(getIdea(jana.id, iid)!.status).toBe('bought');
	});

	it('editors can edit person and ideas', () => {
		const { jana, tom, pid, iid } = setup();
		setShare(jana.id, pid, tom.id, 'edit');
		updatePerson(tom.id, pid, personInput('Mami'));
		updateIdea(tom.id, iid, ideaInput('Espressomaschine'));
		expect(getIdea(jana.id, iid)!.title).toBe('Espressomaschine');
		expect(() => deletePerson(tom.id, pid)).toThrow(AccessError);
	});

	it('hides the person from their own linked account, even when shared', () => {
		const { jana, mama, pid, iid } = setup();
		setShare(jana.id, pid, mama.id, 'view');
		expect(getPerson(mama.id, pid)).not.toBeNull();
		setLinkedUser(jana.id, pid, mama.id);
		expect(getPerson(mama.id, pid)).toBeNull();
		expect(getIdea(mama.id, iid)).toBeNull();
		expect(listIdeas(mama.id)).toHaveLength(0);
		expect(search(mama.id, 'Kaffee')).toHaveLength(0);
		expect(() => setShare(jana.id, pid, mama.id, 'view')).toThrow(ShareError);
		expect(() => setLinkedUser(jana.id, pid, jana.id)).toThrow(ShareError);
	});

	it('removing a share or leaving takes access away', () => {
		const { jana, tom, pid } = setup();
		setShare(jana.id, pid, tom.id, 'view');
		removeShare(tom.id, pid, tom.id);
		expect(getPerson(tom.id, pid)).toBeNull();
		setShare(jana.id, pid, tom.id, 'view');
		removeShare(jana.id, pid, tom.id);
		expect(getPerson(tom.id, pid)).toBeNull();
	});
});

describe('search', () => {
	it('finds persons and ideas by prefix, without accents, only with access', () => {
		const { jana, tom, stranger, pid, eid } = setup();
		createIdea(jana.id, eid, ideaInput('Crème brûlée Set', { description: 'Mit Brenner' }));
		expect(search(jana.id, 'kaff').map((h) => h.title)).toEqual(['Kaffeemaschine']);
		expect(search(jana.id, 'creme').map((h) => h.title)).toEqual(['Crème brûlée Set']);
		expect(search(jana.id, 'brenner')).toHaveLength(1);
		expect(search(jana.id, 'orchid')[0]).toMatchObject({ kind: 'person', personId: pid });
		expect(search(stranger.id, 'kaff')).toHaveLength(0);
		setShare(jana.id, pid, tom.id, 'view');
		expect(search(tom.id, 'kaff')).toHaveLength(1);
	});

	it('keeps the index up to date and survives odd input', () => {
		const { jana, pid, iid } = setup();
		updateIdea(jana.id, iid, ideaInput('Teekanne'));
		expect(search(jana.id, 'kaffee')).toHaveLength(0);
		expect(search(jana.id, 'teek')).toHaveLength(1);
		expect(search(jana.id, '"*) (^ -')).toEqual([]);
		expect(search(jana.id, 'NEAR("tee')).toHaveLength(0);
		deletePerson(jana.id, pid);
		expect(search(jana.id, 'teek')).toHaveLength(0);
	});
});

describe('status', () => {
	it('records the gift date and resets cleanly', () => {
		const { jana, iid } = setup();
		setStatus(jana.id, iid, 'gifted', '2026-12-24');
		expect(getIdea(jana.id, iid)).toMatchObject({ status: 'gifted', giftedOn: '2026-12-24' });
		setStatus(jana.id, iid, 'idea');
		expect(getIdea(jana.id, iid)).toMatchObject({ status: 'idea', giftedOn: null, statusBy: null });
	});
});

describe('giver', () => {
	it('is saved, searchable and suggested only to those who see the ideas', () => {
		const { jana, tom, mama, stranger, pid, iid } = setup();
		updateIdea(jana.id, iid, ideaInput('Kaffeemaschine', { giver: 'Oma Rösli' }));
		expect(getIdea(jana.id, iid)?.giver).toBe('Oma Rösli');
		expect(search(jana.id, 'rosli').map((h) => h.title)).toEqual(['Kaffeemaschine']);
		const kid = createPerson(jana.id, personInput('Lena'));
		const kidXmas = entry(jana.id, kid, 'christmas');
		createIdea(jana.id, kidXmas, ideaInput('Velo', { giver: 'Gotti' }));
		createIdea(jana.id, kidXmas, ideaInput('Helm', { giver: 'gotti' }));
		setShare(jana.id, kid, tom.id, 'view');
		// members first, then givers of this person, then the others; no duplicates by case
		expect(giverSuggestions(jana.id, kid)).toEqual(['Jana', 'Tom', 'Gotti', 'Oma Rösli']);
		// Tom only sees Lena's ideas, not Mama's
		expect(giverSuggestions(tom.id, kid)).toEqual(['Jana', 'Tom', 'Gotti']);
		expect(giverSuggestions(stranger.id, pid)).toEqual([]);
		// surprise protection: Mama's own account learns nothing
		setLinkedUser(jana.id, pid, mama.id);
		expect(giverSuggestions(mama.id, pid)).toEqual([]);
	});
});

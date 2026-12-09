<script lang="ts">
	// List of idea cards with sorting, grouping and filters. Everything happens in the browser;
	// the settings are kept in the URL, so "back" and shared links show the same view.
	import { page } from '$app/state';
	import { setQuery } from '#lib/url.ts';
	import {
		CATEGORIES,
		CATEGORY,
		OCCASION,
		OCCASIONS,
		STATUS,
		STATUSES,
		occasionLabel
	} from '#lib/catalog.ts';
	import type { IdeaView } from '#lib/server/ideas.ts';
	import IdeaCard from './IdeaCard.svelte';
	import Mascot from './Mascot.svelte';
	import { ArrowDownUp, Filter, LayoutGrid, Plus, X } from '@lucide/svelte';

	let {
		ideas,
		showPerson = false,
		addHref = null
	}: {
		ideas: IdeaView[];
		/** ideas of several entries: person and occasion on the cards, filters and groups for them */
		showPerson?: boolean;
		/** shows a "new idea" tile at the start of the list */
		addHref?: string | null;
	} = $props();

	/** filter value for ideas nobody gives yet */
	const NO_GIVER = '-';

	const q = page.url.searchParams;
	let sort = $state(q.get('sort') ?? 'new');
	let group = $state(q.get('group') ?? 'none');
	let status = $state(q.get('status') ?? 'open');
	let occasion = $state(q.get('occasion') ?? '');
	let cat = $state(q.get('cat') ?? '');
	let person = $state(q.get('person') ?? '');
	let giver = $state(q.get('giver') ?? '');
	let favOnly = $state(q.get('fav') === '1');
	let maxPrice = $state(q.get('max') ?? '');
	let showFilters = $state(
		!!(
			q.get('occasion') ||
			q.get('cat') ||
			q.get('person') ||
			q.get('giver') ||
			q.get('fav') ||
			q.get('max') ||
			(q.get('status') && q.get('status') !== 'open')
		)
	);

	$effect(() => {
		setQuery(
			{
				sort,
				group,
				status,
				occasion,
				cat,
				person,
				giver,
				fav: favOnly ? '1' : '',
				max: String(maxPrice ?? '')
			},
			{ sort: 'new', group: 'none', status: 'open' }
		);
	});

	const activeFilters = $derived(
		(status !== 'open' ? 1 : 0) +
			(occasion ? 1 : 0) +
			(cat ? 1 : 0) +
			(person ? 1 : 0) +
			(giver ? 1 : 0) +
			(favOnly ? 1 : 0) +
			(maxPrice ? 1 : 0)
	);

	function resetFilters() {
		status = 'open';
		occasion = '';
		cat = '';
		person = '';
		giver = '';
		favOnly = false;
		maxPrice = '';
	}

	const filtered = $derived.by(() => {
		const max = maxPrice ? Number(maxPrice) * 100 : null;
		return ideas.filter((i) => {
			if (status === 'open' && i.status === 'gifted') return false;
			if (status !== 'open' && status !== 'all' && i.status !== status) return false;
			if (occasion && i.eventOccasion !== occasion) return false;
			if (cat && i.category !== cat) return false;
			if (person && String(i.personId) !== person) return false;
			if (giver === NO_GIVER && i.giver) return false;
			if (giver && giver !== NO_GIVER && i.giver?.toLocaleLowerCase('de') !== giver) return false;
			if (favOnly && !i.favorite) return false;
			if (max !== null && (i.priceCents == null || i.priceCents > max)) return false;
			return true;
		});
	});

	/** persons that have ideas in this list, for the person filter */
	const persons = $derived(
		[...new Map(ideas.map((i) => [i.personId, i])).values()]
			.map((i) => ({
				id: String(i.personId),
				label: `${i.personEmoji} ${i.personName}`.trim(),
				name: i.personName
			}))
			.sort((a, b) => a.name.localeCompare(b.name, 'de'))
	);

	/** givers named on ideas in this list (case-insensitive), for filter and grouping */
	const givers = $derived(
		[
			...new Map(
				ideas.filter((i) => i.giver).map((i) => [i.giver!.toLocaleLowerCase('de'), i.giver!])
			).entries()
		]
			.map(([key, label]) => ({ key, label }))
			.sort((a, b) => a.label.localeCompare(b.label, 'de'))
	);

	const sorted = $derived.by(() => {
		const list = [...filtered];
		const price = (i: IdeaView, dir: 1 | -1) =>
			i.priceCents == null ? Infinity : dir * i.priceCents;
		switch (sort) {
			case 'price_asc':
				return list.sort((a, b) => price(a, 1) - price(b, 1));
			case 'price_desc':
				return list.sort((a, b) => price(a, -1) - price(b, -1));
			case 'rating':
				return list.sort(
					(a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || b.ratingCount - a.ratingCount
				);
			case 'favorites':
				return list.sort(
					(a, b) => b.favoriteCount - a.favoriteCount || Number(b.favorite) - Number(a.favorite)
				);
			case 'title':
				return list.sort((a, b) => a.title.localeCompare(b.title, 'de'));
			case 'old':
				return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
			default:
				return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		}
	});

	interface Group {
		key: string;
		label: string;
		/** for person groups: sort by name, not by the emoji in the label */
		sortKey: string;
		items: IdeaView[];
	}

	const groups = $derived.by((): Group[] => {
		if (group === 'none') return [{ key: 'all', label: '', sortKey: '', items: sorted }];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local, rebuilt on every change
		const map = new Map<string, Group>();
		const order: string[] =
			group === 'occasion'
				? OCCASIONS.map((o) => o.key)
				: group === 'status'
					? STATUSES.map((s) => s.key)
					: group === 'category'
						? CATEGORIES.map((c) => c.key)
						: [];
		for (const i of sorted) {
			let key: string;
			let label: string;
			if (group === 'occasion') {
				key = i.eventOccasion;
				label = `${OCCASION[key]?.emoji ?? '✨'} ${OCCASION[key]?.label ?? 'Einfach so'}`;
			} else if (group === 'event') {
				key = String(i.eventId);
				label = `${i.personEmoji} ${i.personName} · ${occasionLabel(i.eventOccasion, i.eventTitle)}`;
			} else if (group === 'status') {
				key = i.status;
				label = `${STATUS[key].emoji} ${STATUS[key].label}`;
			} else if (group === 'giver') {
				key = i.giver?.toLocaleLowerCase('de') ?? '';
				label = i.giver ? `🎁 ${i.giver}` : '🤷 Noch offen, wer schenkt';
			} else if (group === 'category') {
				key = i.category;
				label = `${CATEGORY[key]?.emoji ?? '🎁'} ${CATEGORY[key]?.label ?? 'Sonstiges'}`;
			} else {
				key = String(i.personId);
				label = `${i.personEmoji} ${i.personName}`;
			}
			const sortKey =
				group === 'giver'
					? key
						? `0${key}`
						: '1'
					: group === 'event'
						? `${i.personName}\u0001${String(i.eventId).padStart(9, '0')}`
						: i.personName;
			if (!map.has(key)) map.set(key, { key, label, sortKey, items: [] });
			map.get(key)!.items.push(i);
		}
		const list = [...map.values()];
		if (order.length) list.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
		else list.sort((a, b) => a.sortKey.localeCompare(b.sortKey, 'de'));
		return list;
	});
</script>

<div class="mb-5 flex flex-wrap items-center gap-2">
	<!-- phone: sort and group share the first row -->
	<label
		class="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-white py-1 pr-1 pl-2 text-sm font-bold text-ink-500 shadow-pop ring-1 ring-ink-200 sm:flex-none sm:pl-3 dark:bg-ink-800 dark:ring-ink-700"
	>
		<ArrowDownUp size={16} aria-hidden="true" class="hidden shrink-0 sm:block" /><span
			class="sr-only"
		>
			Sortieren
		</span>
		<select
			bind:value={sort}
			class="w-full min-w-0 cursor-pointer truncate rounded-full border-0 bg-transparent py-1 pr-7 pl-1 text-sm font-bold text-ink-700 focus:ring-0 dark:text-ink-100"
		>
			<option value="new">Neueste zuerst</option>
			<option value="old">Älteste zuerst</option>
			<option value="price_asc">Preis aufsteigend</option>
			<option value="price_desc">Preis absteigend</option>
			<option value="rating">Beste Bewertung</option>
			<option value="favorites">Meiste Favoriten</option>
			<option value="title">Name A–Z</option>
		</select>
	</label>
	<label
		class="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-white py-1 pr-1 pl-2 text-sm font-bold text-ink-500 shadow-pop ring-1 ring-ink-200 sm:flex-none sm:pl-3 dark:bg-ink-800 dark:ring-ink-700"
	>
		<LayoutGrid size={16} aria-hidden="true" class="hidden shrink-0 sm:block" /><span
			class="sr-only"
		>
			Gruppieren
		</span>
		<select
			bind:value={group}
			class="w-full min-w-0 cursor-pointer truncate rounded-full border-0 bg-transparent py-1 pr-7 pl-1 text-sm font-bold text-ink-700 focus:ring-0 dark:text-ink-100"
		>
			<option value="none">Nicht gruppiert</option>
			{#if showPerson}
				<option value="event">Nach Eintrag</option>
				<option value="person">Nach Person</option>
				<option value="occasion">Nach Anlass</option>
			{/if}
			<option value="status">Nach Status</option>
			<option value="category">Nach Kategorie</option>
			<option value="giver">Nach Schenkenden</option>
		</select>
	</label>
	<div class="h-0 basis-full sm:hidden" aria-hidden="true"></div>
	<button
		type="button"
		class="btn-soft"
		onclick={() => (showFilters = !showFilters)}
		aria-expanded={showFilters}
	>
		<Filter size={16} aria-hidden="true" /> Filter
		{#if activeFilters}<span
				class="grid h-5 min-w-5 place-items-center rounded-full bg-dex-500 px-1 text-xs text-white"
			>
				{activeFilters}
			</span>{/if}
	</button>
	<button
		type="button"
		class="btn {favOnly ? 'bg-yellow-200 text-yellow-900' : 'btn-soft'}"
		aria-pressed={favOnly}
		onclick={() => (favOnly = !favOnly)}
	>
		⭐ <span class="sm:hidden">Favoriten</span><span class="hidden sm:inline">Meine Favoriten</span>
	</button>
	<span class="ml-auto pixel text-xs text-ink-400">{filtered.length} / {ideas.length}</span>
</div>

{#if showFilters}
	<div class="mb-6 grid gap-4 card p-4 sm:grid-cols-2 lg:grid-cols-3">
		{#if showPerson}
			<div>
				<label class="label" for="f-person">Person</label>
				<select id="f-person" class="input" bind:value={person}>
					<option value="">Alle Personen</option>
					{#each persons as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
				</select>
			</div>
		{/if}
		<div>
			<label class="label" for="f-status">Status</label>
			<select id="f-status" class="input" bind:value={status}>
				<option value="open">Offen (ohne Verschenkte)</option>
				<option value="all">Alle</option>
				{#each STATUSES as s (s.key)}<option value={s.key}>{s.emoji} {s.label}</option>{/each}
			</select>
		</div>
		<div>
			<label class="label" for="f-giver">Wer schenkt</label>
			<select id="f-giver" class="input" bind:value={giver}>
				<option value="">Alle</option>
				<option value={NO_GIVER}>🤷 Noch offen</option>
				{#each givers as g (g.key)}<option value={g.key}>🎁 {g.label}</option>{/each}
			</select>
		</div>
		{#if showPerson}
			<div>
				<label class="label" for="f-occasion">Anlass</label>
				<select id="f-occasion" class="input" bind:value={occasion}>
					<option value="">Alle Anlässe</option>
					{#each OCCASIONS as o (o.key)}<option value={o.key}>{o.emoji} {o.label}</option>{/each}
				</select>
			</div>
		{/if}
		<div>
			<label class="label" for="f-cat">Kategorie</label>
			<select id="f-cat" class="input" bind:value={cat}>
				<option value="">Alle Kategorien</option>
				{#each CATEGORIES as c (c.key)}<option value={c.key}>{c.emoji} {c.label}</option>{/each}
			</select>
		</div>
		<div>
			<label class="label" for="f-max">Höchstens (CHF)</label>
			<input
				id="f-max"
				class="input"
				type="number"
				min="0"
				step="5"
				inputmode="numeric"
				placeholder="z. B. 50"
				bind:value={maxPrice}
			/>
		</div>
		{#if activeFilters}
			<div class="sm:col-span-2 lg:col-span-3">
				<button type="button" class="btn-ghost" onclick={resetFilters}>
					<X size={16} /> Filter zurücksetzen
				</button>
			</div>
		{/if}
	</div>
{/if}

{#if !filtered.length}
	<div class="flex flex-col items-center gap-3 card p-10 text-center">
		<Mascot mood={ideas.length ? 'sad' : 'sleepy'} size={100} />
		<p class="font-bold text-ink-500">
			{ideas.length ? 'Keine Ideen passen zu diesen Filtern.' : 'Noch keine Ideen gesammelt.'}
		</p>
		{#if ideas.length && activeFilters}
			<button type="button" class="btn-soft" onclick={resetFilters}>Filter zurücksetzen</button>
		{:else if addHref}
			<a href={addHref} class="btn-primary"><Plus size={18} /> Erste Idee erfassen</a>
		{/if}
	</div>
{:else}
	{#each groups as g, n (g.key)}
		<section class="mb-8">
			{#if g.label}
				<h2 class="mb-3 flex items-center gap-2 text-lg font-black text-ink-700 dark:text-ink-100">
					{g.label}<span class="pixel text-xs text-ink-400">{g.items.length}</span>
				</h2>
			{/if}
			<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
				{#if addHref && n === 0}
					<a
						href={addHref}
						class="group flex min-h-48 flex-col items-center justify-center gap-2 rounded-blob border-3 border-dashed border-ink-200 p-4 text-center font-extrabold text-ink-400 transition hover:-translate-y-1 hover:border-dex-400 hover:bg-dex-50 hover:text-dex-600 dark:border-ink-700 dark:hover:bg-ink-900"
					>
						<span
							class="grid h-12 w-12 place-items-center rounded-full bg-dex-500 text-white shadow-pop transition group-hover:scale-110"
						>
							<Plus size={26} strokeWidth={3} aria-hidden="true" />
						</span>
						Neue Idee
					</a>
				{/if}
				{#each g.items as idea (idea.id)}
					<IdeaCard {idea} {showPerson} />
				{/each}
			</div>
		</section>
	{/each}
{/if}

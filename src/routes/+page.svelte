<script lang="ts">
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import type { PageProps } from './$types';
	import { page } from '$app/state';
	import { setQuery } from '#lib/url.ts';
	import { OCCASIONS } from '#lib/catalog.ts';
	import { countdownLabel, nextBirthday, nextDate } from '#lib/dates.ts';
	import EventCard from '#lib/components/EventCard.svelte';
	import Mascot from '#lib/components/Mascot.svelte';
	import PersonCard from '#lib/components/PersonCard.svelte';
	import { Plus } from '@lucide/svelte';

	let { data }: PageProps = $props();

	// Main view: entries (person + occasion); second view: the saved persons.
	let view = $state(page.url.searchParams.get('view') ?? 'events');
	let show = $state(page.url.searchParams.get('show') ?? 'all');
	let sort = $state(page.url.searchParams.get('sort') ?? 'date');
	$effect(() => {
		setQuery({ view, show, sort }, { view: 'events', show: 'all', sort: 'date' });
	});

	const visible = (role: string) =>
		show === 'mine' ? role === 'owner' : show === 'shared' ? role !== 'owner' : true;
	const byName = (a: string, b: string) => a.localeCompare(b, 'de');
	const occasionIndex = (key: string) => OCCASIONS.findIndex((o) => o.key === key);

	const events = $derived.by(() => {
		const list = data.events.filter((e) => visible(e.role));
		const days = (e: (typeof list)[number]) => nextDate(e.date, e.yearly)?.days ?? 1e6;
		const name = (a: (typeof list)[number], b: (typeof list)[number]) =>
			byName(a.personName, b.personName) || occasionIndex(a.occasion) - occasionIndex(b.occasion);
		if (sort === 'name') list.sort(name);
		else if (sort === 'ideas') list.sort((a, b) => b.openCount - a.openCount || name(a, b));
		else if (sort === 'number') list.sort((a, b) => a.id - b.id);
		else list.sort((a, b) => days(a) - days(b) || name(a, b));
		return list;
	});
	/** persons without any occasion yet: offered as "add an occasion" tiles */
	const bare = $derived(data.persons.filter((p) => !p.eventCount && visible(p.role)));

	const persons = $derived.by(() => {
		const list = data.persons.filter((p) => visible(p.role));
		const days = (b: string | null) => nextBirthday(b)?.days ?? 999;
		if (sort === 'date') list.sort((a, b) => days(a.birthday) - days(b.birthday));
		else if (sort === 'ideas') list.sort((a, b) => b.openCount - a.openCount);
		else if (sort === 'number') list.sort((a, b) => a.id - b.id);
		return list;
	});

	const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const total = $derived(data.persons.reduce((n, p) => n + p.totalCount, 0));
	const caught = $derived(data.persons.reduce((n, p) => n + p.giftedCount, 0));
	const sharedCount = $derived(
		view === 'persons'
			? data.persons.filter((p) => p.role !== 'owner').length
			: data.events.filter((e) => e.role !== 'owner').length
	);
</script>

<svelte:head><title>GiftDex</title></svelte:head>

{#if !data.persons.length}
	<div class="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center">
		<Mascot mood="wow" size={150} />
		<h1 class="text-3xl font-black">Willkommen im GiftDex!</h1>
		<p class="text-ink-500 dark:text-ink-300">
			Dein Dex ist noch leer. Leg den ersten Eintrag an: für wen und zu welchem Anlass du Ideen
			sammelst, zum Beispiel Petra · Geburtstag. Du kannst ihn später mit anderen teilen und
			gemeinsam Ideen sammeln.
		</p>
		<a href="/a/new" class="btn-primary text-base"><Plus size={18} /> Ersten Eintrag erstellen</a>
	</div>
{:else}
	<div class="mb-6 flex flex-wrap items-end gap-4">
		<div>
			<h1 class="text-3xl font-black text-ink-900 dark:text-white">Dein Dex</h1>
			<p class="mt-1 pixel text-xs text-ink-400">
				{count(data.events.length, 'Eintrag', 'Einträge')} · {count(
					data.persons.length,
					'Person',
					'Personen'
				)} · Gesehen {total} · Gefangen {caught}
			</p>
		</div>
		<div class="ml-auto flex gap-2">
			{#if view === 'persons'}
				<a href="/p/new" class="btn-soft"><Plus size={18} /> Person</a>
			{/if}
			<a href="/a/new" class="btn-primary"><Plus size={18} /> Eintrag</a>
		</div>
	</div>

	{#if data.upcoming.length}
		<section class="mb-6 flex gap-3 overflow-x-auto pb-2" aria-label="Demnächst">
			{#each data.upcoming as u (u.ref + u.due)}
				{@const soon = u.days <= data.remindDays}
				<a
					href={u.eventId ? `/a/${u.eventId}` : `/p/${u.personId}`}
					class="flex shrink-0 items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 font-bold shadow-pop ring-1 {soon
						? 'bg-yellow-100 text-yellow-900 ring-yellow-300 hover:bg-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-100 dark:ring-yellow-700'
						: 'bg-white text-ink-700 ring-ink-200 hover:bg-ink-50 dark:bg-ink-800 dark:text-ink-200 dark:ring-ink-700'}"
					title={soon ? 'Erinnerung: bald so weit' : undefined}
				>
					<PersonAvatar
						person={{ name: u.personName, emoji: u.emoji, photo: u.photo }}
						class="h-8 w-8 bg-white text-lg"
					/>
					<span class="text-sm">
						{soon ? '🔔 ' : ''}{u.label.split(' ')[0]}
						{u.personName.split(' ')[0]}
						{countdownLabel(u.days)}
					</span>
				</a>
			{/each}
		</section>
	{/if}

	<div class="mb-5 flex flex-wrap items-center gap-2">
		<div
			class="flex rounded-full bg-white p-1 shadow-pop ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700"
			role="tablist"
			aria-label="Ansicht"
		>
			{#each [['events', '🎁 Anlässe'], ['persons', '👤 Personen']] as [k, label] (k)}
				<button
					type="button"
					role="tab"
					aria-selected={view === k}
					class="cursor-pointer rounded-full px-3 py-1 text-sm font-bold transition {view === k
						? 'bg-dex-500 text-white'
						: 'text-ink-500 hover:text-ink-800 dark:text-ink-300'}"
					onclick={() => (view = k)}
				>
					{label}
				</button>
			{/each}
		</div>
		<div
			class="flex rounded-full bg-white p-1 shadow-pop ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700"
			role="group"
			aria-label="Anzeigen"
		>
			{#each [['all', 'Alle'], ['mine', 'Meine'], ['shared', `Geteilt (${sharedCount})`]] as [k, label] (k)}
				<button
					type="button"
					class="cursor-pointer rounded-full px-3 py-1 text-sm font-bold transition {show === k
						? 'bg-dex-500 text-white'
						: 'text-ink-500 hover:text-ink-800 dark:text-ink-300'}"
					aria-pressed={show === k}
					onclick={() => (show = k)}
				>
					{label}
				</button>
			{/each}
		</div>
		<label class="ml-auto flex items-center gap-2 text-sm font-bold text-ink-500">
			Sortieren
			<select bind:value={sort} class="input w-auto py-1.5">
				<option value="date">
					{view === 'persons' ? 'Nächster Geburtstag' : 'Nächster Termin'}
				</option>
				<option value="name">Name</option>
				<option value="ideas">Meiste offene Ideen</option>
				<option value="number">Dex-Nummer</option>
			</select>
		</label>
	</div>

	{#if view === 'persons'}
		<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each persons as person (person.id)}
				<PersonCard {person} />
			{:else}
				<p class="text-ink-400">Hier ist noch niemand.</p>
			{/each}
		</div>
	{:else}
		<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each events as event (event.id)}
				<EventCard {event} />
			{/each}
			{#each bare as p (p.id)}
				<a
					href={p.role === 'view' ? `/p/${p.id}` : `/a/new?person=${p.id}`}
					class="group flex items-center gap-3 rounded-blob border-3 border-dashed border-ink-200 p-4 font-extrabold text-ink-500 transition hover:-translate-y-1 hover:border-dex-400 hover:bg-dex-50 hover:text-dex-600 dark:border-ink-700 dark:hover:bg-ink-900"
				>
					<PersonAvatar person={p} class="h-14 w-14 bg-white text-3xl dark:bg-ink-800" />
					<span class="min-w-0">
						<span class="block truncate text-lg font-black text-ink-800 dark:text-white">
							{p.name}
						</span>
						<span class="flex items-center gap-1 text-sm">
							<Plus size={14} strokeWidth={3} aria-hidden="true" /> Anlass hinzufügen
						</span>
					</span>
				</a>
			{/each}
			{#if !events.length && !bare.length}
				<p class="text-ink-400">Hier ist noch nichts.</p>
			{/if}
		</div>
	{/if}
{/if}

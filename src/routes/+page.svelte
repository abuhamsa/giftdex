<script lang="ts">
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import type { PageProps } from './$types';
	import { page } from '$app/state';
	import { setQuery } from '#lib/url.ts';
	import { countdownLabel, nextBirthday } from '#lib/dates.ts';
	import Mascot from '#lib/components/Mascot.svelte';
	import PersonCard from '#lib/components/PersonCard.svelte';
	import { Plus } from '@lucide/svelte';

	let { data }: PageProps = $props();

	let show = $state(page.url.searchParams.get('show') ?? 'all');
	let sort = $state(page.url.searchParams.get('sort') ?? 'name');
	$effect(() => {
		setQuery({ show, sort }, { show: 'all', sort: 'name' });
	});

	const persons = $derived.by(() => {
		const list = data.persons.filter((p) =>
			show === 'mine' ? p.role === 'owner' : show === 'shared' ? p.role !== 'owner' : true
		);
		const days = (b: string | null) => nextBirthday(b)?.days ?? 999;
		if (sort === 'birthday') list.sort((a, b) => days(a.birthday) - days(b.birthday));
		else if (sort === 'ideas') list.sort((a, b) => b.openCount - a.openCount);
		else if (sort === 'number') list.sort((a, b) => a.id - b.id);
		return list;
	});

	const total = $derived(data.persons.reduce((n, p) => n + p.totalCount, 0));
	const caught = $derived(data.persons.reduce((n, p) => n + p.giftedCount, 0));
	const sharedCount = $derived(data.persons.filter((p) => p.role !== 'owner').length);
</script>

<svelte:head><title>GiftDex</title></svelte:head>

{#if !data.persons.length}
	<div class="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center">
		<Mascot mood="wow" size={150} />
		<h1 class="text-3xl font-black">Willkommen im GiftDex!</h1>
		<p class="text-ink-500 dark:text-ink-300">
			Dein Dex ist noch leer. Leg die erste Person an, für die du Geschenkideen sammeln möchtest. Du
			kannst sie später mit anderen teilen und gemeinsam Ideen sammeln.
		</p>
		<a href="/p/new" class="btn-primary text-base"><Plus size={18} /> Erste Person eintragen</a>
	</div>
{:else}
	<div class="mb-6 flex flex-wrap items-end gap-4">
		<div>
			<h1 class="text-3xl font-black text-ink-900 dark:text-white">Dein Dex</h1>
			<p class="mt-1 pixel text-xs text-ink-400">
				{data.persons.length} Einträge · Gesehen {total} · Gefangen {caught}
			</p>
		</div>
		<a href="/p/new" class="ml-auto btn-primary"><Plus size={18} /> Person</a>
	</div>

	{#if data.upcoming.length}
		<section class="mb-6 flex gap-3 overflow-x-auto pb-2" aria-label="Demnächst">
			{#each data.upcoming as u (u.ref + u.due)}
				{@const soon = u.days <= data.remindDays}
				<a
					href="/p/{u.personId}"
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
			role="group"
			aria-label="Anzeigen"
		>
			{#each [['all', 'Alle'], ['mine', 'Meine'], ['shared', `Mit mir geteilt (${sharedCount})`]] as [k, label] (k)}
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
				<option value="name">Name</option>
				<option value="number">Dex-Nummer</option>
				<option value="birthday">Nächster Geburtstag</option>
				<option value="ideas">Meiste offene Ideen</option>
			</select>
		</label>
	</div>

	<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
		{#each persons as person (person.id)}
			<PersonCard {person} />
		{:else}
			<p class="text-ink-400">Hier ist noch niemand.</p>
		{/each}
	</div>
{/if}

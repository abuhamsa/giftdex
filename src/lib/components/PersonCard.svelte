<script lang="ts">
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import { dexNo, personColor } from '#lib/catalog.ts';
	import { countdownLabel, nextBirthday } from '#lib/dates.ts';
	import type { PersonSummary } from '#lib/server/persons.ts';
	import DexProgress from './DexProgress.svelte';
	import TypeBadge from './TypeBadge.svelte';

	let { person }: { person: PersonSummary } = $props();
	const color = $derived(personColor(person.color));
	const bday = $derived(nextBirthday(person.birthday));
</script>

<a
	href="/p/{person.id}"
	class="group relative block overflow-hidden rounded-blob bg-gradient-to-br {color.card} p-1 shadow-soft ring-1 ring-ink-900/5 transition hover:-translate-y-1 hover:shadow-lg dark:ring-white/10"
>
	<div class="rounded-[1.5rem] bg-white/60 p-4 backdrop-blur-sm dark:bg-ink-900/70">
		<div class="flex items-start justify-between">
			<span class="pixel text-xs text-ink-500 dark:text-ink-300">{dexNo(person.id)}</span>
			<span class="flex gap-1 text-sm">
				{#if person.role !== 'owner'}
					<span
						class="chip bg-white/80 text-ink-500 dark:bg-ink-800 dark:text-ink-300"
						title="Geteilt von {person.ownerName}"
					>
						🤝 {person.ownerName.split(' ')[0]}
					</span>
				{:else if person.shareCount}
					<span
						class="chip bg-white/80 text-ink-500 dark:bg-ink-800 dark:text-ink-300"
						title="Mit {person.shareCount} Person(en) geteilt"
					>
						🤝 {person.shareCount}
					</span>
				{/if}
			</span>
		</div>
		<div class="my-2 flex items-center gap-3">
			<PersonAvatar
				{person}
				class="wiggle h-16 w-16 bg-white text-4xl shadow-pop ring-2 ring-ink-900/10 dark:bg-ink-800"
			/>
			<div class="min-w-0">
				<h2 class="truncate text-xl font-black text-ink-900 dark:text-white">{person.name}</h2>
				{#if person.nickname}<p class="truncate text-sm text-ink-500 dark:text-ink-300">
						«{person.nickname}»
					</p>{/if}
				{#if bday}
					<p
						class="text-xs font-bold {bday.days <= 30
							? 'text-dex-600 dark:text-dex-300'
							: 'text-ink-500 dark:text-ink-300'}"
					>
						🎂 {countdownLabel(bday.days)}{bday.turns ? ` · wird ${bday.turns}` : ''}
					</p>
				{/if}
			</div>
		</div>
		{#if person.interests.length}
			<div class="mb-3 flex flex-wrap gap-1">
				{#each person.interests.slice(0, 3) as t (t)}<TypeBadge type={t} small />{/each}
				{#if person.interests.length > 3}<span class="chip bg-white/80 text-ink-500">
						+{person.interests.length - 3}
					</span>{/if}
			</div>
		{/if}
		<DexProgress seen={person.totalCount} caught={person.giftedCount} />
	</div>
</a>

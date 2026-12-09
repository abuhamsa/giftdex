<script lang="ts">
	// A dex entry: person with occasion ("Petra · Geburtstag"), with its date and idea count.
	import { OCCASION, dexNo, personColor } from '#lib/catalog.ts';
	import { countdownLabel, formatBirthday, nextDate } from '#lib/dates.ts';
	import type { EventSummary } from '#lib/server/events.ts';
	import DexProgress from './DexProgress.svelte';
	import PersonAvatar from './PersonAvatar.svelte';

	let {
		event,
		showPerson = true,
		href = null
	}: {
		event: EventSummary;
		/** on the person's own page the occasion is the title */
		showPerson?: boolean;
		/** default: the entry's page */
		href?: string | null;
	} = $props();
	const target = $derived(href ?? `/a/${event.id}`);
	const color = $derived(personColor(event.color));
	const occ = $derived(OCCASION[event.occasion] ?? OCCASION.anytime);
	const next = $derived(nextDate(event.date, event.yearly));
	const name = $derived(event.title || occ.label);
	const when = $derived(
		event.date
			? next
				? [
						countdownLabel(next.days),
						next.years && event.occasion === 'birthday' && `wird ${next.years}`
					]
						.filter(Boolean)
						.join(' · ')
				: `${formatBirthday(event.date)} · vorbei`
			: event.occasion === 'birthday'
				? 'Geburtstag nicht bekannt'
				: 'ohne Datum'
	);
</script>

<a
	href={target}
	class="group relative block overflow-hidden rounded-blob bg-gradient-to-br {color.card} p-1 shadow-soft ring-1 ring-ink-900/5 transition hover:-translate-y-1 hover:shadow-lg dark:ring-white/10"
>
	<div class="rounded-[1.5rem] bg-white/60 p-4 backdrop-blur-sm dark:bg-ink-900/70">
		<div class="flex items-start justify-between">
			<span class="pixel text-xs text-ink-500 dark:text-ink-300">{dexNo(event.id)}</span>
			{#if showPerson}
				{#if event.role !== 'owner'}
					<span
						class="chip bg-white/80 text-sm text-ink-500 dark:bg-ink-800 dark:text-ink-300"
						title="Geteilt von {event.ownerName}"
					>
						🤝 {event.ownerName.split(' ')[0]}
					</span>
				{:else if event.shareCount}
					<span
						class="chip bg-white/80 text-sm text-ink-500 dark:bg-ink-800 dark:text-ink-300"
						title="Mit {event.shareCount} Person(en) geteilt"
					>
						🤝 {event.shareCount}
					</span>
				{/if}
			{/if}
		</div>
		<div class="my-2 flex items-center gap-3">
			<div class="relative shrink-0">
				{#if showPerson}
					<PersonAvatar
						person={{ name: event.personName, emoji: event.emoji, photo: event.photo }}
						class="wiggle h-16 w-16 bg-white text-4xl shadow-pop ring-2 ring-ink-900/10 dark:bg-ink-800"
					/>
					<span
						class="absolute -right-1.5 -bottom-1.5 grid h-8 w-8 place-items-center rounded-full bg-white text-lg shadow-pop ring-2 ring-ink-900/10 dark:bg-ink-800"
						aria-hidden="true"
					>
						{occ.emoji}
					</span>
				{:else}
					<span
						class="wiggle grid h-16 w-16 place-items-center rounded-full bg-white text-4xl shadow-pop ring-2 ring-ink-900/10 dark:bg-ink-800"
						aria-hidden="true"
					>
						{occ.emoji}
					</span>
				{/if}
			</div>
			<div class="min-w-0">
				{#if showPerson}
					<h2 class="truncate text-xl font-black text-ink-900 dark:text-white">
						{event.personName}
					</h2>
					<p class="truncate font-extrabold text-ink-700 dark:text-ink-100">
						<span class="sr-only">·</span>
						{occ.emoji}
						{name}
					</p>
				{:else}
					<h2 class="truncate text-xl font-black text-ink-900 dark:text-white">{name}</h2>
				{/if}
				<p
					class="text-xs font-bold {next && next.days <= 30
						? 'text-dex-600 dark:text-dex-300'
						: 'text-ink-500 dark:text-ink-300'}"
				>
					📅 {when}
				</p>
			</div>
		</div>
		<DexProgress seen={event.totalCount} caught={event.giftedCount} />
	</div>
</a>

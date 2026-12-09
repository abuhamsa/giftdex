<script lang="ts">
	// Gifted ideas by year ("Gefangen"), newest first.
	import { formatPrice, occasionLabel } from '#lib/catalog.ts';
	import { formatDate } from '#lib/dates.ts';
	import type { IdeaView } from '#lib/server/ideas.ts';
	import IdeaThumb from './IdeaThumb.svelte';
	import Mascot from './Mascot.svelte';

	let { ideas, showOccasion = false }: { ideas: IdeaView[]; showOccasion?: boolean } = $props();

	const gifted = $derived(
		ideas
			.filter((i) => i.status === 'gifted')
			.sort((a, b) => (b.giftedOn ?? '').localeCompare(a.giftedOn ?? ''))
	);
	const byYear = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local, rebuilt on every change
		const m = new Map<string, IdeaView[]>();
		for (const i of gifted) {
			const y = i.giftedOn?.slice(0, 4) ?? '?';
			if (!m.has(y)) m.set(y, []);
			m.get(y)!.push(i);
		}
		return [...m.entries()];
	});
	const line = (i: IdeaView) =>
		[
			formatDate(i.giftedOn),
			showOccasion && occasionLabel(i.eventOccasion, i.eventTitle),
			(i.giver || i.statusByName) && `von ${i.giver ?? i.statusByName!.split(' ')[0]}`
		]
			.filter(Boolean)
			.join(' · ');
</script>

{#if !gifted.length}
	<div class="flex flex-col items-center gap-3 card p-10 text-center">
		<Mascot mood="sleepy" />
		<p class="font-bold text-ink-500">
			Noch nichts verschenkt. Markiere eine Idee als «Verschenkt», dann landet sie hier.
		</p>
	</div>
{:else}
	{#each byYear as [year, items] (year)}
		<h2 class="mb-3 pixel text-lg text-ink-500">{year}</h2>
		<ul class="mb-8 space-y-2">
			{#each items as i (i.id)}
				<li>
					<a href="/i/{i.id}" class="flex items-center gap-3 card p-2.5 pr-4 hover:ring-dex-200">
						<IdeaThumb image={i.image} cat={i.category} size="sm" />
						<div class="min-w-0 flex-1">
							<p class="truncate font-extrabold">{i.title}</p>
							<p class="text-sm text-ink-500 dark:text-ink-300">{line(i)}</p>
						</div>
						{#if i.priceCents != null}<span class="text-sm font-bold text-ink-500">
								{formatPrice(i.priceCents, i.currency)}
							</span>{/if}
					</a>
				</li>
			{/each}
		</ul>
	{/each}
{/if}

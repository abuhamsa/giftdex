<script lang="ts">
	import { OCCASION, formatPrice } from '#lib/catalog.ts';
	import type { IdeaView } from '#lib/server/ideas.ts';
	import FavButton from './FavButton.svelte';
	import Hearts from './Hearts.svelte';
	import IdeaThumb from './IdeaThumb.svelte';
	import StatusBadge from './StatusBadge.svelte';

	let { idea, showPerson = false }: { idea: IdeaView; showPerson?: boolean } = $props();
	const occ = $derived(idea.occasion ? OCCASION[idea.occasion] : null);
</script>

<article
	class="group relative flex flex-col card transition hover:-translate-y-1 hover:shadow-lg {idea.status ===
	'gifted'
		? 'opacity-75'
		: ''}"
>
	<a href="/i/{idea.id}" class="relative block" tabindex="-1" aria-hidden="true">
		<IdeaThumb image={idea.image} cat={idea.category} />
	</a>

	<div class="absolute top-2 right-2">
		<FavButton ideaId={idea.id} on={idea.favorite} />
	</div>
	<div class="flex flex-1 flex-col gap-1.5 p-4">
		{#if idea.status !== 'idea'}
			<div class="relative -mt-7 mb-0.5">
				<StatusBadge status={idea.status} by={idea.statusByName} />
			</div>
		{/if}
		{#if showPerson}
			<a href="/p/{idea.personId}" class="text-xs font-bold text-ink-400 hover:text-dex-500">
				{idea.personEmoji}
				{idea.personName}
			</a>
		{/if}
		<h3 class="leading-snug font-extrabold text-ink-800 dark:text-white">
			<a href="/i/{idea.id}" class="hover:text-dex-600">{idea.title}</a>
		</h3>
		<div class="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
			{#if idea.priceCents != null}
				<span class="chip bg-ink-800 text-white dark:bg-white dark:text-ink-900">
					{formatPrice(idea.priceCents, idea.currency)}
				</span>
			{/if}
			{#if occ}
				<span class="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-200">
					{occ.emoji}
					{occ.label}
				</span>
			{/if}
			{#if idea.giver}
				<span
					class="chip bg-mint-100 text-mint-900 dark:bg-mint-900 dark:text-mint-100"
					title="Schenkt: {idea.giver}"
				>
					🎁 {idea.giver}
				</span>
			{/if}
			<Hearts avg={idea.avgRating} count={idea.ratingCount} />
			{#if idea.commentCount}
				<span class="text-xs font-bold text-ink-400">💬 {idea.commentCount}</span>
			{/if}
		</div>
		{#if idea.site}
			<p class="truncate text-xs text-ink-400">🔗 {idea.site}</p>
		{/if}
	</div>
</article>

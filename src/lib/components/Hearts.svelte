<script lang="ts">
	// Shows the average rating; with `ideaId`, also lets the user set their own (click again to clear).
	import { enhance } from '$app/forms';
	let {
		avg,
		count = 0,
		mine = null,
		ideaId = null,
		size = 'sm'
	}: {
		avg: number | null;
		count?: number;
		mine?: number | null;
		ideaId?: number | null;
		size?: 'sm' | 'lg';
	} = $props();
	let hover = $state(0);
	const shown = $derived(hover || mine || 0);
</script>

{#if ideaId}
	<form method="POST" action="/i/{ideaId}?/rate" use:enhance class="flex items-center gap-0.5">
		{#each [1, 2, 3, 4, 5] as n (n)}
			<button
				name="value"
				value={mine === n ? 0 : n}
				class="cursor-pointer transition hover:scale-125 {size === 'lg'
					? 'text-3xl'
					: 'text-xl'} {n <= shown ? '' : 'opacity-25 grayscale'}"
				aria-label={mine === n ? 'Bewertung entfernen' : `${n} von 5 Herzen`}
				onmouseenter={() => (hover = n)}
				onmouseleave={() => (hover = 0)}
			>
				💖
			</button>
		{/each}
		<span class="ml-2 text-sm text-ink-500 dark:text-ink-300">
			{#if count}Ø {avg?.toFixed(1)} ({count}){:else}noch nicht bewertet{/if}
		</span>
	</form>
{:else if count}
	<span
		class="inline-flex items-center gap-0.5 text-xs font-bold text-ink-500 dark:text-ink-300"
		title="Ø {avg?.toFixed(1)} von {count} Bewertung(en)"
	>
		<span aria-hidden="true">💖</span>{avg?.toFixed(1)}
	</span>
{/if}

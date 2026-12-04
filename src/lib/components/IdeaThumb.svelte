<script lang="ts">
	import { category } from '#lib/catalog.ts';
	let {
		image,
		cat,
		size = 'md'
	}: { image: string | null; cat: string; size?: 'sm' | 'md' | 'lg' } = $props();
	const c = $derived(category(cat));
	const box = $derived(
		size === 'sm'
			? 'h-12 w-12 text-2xl rounded-2xl'
			: size === 'lg'
				? 'aspect-square w-full text-8xl rounded-blob'
				: 'aspect-[4/3] w-full text-5xl rounded-t-blob'
	);
</script>

{#if image}
	<div class="{box} overflow-hidden bg-white dark:bg-ink-800">
		<img src="/img/{image}" alt="" loading="lazy" class="h-full w-full object-contain" />
	</div>
{:else}
	<div class="{box} {c.tile} grid place-items-center dark:bg-ink-800" aria-hidden="true">
		<span class="drop-shadow-sm">{c.emoji}</span>
	</div>
{/if}

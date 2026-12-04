<script lang="ts">
	import { category } from '#lib/catalog.ts';
	let { type, small = false }: { type: string; small?: boolean } = $props();
	const c = $derived(category(type));
</script>

<span class="chip {c.chip} {small ? 'px-2 text-[11px]' : ''} uppercase">
	<span aria-hidden="true">{c.emoji}</span>{c.label}
</span>

<script lang="ts">
	import { STATUS } from '#lib/catalog.ts';
	let { status, by = null }: { status: string; by?: string | null } = $props();
	const s = $derived(STATUS[status] ?? STATUS.idea);
</script>

<span class="chip {s.chip}" title={by ? `${s.label} von ${by}` : s.label}>
	<span aria-hidden="true">{s.emoji}</span>{s.label}
	{#if by && status !== 'idea'}<span class="font-semibold opacity-70">
			· {by.split(' ')[0]}
		</span>{/if}
</span>

<script lang="ts">
	// "Gesehen" = all ideas, "Gefangen" = gifted ones.
	let { seen, caught }: { seen: number; caught: number } = $props();
	const pct = $derived(seen ? Math.round((caught / seen) * 100) : 0);
</script>

<div class="space-y-1">
	<div class="flex justify-between pixel text-[10px] text-ink-500 dark:text-ink-300">
		<span>Gesehen {seen}</span><span>Gefangen {caught}</span>
	</div>
	<div
		class="h-2.5 overflow-hidden rounded-full bg-white/70 ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700"
		role="progressbar"
		aria-valuenow={pct}
		aria-valuemin={0}
		aria-valuemax={100}
		aria-label="Verschenkt"
	>
		<div
			class="h-full rounded-full bg-gradient-to-r from-mint-300 to-mint-500 transition-all"
			style="width: {pct}%"
		></div>
	</div>
</div>

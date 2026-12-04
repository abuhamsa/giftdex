<script lang="ts">
	// A short burst of confetti, e.g. when an idea is marked as gifted.
	const colors = ['#ef4b5f', '#ffd84f', '#87e9c3', '#4fb4ff', '#c4a7ff', '#ff94a5'];
	const pieces = Array.from({ length: 60 }, (_, i) => ({
		left: Math.random() * 100,
		delay: Math.random() * 0.6,
		color: colors[i % colors.length],
		size: 6 + Math.random() * 8,
		round: Math.random() > 0.5
	}));
</script>

<div class="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
	{#each pieces as p, i (i)}
		<span
			class="confetti-piece absolute -top-4 block"
			style="left: {p.left}%; width: {p.size}px; height: {p.size *
				(p.round ? 1 : 0.5)}px; background: {p.color}; border-radius: {p.round
				? '9999px'
				: '2px'}; animation-delay: {p.delay}s"
		></span>
	{/each}
</div>

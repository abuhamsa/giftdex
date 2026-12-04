<script lang="ts">
	import { enhance } from '$app/forms';
	let { ideaId, on, big = false }: { ideaId: number; on: boolean; big?: boolean } = $props();
</script>

<form method="POST" action="/i/{ideaId}?/favorite" use:enhance>
	<input type="hidden" name="on" value={on ? '0' : '1'} />
	<button
		class="grid cursor-pointer place-items-center rounded-full transition hover:scale-110 active:scale-95 {big
			? 'h-12 w-12 text-2xl'
			: 'h-9 w-9 text-lg'} {on
			? 'bg-yellow-200 shadow-pop'
			: 'bg-white/90 ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700'}"
		aria-pressed={on}
		aria-label={on ? 'Favorit entfernen' : 'Als Favorit markieren'}
		title={on ? 'Favorit entfernen' : 'Als Favorit markieren'}
	>
		<span class={on ? 'pop-in' : 'opacity-40 grayscale'}>⭐</span>
	</button>
</form>

<script lang="ts">
	// A person's avatar: uploaded picture, emoji, or the initial when there is neither.
	// Size and text size come from the caller's class (e.g. "h-12 w-12 text-3xl").
	let {
		person,
		square = false,
		class: klass = ''
	}: {
		person: { name: string; emoji: string; photo?: string | null };
		square?: boolean;
		class?: string;
	} = $props();
	const initial = $derived([...person.name.trim()][0]?.toUpperCase() ?? '?');
</script>

<span
	class="grid shrink-0 place-items-center overflow-hidden {square
		? 'rounded-[1.6rem]'
		: 'rounded-full'} {klass}"
	aria-hidden="true"
>
	{#if person.photo}
		<img src="/img/{person.photo}" alt="" class="h-full w-full object-cover" loading="lazy" />
	{:else if person.emoji}
		<span class="leading-none">{person.emoji}</span>
	{:else}
		<span class="text-[0.75em] leading-none font-black text-dex-600 dark:text-dex-300">
			{initial}
		</span>
	{/if}
</span>

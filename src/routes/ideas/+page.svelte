<script lang="ts">
	import type { PageProps } from './$types';
	import IdeaBrowser from '#lib/components/IdeaBrowser.svelte';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Alle Ideen · GiftDex</title></svelte:head>

<h1 class="mb-1 text-3xl font-black">Alle Ideen</h1>
<p class="mb-6 text-ink-500 dark:text-ink-300">Über alle Personen, die du sehen darfst.</p>
<IdeaBrowser ideas={data.ideas} showPerson addHref="/add" />

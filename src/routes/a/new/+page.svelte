<script lang="ts">
	import type { PageProps } from './$types';
	import EventForm from '#lib/components/EventForm.svelte';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Neuer Eintrag · GiftDex</title></svelte:head>

<h1 class="mb-1 text-3xl font-black">Neuer Dex-Eintrag</h1>
<p class="mb-6 text-ink-500 dark:text-ink-300">
	Für wen und zu welchem Anlass sammelst du Ideen? Zum Beispiel Petra · Geburtstag.
</p>
<EventForm
	persons={data.persons}
	person={data.person}
	occasion={data.occasion}
	prefill={data.prefill}
	values={form?.values}
	errors={form?.errors}
	submitLabel={data.prefill ? 'Weiter zur Idee' : 'Eintragen'}
	cancelHref={data.prefill ? `/add?${data.prefill}` : '/'}
/>

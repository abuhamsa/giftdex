<script lang="ts">
	import type { PageProps } from './$types';
	import PersonForm from '#lib/components/PersonForm.svelte';
	let { form }: PageProps = $props();
</script>

<svelte:head><title>Neue Person · GiftDex</title></svelte:head>

<h1 class="mb-1 text-3xl font-black">Neue Person</h1>
<p class="mb-6 text-ink-500 dark:text-ink-300">
	Das Profil gilt für alle Anlässe dieser Person: Geburtstag, Weihnachten, …
</p>
<PersonForm values={form?.values} errors={form?.errors} submitLabel="Eintragen" />

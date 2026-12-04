<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import PersonForm from '#lib/components/PersonForm.svelte';
	import { Trash2 } from '@lucide/svelte';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{data.person.name} bearbeiten · GiftDex</title></svelte:head>

<a href="/p/{data.person.id}" class="mb-2 btn-ghost">← {data.person.name}</a>
<h1 class="mb-6 text-3xl font-black">Eintrag bearbeiten</h1>
<PersonForm
	person={data.person}
	values={form?.values}
	errors={form?.errors}
	submitLabel="Speichern"
	action="?/save"
/>

{#if data.person.role === 'owner'}
	<form
		method="POST"
		action="?/delete"
		class="mt-10 border-t-4 border-dashed border-ink-100 pt-6 dark:border-ink-800"
		use:enhance={({ cancel }) => {
			if (!confirm(`${data.person.name} mit allen Ideen endgültig löschen?`)) cancel();
		}}
	>
		<button class="btn-danger"><Trash2 size={16} /> {data.person.name} löschen</button>
	</form>
{/if}

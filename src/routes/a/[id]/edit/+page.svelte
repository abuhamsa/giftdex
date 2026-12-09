<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import EventForm from '#lib/components/EventForm.svelte';
	import { Trash2 } from '@lucide/svelte';
	let { data, form }: PageProps = $props();
	const e = $derived(data.event);
</script>

<svelte:head><title>{e.personName} · {e.label} bearbeiten · GiftDex</title></svelte:head>

<a href="/a/{e.id}" class="mb-2 btn-ghost">← {e.personName} · {e.label}</a>
<h1 class="mb-6 text-3xl font-black">Anlass bearbeiten</h1>
<EventForm
	persons={[data.person]}
	person={data.person.id}
	lockPerson
	event={{ occasion: e.occasion, title: e.title, date: data.ownDate, yearly: e.yearly }}
	values={form?.values}
	errors={form?.errors}
	submitLabel="Speichern"
	cancelHref="/a/{e.id}"
	action="?/save"
/>

<section class="mt-10 max-w-3xl space-y-3 card p-5 ring-dex-200">
	<h2 class="font-black">Anlass löschen</h2>
	<p class="text-sm text-ink-500 dark:text-ink-300">
		Löscht «{e.personName} · {e.label}» mit allen {e.totalCount} Ideen, auch den verschenkten. Die Person
		bleibt im Dex.
	</p>
	<form
		method="POST"
		action="?/delete"
		use:enhance={({ cancel }) => {
			if (!confirm(`«${e.personName} · ${e.label}» mit ${e.totalCount} Ideen löschen?`)) cancel();
		}}
	>
		<button class="btn-danger"><Trash2 size={16} /> Anlass löschen</button>
	</form>
</section>

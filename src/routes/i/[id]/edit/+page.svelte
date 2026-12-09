<script lang="ts">
	import type { PageProps } from './$types';
	import IdeaForm from '#lib/components/IdeaForm.svelte';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{data.idea.title} bearbeiten · GiftDex</title></svelte:head>

<a href="/i/{data.idea.id}" class="mb-2 btn-ghost">← {data.idea.title}</a>
<h1 class="mb-6 text-3xl font-black">Idee bearbeiten</h1>
<IdeaForm
	idea={data.idea}
	values={form?.values}
	errors={form?.errors}
	givers={data.givers}
	events={data.events}
	submitLabel="Speichern"
	cancelHref="/i/{data.idea.id}"
/>

<script lang="ts">
	import type { PageProps } from './$types';
	import IdeaForm from '#lib/components/IdeaForm.svelte';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Neue Idee für {data.person.name} · GiftDex</title></svelte:head>

<a href="/p/{data.person.id}" class="mb-2 btn-ghost">← {data.person.emoji} {data.person.name}</a>
<h1 class="mb-6 text-3xl font-black">Neue Idee für {data.person.name}</h1>
<IdeaForm
	values={form?.values}
	errors={form?.errors}
	givers={data.givers}
	prefill={data.prefill}
	submitLabel="Idee speichern"
	cancelHref="/p/{data.person.id}"
/>

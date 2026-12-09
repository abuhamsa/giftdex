<script lang="ts">
	import type { PageProps } from './$types';
	import IdeaForm from '#lib/components/IdeaForm.svelte';
	let { data, form }: PageProps = $props();
	const e = $derived(data.event);
</script>

<svelte:head><title>Neue Idee für {e.personName} · GiftDex</title></svelte:head>

<a href="/a/{e.id}" class="mb-2 btn-ghost">← {e.personName} · {e.label}</a>
<h1 class="mb-6 text-3xl font-black">Neue Idee für {e.personName} · {e.label}</h1>
<IdeaForm
	values={form?.values}
	errors={form?.errors}
	givers={data.givers}
	prefill={data.prefill}
	submitLabel="Idee speichern"
	cancelHref="/a/{e.id}"
/>

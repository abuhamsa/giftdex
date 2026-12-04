<script lang="ts">
	import type { PageProps } from './$types';
	import { formatPrice } from '#lib/catalog.ts';
	import Mascot from '#lib/components/Mascot.svelte';
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import { Link } from '@lucide/svelte';

	let { data }: PageProps = $props();
	const site = $derived(
		data.prefill?.url ? new URL(data.prefill.url).hostname.replace(/^www\./, '') : null
	);
</script>

<svelte:head><title>Neue Idee · GiftDex</title></svelte:head>

<div class="mx-auto max-w-3xl">
	{#if data.prefill}
		<div class="mb-6 flex items-center gap-4 card p-4">
			<Mascot mood="wow" size={64} class="shrink-0" />
			<div class="min-w-0">
				<p class="truncate text-lg font-black">{data.prefill.title ?? 'Neue Idee'}</p>
				<p class="truncate text-sm text-ink-500 dark:text-ink-300">
					{[
						site,
						data.prefill.priceCents != null &&
							formatPrice(data.prefill.priceCents, data.prefill.currency ?? 'CHF')
					]
						.filter(Boolean)
						.join(' · ')}
				</p>
			</div>
		</div>
	{:else}
		<h1 class="mb-4 text-3xl font-black">Neue Idee</h1>
		<form method="GET" class="mb-6 flex flex-wrap items-end gap-2 card p-4">
			<div class="min-w-0 flex-1">
				<label class="label" for="add-url">🔗 Link aus dem Shop (optional)</label>
				<input
					id="add-url"
					name="url"
					type="url"
					inputmode="url"
					class="input"
					placeholder="https://…"
					autocomplete="off"
				/>
			</div>
			<button class="btn-soft"><Link size={16} /> Übernehmen</button>
		</form>
	{/if}
	<h2 class="mb-4 text-2xl font-black">Für wen ist die Idee?</h2>
	{#if data.persons.length}
		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.persons as p (p.id)}
				<a
					href="/p/{p.id}/new{data.query ? `?${data.query}` : ''}"
					class="flex items-center gap-3 card p-3 transition hover:-translate-y-0.5 hover:ring-dex-300"
				>
					<PersonAvatar person={p} class="h-12 w-12 text-3xl" />
					<span class="min-w-0">
						<span class="block truncate font-black">{p.name}</span>
						<span class="text-xs text-ink-400">{p.openCount} offene Ideen</span>
					</span>
				</a>
			{/each}
		</div>
	{:else}
		<div class="flex flex-col items-center gap-3 py-8 text-center">
			<Mascot mood="sleepy" size={96} />
			<p class="text-ink-500">
				Noch keine Personen im Dex.
				<a href="/p/new" class="font-bold text-dex-600">Erste Person eintragen</a>
			</p>
		</div>
	{/if}
</div>

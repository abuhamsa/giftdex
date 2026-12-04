<script lang="ts">
	import type { PageProps } from './$types';
	import { formatPrice } from '#lib/catalog.ts';
	import Mascot from '#lib/components/Mascot.svelte';

	let { data }: PageProps = $props();
	const site = $derived(
		data.prefill?.url ? new URL(data.prefill.url).hostname.replace(/^www\./, '') : null
	);
</script>

<svelte:head><title>Idee speichern · GiftDex</title></svelte:head>

{#if !data.prefill}
	<div class="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center">
		<Mascot mood="sad" size={120} />
		<p class="font-bold text-ink-500">Hier ist nichts angekommen, kein Link und kein Titel.</p>
		<a href="/lesezeichen" class="btn-soft">So funktioniert das Lesezeichen</a>
	</div>
{:else}
	<div class="mx-auto max-w-3xl">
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
		<h1 class="mb-4 text-2xl font-black">Für wen ist die Idee?</h1>
		{#if data.persons.length}
			<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.persons as p (p.id)}
					<a
						href="/p/{p.id}/new?{data.query}"
						class="flex items-center gap-3 card p-3 transition hover:-translate-y-0.5 hover:ring-dex-300"
					>
						<span
							class="grid h-12 w-12 place-items-center rounded-full bg-dex-50 text-3xl dark:bg-ink-800"
						>
							{p.emoji}
						</span>
						<span class="min-w-0">
							<span class="block truncate font-black">{p.name}</span>
							<span class="text-xs text-ink-400">{p.openCount} offene Ideen</span>
						</span>
					</a>
				{/each}
			</div>
		{:else}
			<p class="text-ink-500">
				Noch keine Personen im Dex. <a href="/p/new" class="font-bold text-dex-600">
					Erste Person eintragen
				</a>
			</p>
		{/if}
	</div>
{/if}

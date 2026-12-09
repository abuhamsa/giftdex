<script lang="ts">
	import type { PageProps } from './$types';
	import { formatPrice } from '#lib/catalog.ts';
	import Mascot from '#lib/components/Mascot.svelte';
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import { Link, Plus } from '@lucide/svelte';

	let { data }: PageProps = $props();
	const q = $derived(data.query ? `?${data.query}` : '');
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
	<h2 class="mb-4 text-2xl font-black">Für wen und welchen Anlass?</h2>
	<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
		{#each data.events as e (e.id)}
			<a
				href="/a/{e.id}/new{q}"
				class="flex items-center gap-3 card p-3 transition hover:-translate-y-0.5 hover:ring-dex-300"
			>
				<PersonAvatar
					person={{ name: e.personName, emoji: e.emoji, photo: e.photo }}
					class="h-12 w-12 text-3xl"
				/>
				<span class="min-w-0">
					<span class="block truncate font-black">{e.personName} · {e.label}</span>
					<span class="text-xs text-ink-400">{e.openCount} offene Ideen</span>
				</span>
			</a>
		{/each}
		<a
			href="/a/new{q}"
			class="flex items-center gap-3 rounded-blob border-3 border-dashed border-ink-200 p-3 font-extrabold text-ink-500 transition hover:border-dex-400 hover:bg-dex-50 hover:text-dex-600 dark:border-ink-700 dark:hover:bg-ink-900"
		>
			<span
				class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-dex-500 text-white shadow-pop"
			>
				<Plus size={24} strokeWidth={3} aria-hidden="true" />
			</span>
			{data.events.length ? 'Neuer Eintrag' : 'Ersten Eintrag erstellen'}
		</a>
	</div>
</div>

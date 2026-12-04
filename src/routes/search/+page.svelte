<script lang="ts">
	import type { PageProps } from './$types';
	import { STATUS } from '#lib/catalog.ts';
	import IdeaThumb from '#lib/components/IdeaThumb.svelte';
	import Mascot from '#lib/components/Mascot.svelte';
	let { data }: PageProps = $props();
	const persons = $derived(data.hits.filter((h) => h.kind === 'person'));
	const ideas = $derived(data.hits.filter((h) => h.kind === 'idea'));
	// Snippets mark matches with «…»; split them so they can be highlighted without {@html}.
	const parts = (s: string) =>
		s.split(/(«[^»]*»)/g).map((t) => ({ hit: t.startsWith('«'), text: t.replace(/[«»]/g, '') }));
</script>

<svelte:head><title>Suche · GiftDex</title></svelte:head>

<h1 class="mb-6 text-3xl font-black">
	{#if data.q}Suche nach «{data.q}»{:else}Suche{/if}
</h1>

{#if !data.q}
	<p class="text-ink-500">Tippe oben einen Namen, eine Idee oder einen Shop ein.</p>
{:else if !data.hits.length}
	<div class="flex flex-col items-center gap-3 card p-10 text-center">
		<Mascot mood="sad" />
		<p class="font-bold text-ink-500">Nichts gefunden. Vielleicht anders schreiben?</p>
	</div>
{:else}
	{#if persons.length}
		<h2 class="mb-3 pixel text-sm text-ink-400">Personen · {persons.length}</h2>
		<ul class="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each persons as h (h.id)}
				<li>
					<a href="/p/{h.personId}" class="flex items-center gap-3 card p-3 hover:ring-dex-200">
						<span class="grid h-12 w-12 place-items-center rounded-full bg-dex-50 text-3xl">
							{h.personEmoji}
						</span>
						<span class="font-black">{h.personName}</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
	{#if ideas.length}
		<h2 class="mb-3 pixel text-sm text-ink-400">Ideen · {ideas.length}</h2>
		<ul class="space-y-2">
			{#each ideas as h (h.id)}
				<li>
					<a href="/i/{h.id}" class="flex items-center gap-3 card p-2.5 pr-4 hover:ring-dex-200">
						<IdeaThumb image={h.image} cat={h.category ?? 'other'} size="sm" />
						<div class="min-w-0 flex-1">
							<p class="truncate font-extrabold">{h.title}</p>
							<p class="truncate text-sm text-ink-500 dark:text-ink-300">
								{h.personEmoji}
								{h.personName}
								{#if h.snippet.includes('«')}· {#each parts(h.snippet) as t, n (n)}{#if t.hit}<mark
												class="rounded bg-yellow-200 px-0.5 text-ink-900"
											>
												{t.text}
											</mark>{:else}{t.text}{/if}{/each}{/if}
							</p>
						</div>
						{#if h.status && h.status !== 'idea'}<span class="chip {STATUS[h.status].chip}">
								{STATUS[h.status].emoji}
							</span>{/if}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

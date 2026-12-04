<script lang="ts">
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import type { PageProps } from './$types';
	import { page } from '$app/state';
	import { setQuery } from '#lib/url.ts';
	import { OCCASION, dexNo, formatPrice, personColor } from '#lib/catalog.ts';
	import { countdownLabel, formatBirthday, formatDate, nextBirthday } from '#lib/dates.ts';
	import DexProgress from '#lib/components/DexProgress.svelte';
	import EventsCard from '#lib/components/EventsCard.svelte';
	import IdeaBrowser from '#lib/components/IdeaBrowser.svelte';
	import IdeaThumb from '#lib/components/IdeaThumb.svelte';
	import Mascot from '#lib/components/Mascot.svelte';
	import TypeBadge from '#lib/components/TypeBadge.svelte';
	import { Pencil, Plus, Share2 } from '@lucide/svelte';

	let { data, form }: PageProps = $props();
	const nextEvent = $derived(data.events.find((e) => e.next));
	const p = $derived(data.person);
	const color = $derived(personColor(p.color));
	const bday = $derived(nextBirthday(p.birthday));
	const canEdit = $derived(p.role === 'owner' || p.role === 'edit');
	const birthdayLine = $derived(
		[
			formatBirthday(p.birthday),
			bday && countdownLabel(bday.days),
			bday?.turns && `wird ${bday.turns}`
		]
			.filter(Boolean)
			.join(' · ')
	);
	const giftLine = (i: (typeof data.ideas)[number]) =>
		[
			formatDate(i.giftedOn),
			i.occasion &&
				OCCASION[i.occasion] &&
				`${OCCASION[i.occasion].emoji} ${OCCASION[i.occasion].label}`,
			i.statusByName && `von ${i.statusByName.split(' ')[0]}`
		]
			.filter(Boolean)
			.join(' · ');

	let tab = $state(page.url.searchParams.get('tab') ?? 'ideas');
	$effect(() => {
		setQuery({ tab }, { tab: 'ideas' });
	});

	const gifted = $derived(
		data.ideas
			.filter((i) => i.status === 'gifted')
			.sort((a, b) => (b.giftedOn ?? '').localeCompare(a.giftedOn ?? ''))
	);
	const giftedByYear = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local, rebuilt on every change
		const m = new Map<string, typeof gifted>();
		for (const i of gifted) {
			const y = i.giftedOn?.slice(0, 4) ?? '?';
			if (!m.has(y)) m.set(y, []);
			m.get(y)!.push(i);
		}
		return [...m.entries()];
	});
	const sizes = $derived(
		(
			[
				['top', 'Oberteil'],
				['bottom', 'Hose'],
				['shoes', 'Schuhe'],
				['ring', 'Ring'],
				['other', 'Sonstiges']
			] as const
		).filter(([k]) => p.sizes[k])
	);
	const roleLabel = { owner: 'Besitzer:in', edit: 'Bearbeiten', view: 'Ansehen' };
</script>

<svelte:head><title>{p.name} · GiftDex</title></svelte:head>

<!-- dex entry header -->
<section class="mb-6 overflow-hidden rounded-blob bg-gradient-to-br {color.card} p-1.5 shadow-soft">
	<div
		class="grid gap-5 rounded-[1.5rem] bg-white/60 p-5 sm:grid-cols-[auto_1fr] dark:bg-ink-900/75"
	>
		<div class="relative mx-auto">
			<div
				class="grid h-32 w-32 place-items-center rounded-[2rem] border-4 border-ink-800 bg-gradient-to-br from-white to-ink-50 text-7xl shadow-pop dark:border-ink-600 dark:from-ink-800 dark:to-ink-900"
			>
				<PersonAvatar person={p} square class="wiggle h-full w-full" />
			</div>
			<span
				class="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-ink-800 px-2.5 py-0.5 pixel text-xs text-white"
			>
				{dexNo(p.id)}
			</span>
		</div>
		<div class="min-w-0 space-y-2">
			<div class="flex flex-wrap items-start gap-2">
				<div class="min-w-0">
					<h1 class="text-3xl font-black text-ink-900 dark:text-white">{p.name}</h1>
					{#if p.nickname}<p class="text-ink-500 dark:text-ink-300">«{p.nickname}»</p>{/if}
				</div>
				<div class="ml-auto flex flex-wrap gap-2">
					{#if canEdit}<a href="/p/{p.id}/edit" class="btn-soft">
							<Pencil size={16} /> Bearbeiten
						</a>{/if}
					<a href="/p/{p.id}/share" class="btn-soft">
						<Share2 size={16} />
						{p.role === 'owner' ? 'Teilen' : 'Geteilt'}
					</a>
				</div>
			</div>
			{#if p.interests.length}
				<div class="flex flex-wrap gap-1.5">
					{#each p.interests as t (t)}<TypeBadge type={t} />{/each}
				</div>
			{/if}
			<div class="flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold text-ink-600 dark:text-ink-300">
				{#if p.birthday}
					<span>🎂 {birthdayLine}</span>
				{/if}
				{#if nextEvent?.next}
					<span>{nextEvent.label} {countdownLabel(nextEvent.next.days)}</span>
				{/if}
				<span title={data.members.map((m) => `${m.name} (${roleLabel[m.role]})`).join(', ')}>
					🤝 {data.members.map((m) => m.name.split(' ')[0]).join(', ')}
				</span>
			</div>
			<div class="max-w-md pt-1"><DexProgress seen={p.totalCount} caught={p.giftedCount} /></div>
		</div>
	</div>
</section>

<div class="mb-5 flex flex-wrap items-center gap-2">
	<div
		class="flex rounded-full bg-white p-1 shadow-pop ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700"
		role="tablist"
	>
		{#each [['ideas', `💡 Ideen (${p.openCount})`], ['caught', `🎉 Gefangen (${p.giftedCount})`], ['profile', '📋 Profil']] as [k, label] (k)}
			<button
				type="button"
				role="tab"
				aria-selected={tab === k}
				class="cursor-pointer rounded-full px-3 py-1.5 text-sm font-bold transition {tab === k
					? 'bg-dex-500 text-white'
					: 'text-ink-500 hover:text-ink-800 dark:text-ink-300'}"
				onclick={() => (tab = k)}
			>
				{label}
			</button>
		{/each}
	</div>
	<a href="/p/{p.id}/new" class="ml-auto btn-primary"><Plus size={18} /> Idee</a>
</div>

{#if tab === 'ideas'}
	<IdeaBrowser ideas={data.ideas} />
{:else if tab === 'caught'}
	{#if !gifted.length}
		<div class="flex flex-col items-center gap-3 card p-10 text-center">
			<Mascot mood="sleepy" />
			<p class="font-bold text-ink-500">
				Noch nichts verschenkt. Markiere eine Idee als «Verschenkt», dann landet sie hier.
			</p>
		</div>
	{:else}
		{#each giftedByYear as [year, items] (year)}
			<h2 class="mb-3 pixel text-lg text-ink-500">{year}</h2>
			<ul class="mb-8 space-y-2">
				{#each items as i (i.id)}
					<li>
						<a href="/i/{i.id}" class="flex items-center gap-3 card p-2.5 pr-4 hover:ring-dex-200">
							<IdeaThumb image={i.image} cat={i.category} size="sm" />
							<div class="min-w-0 flex-1">
								<p class="truncate font-extrabold">{i.title}</p>
								<p class="text-sm text-ink-500 dark:text-ink-300">
									{giftLine(i)}
								</p>
							</div>
							{#if i.priceCents != null}<span class="text-sm font-bold text-ink-500">
									{formatPrice(i.priceCents, i.currency)}
								</span>{/if}
						</a>
					</li>
				{/each}
			</ul>
		{/each}
	{/if}
{:else}
	<div class="grid gap-4 sm:grid-cols-2">
		{#each [['💚 Mag', p.likes], ['🚫 Mag nicht / No-Gos', p.dislikes], ['📦 Hat schon', p.hasAlready], ['📝 Notizen', p.notes]] as [label, text] (label)}
			<div class="card p-5">
				<h3 class="mb-2 font-black">{label}</h3>
				{#if text}<p class="whitespace-pre-line text-ink-700 dark:text-ink-200">{text}</p>{:else}<p
						class="text-ink-300"
					>
						–
					</p>{/if}
			</div>
		{/each}
		<EventsCard events={data.events} birthday={p.birthday} {canEdit} errors={form?.eventErrors} />
		<div class="card p-5 sm:col-span-2">
			<h3 class="mb-2 font-black">📏 Grössen</h3>
			{#if sizes.length}
				<dl class="flex flex-wrap gap-3">
					{#each sizes as [k, label] (k)}
						<div class="rounded-2xl bg-ink-50 px-4 py-2 dark:bg-ink-800">
							<dt class="text-xs font-bold text-ink-400">{label}</dt>
							<dd class="font-black">{p.sizes[k]}</dd>
						</div>
					{/each}
				</dl>
			{:else}<p class="text-ink-300">–</p>{/if}
		</div>
		{#if canEdit}<a href="/p/{p.id}/edit" class="btn-soft w-fit">
				<Pencil size={16} /> Profil bearbeiten
			</a>{/if}
	</div>
{/if}

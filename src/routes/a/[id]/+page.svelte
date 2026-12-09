<script lang="ts">
	import type { PageProps } from './$types';
	import { page } from '$app/state';
	import { setQuery } from '#lib/url.ts';
	import { OCCASION, dexNo, personColor } from '#lib/catalog.ts';
	import { countdownLabel, formatBirthday, nextDate } from '#lib/dates.ts';
	import DexProgress from '#lib/components/DexProgress.svelte';
	import GiftHistory from '#lib/components/GiftHistory.svelte';
	import IdeaBrowser from '#lib/components/IdeaBrowser.svelte';
	import PersonAvatar from '#lib/components/PersonAvatar.svelte';
	import { Pencil, Share2, UserRound } from '@lucide/svelte';

	let { data }: PageProps = $props();
	const e = $derived(data.event);
	const occ = $derived(OCCASION[e.occasion] ?? OCCASION.anytime);
	const color = $derived(personColor(e.color));
	const canEdit = $derived(e.role === 'owner' || e.role === 'edit');
	const next = $derived(nextDate(e.date, e.yearly));
	const dateLine = $derived(
		e.date
			? [
					e.yearly ? `${formatBirthday(e.date)} jedes Jahr` : formatBirthday(e.date),
					next ? countdownLabel(next.days) : 'vorbei',
					next?.years && e.occasion === 'birthday' && `wird ${next.years}`
				]
					.filter(Boolean)
					.join(' · ')
			: null
	);
	const roleLabel = { owner: 'Besitzer:in', edit: 'Bearbeiten', view: 'Ansehen' };

	let tab = $state(page.url.searchParams.get('tab') ?? 'ideas');
	$effect(() => {
		setQuery({ tab }, { tab: 'ideas' });
	});
</script>

<svelte:head><title>{e.personName} · {e.title || occ.label} · GiftDex</title></svelte:head>

<section class="mb-6 overflow-hidden rounded-blob bg-gradient-to-br {color.card} p-1.5 shadow-soft">
	<div
		class="grid gap-5 rounded-[1.5rem] bg-white/60 p-5 sm:grid-cols-[auto_1fr] dark:bg-ink-900/75"
	>
		<div class="relative mx-auto">
			<a
				href="/p/{e.personId}"
				class="grid h-32 w-32 place-items-center rounded-[2rem] border-4 border-ink-800 bg-gradient-to-br from-white to-ink-50 text-7xl shadow-pop dark:border-ink-600 dark:from-ink-800 dark:to-ink-900"
				aria-label="Profil von {e.personName}"
			>
				<PersonAvatar
					person={{ name: e.personName, emoji: e.emoji, photo: e.photo }}
					square
					class="wiggle h-full w-full"
				/>
			</a>
			<span
				class="absolute -top-3 -right-3 grid h-14 w-14 place-items-center rounded-full bg-white text-3xl shadow-pop ring-4 ring-ink-800 dark:bg-ink-800 dark:ring-ink-600"
				aria-hidden="true"
			>
				{occ.emoji}
			</span>
			<span
				class="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-ink-800 px-2.5 py-0.5 pixel text-xs text-white"
			>
				{dexNo(e.id)}
			</span>
		</div>
		<div class="min-w-0 space-y-2">
			<div class="flex flex-wrap items-start gap-2">
				<div class="min-w-0">
					<h1 class="text-3xl font-black text-ink-900 dark:text-white">
						{e.personName} <span class="text-ink-400">·</span>
						{e.title || occ.label}
					</h1>
					{#if e.title}<p class="font-bold text-ink-500 dark:text-ink-300">
							{occ.emoji}
							{occ.label}
						</p>{/if}
				</div>
				<div class="ml-auto flex flex-wrap gap-2">
					{#if canEdit}<a href="/a/{e.id}/edit" class="btn-soft">
							<Pencil size={16} /> Bearbeiten
						</a>{/if}
					<a href="/p/{e.personId}" class="btn-soft"><UserRound size={16} /> Profil</a>
					<a href="/p/{e.personId}/share" class="btn-soft">
						<Share2 size={16} />
						{e.role === 'owner' ? 'Teilen' : 'Geteilt'}
					</a>
				</div>
			</div>
			<div class="flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold text-ink-600 dark:text-ink-300">
				{#if dateLine}
					<span>📅 {dateLine}</span>
				{:else if e.occasion === 'birthday'}
					<a href="/p/{e.personId}/edit" class="underline decoration-dotted">
						🎂 Geburtstag im Profil eintragen
					</a>
				{/if}
				<span title={data.members.map((m) => `${m.name} (${roleLabel[m.role]})`).join(', ')}>
					🤝 {data.members.map((m) => m.name.split(' ')[0]).join(', ')}
				</span>
			</div>
			<div class="max-w-md pt-1"><DexProgress seen={e.totalCount} caught={e.giftedCount} /></div>
		</div>
	</div>
</section>

<div class="mb-5 flex flex-wrap items-center gap-2">
	<div
		class="flex rounded-full bg-white p-1 shadow-pop ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700"
		role="tablist"
	>
		{#each [['ideas', `💡 Ideen (${e.openCount})`], ['caught', `🎉 Gefangen (${e.giftedCount})`]] as [k, label] (k)}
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
</div>

{#if tab === 'caught'}
	<GiftHistory ideas={data.ideas} />
{:else}
	<IdeaBrowser ideas={data.ideas} addHref="/a/{e.id}/new" />
{/if}

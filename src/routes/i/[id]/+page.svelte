<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { OCCASION, STATUSES, formatPrice } from '#lib/catalog.ts';
	import { formatDate, todayIso } from '#lib/dates.ts';
	import Confetti from '#lib/components/Confetti.svelte';
	import FavButton from '#lib/components/FavButton.svelte';
	import Hearts from '#lib/components/Hearts.svelte';
	import IdeaThumb from '#lib/components/IdeaThumb.svelte';
	import TypeBadge from '#lib/components/TypeBadge.svelte';
	import { ExternalLink, Pencil, Send, Trash2 } from '@lucide/svelte';

	let { data, form }: PageProps = $props();
	const i = $derived(data.idea);
	const occ = $derived(i.occasion ? OCCASION[i.occasion] : null);
	const locked = $derived(
		i.status !== 'idea' &&
			i.statusBy !== null &&
			i.statusBy !== data.user.id &&
			!data.canOverrideStatus
	);
	const currentIndex = $derived(STATUSES.findIndex((s) => s.key === i.status));
	let giftedOn = $state(todayIso());
	let comment = $state('');
	const timeOf = (iso: string) =>
		new Date(iso).toLocaleString('de-CH', {
			day: 'numeric',
			month: 'numeric',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
</script>

<svelte:head><title>{i.title} · GiftDex</title></svelte:head>

{#if form && 'celebrate' in form && form.celebrate}
	{#key form}<Confetti />{/key}
{/if}

<a href="/p/{i.personId}" class="mb-3 btn-ghost">← {i.personEmoji} {i.personName}</a>

<div class="grid gap-6 lg:grid-cols-[22rem_1fr]">
	<div class="space-y-3">
		<div class="relative card p-3">
			<IdeaThumb image={i.image} cat={i.category} size="lg" />
			<div class="absolute top-5 right-5"><FavButton ideaId={i.id} on={i.favorite} big /></div>
		</div>
		{#if i.url}
			<a
				href={i.url}
				target="_blank"
				rel="noopener noreferrer nofollow"
				class="btn-primary w-full text-base"
			>
				<ExternalLink size={18} /> Zum Shop {#if i.site}<span class="font-semibold opacity-80">
						({i.site})
					</span>{/if}
			</a>
		{/if}
	</div>

	<div class="space-y-5">
		<section class="space-y-3 card p-6">
			<div class="flex flex-wrap items-center gap-2">
				<TypeBadge type={i.category} />
				{#if occ}<span class="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-200">
						{occ.emoji}
						{occ.label}
					</span>{/if}
				{#if i.giver}<span
						class="chip bg-mint-100 text-mint-900 dark:bg-mint-900 dark:text-mint-100"
					>
						🎁 Schenkt: {i.giver}
					</span>{/if}
				{#if i.favoriteCount}<span class="chip bg-yellow-100 text-yellow-900">
						⭐ {i.favoriteCount}× Favorit
					</span>{/if}
			</div>
			<h1 class="text-3xl font-black text-ink-900 dark:text-white">{i.title}</h1>
			{#if i.priceCents != null}<p class="pixel text-2xl text-dex-600 dark:text-dex-300">
					{formatPrice(i.priceCents, i.currency)}
				</p>{/if}
			{#if i.description}<p class="whitespace-pre-line text-ink-700 dark:text-ink-200">
					{i.description}
				</p>{/if}
			<p class="text-xs text-ink-400">
				{['Erfasst', i.createdByName && `von ${i.createdByName}`, `am ${formatDate(i.createdAt)}`]
					.filter(Boolean)
					.join(' ')}
			</p>
			<div class="border-t-2 border-dashed border-ink-100 pt-3 dark:border-ink-800">
				<p class="label">Deine Bewertung</p>
				<Hearts avg={i.avgRating} count={i.ratingCount} mine={i.myRating} ideaId={i.id} size="lg" />
			</div>
			{#if data.canEdit}
				<div class="flex gap-2 pt-1">
					<a href="/i/{i.id}/edit" class="btn-soft"><Pencil size={16} /> Bearbeiten</a>
					<form
						method="POST"
						action="?/delete"
						use:enhance={({ cancel }) => {
							if (!confirm('Diese Idee löschen?')) cancel();
						}}
					>
						<button class="btn-danger"><Trash2 size={16} /> Löschen</button>
					</form>
				</div>
			{/if}
		</section>

		<!-- status track -->
		<section class="space-y-4 card p-6">
			<h2 class="text-lg font-black">Status</h2>
			<ol class="grid grid-cols-4 gap-1.5">
				{#each STATUSES as s, n (s.key)}
					<li>
						<form
							method="POST"
							action="?/status"
							use:enhance={() =>
								async ({ update }) =>
									update({ reset: false })}
						>
							<input type="hidden" name="status" value={s.key} />
							{#if s.key === 'gifted'}<input type="hidden" name="giftedOn" value={giftedOn} />{/if}
							<button
								class="flex w-full cursor-pointer flex-col items-center gap-1 rounded-2xl px-1 py-3 text-xs font-extrabold transition disabled:cursor-not-allowed {n <=
								currentIndex
									? s.chip + ' shadow-pop'
									: 'bg-ink-50 text-ink-400 hover:bg-ink-100 dark:bg-ink-800'} {i.status === s.key
									? 'ring-3 ring-ink-800 dark:ring-white'
									: ''}"
								disabled={locked || i.status === s.key}
								aria-current={i.status === s.key ? 'step' : undefined}
							>
								<span class="text-2xl">{s.emoji}</span>{s.label}
							</button>
						</form>
					</li>
				{/each}
			</ol>
			{#if i.status !== 'gifted' && !locked}
				<label class="flex items-center gap-2 text-sm text-ink-500">
					Verschenkt am <input type="date" bind:value={giftedOn} class="input w-auto py-1" />
				</label>
			{/if}
			{#if i.status !== 'idea' && i.statusByName}
				<p class="text-sm text-ink-500 dark:text-ink-300">
					{STATUSES[currentIndex].emoji}
					{STATUSES[currentIndex].label} von <b>{i.statusByName}</b>
					am {formatDate(i.status === 'gifted' ? i.giftedOn : i.statusAt)}
				</p>
			{/if}
			{#if locked}
				<p
					class="rounded-2xl bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-900 dark:bg-sky-950 dark:text-sky-100"
				>
					{i.statusByName} kümmert sich darum. Nur sie/er oder jemand mit Bearbeiten-Recht kann das ändern.
				</p>
			{/if}
		</section>

		<!-- comments -->
		<section class="space-y-4 card p-6">
			<h2 class="text-lg font-black">💬 Kommentare</h2>
			{#if data.comments.length}
				<ul class="space-y-3">
					{#each data.comments as c (c.id)}
						<li class="flex gap-3">
							<span
								class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-dex-100 font-black text-dex-700"
							>
								{(c.userName ?? '?').slice(0, 1)}
							</span>
							<div
								class="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-ink-50 px-4 py-2 dark:bg-ink-800"
							>
								<p class="text-xs font-bold text-ink-400">
									{c.userName ?? 'Gelöscht'} · {timeOf(c.createdAt)}
								</p>
								<p class="whitespace-pre-line">{c.body}</p>
							</div>
							{#if c.userId === data.user.id || data.canOverrideStatus}
								<form method="POST" action="?/deleteComment" use:enhance>
									<input type="hidden" name="commentId" value={c.id} />
									<button class="btn-ghost" aria-label="Kommentar löschen">
										<Trash2 size={14} />
									</button>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<form
				method="POST"
				action="?/comment"
				use:enhance={() =>
					async ({ update }) => {
						await update();
						comment = '';
					}}
				class="flex gap-2"
			>
				<input
					name="body"
					class="input"
					placeholder="Was meinst du dazu?"
					maxlength="1000"
					bind:value={comment}
					autocomplete="off"
					aria-label="Kommentar"
				/>
				<button class="btn-primary shrink-0" disabled={!comment.trim()} aria-label="Senden">
					<Send size={16} />
				</button>
			</form>
		</section>
	</div>
</div>

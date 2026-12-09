<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount, untrack } from 'svelte';
	import { CATEGORIES, formatPrice } from '#lib/catalog.ts';
	import { titleFromUrl } from '#lib/links.ts';
	import { centsToInput } from '#lib/price.ts';
	import type { IdeaView } from '#lib/server/ideas.ts';
	import type { Prefill } from '#lib/server/prefill.ts';
	import IdeaThumb from './IdeaThumb.svelte';
	import { ImagePlus, LoaderCircle, Sparkles, X } from '@lucide/svelte';

	type Values = Record<string, string | string[]>;
	let {
		idea = null,
		values = null,
		errors = {},
		submitLabel,
		cancelHref,
		action = undefined,
		prefill = null,
		givers = [],
		events = []
	}: {
		idea?: IdeaView | null;
		values?: Values | null;
		errors?: Record<string, string>;
		submitLabel: string;
		cancelHref: string;
		action?: string;
		/** handed over by the bookmarklet or the share menu */
		prefill?: Prefill | null;
		/** names to suggest for "who gives it" */
		givers?: string[];
		/** editing: entries the idea can be moved to */
		events?: { id: number; personName: string; label: string }[];
	} = $props();

	// The fields start from the saved idea (or the values sent back after an error) and are then
	// owned by this form.
	const start = untrack(() => ({ idea, values, prefill: values ? null : prefill }));
	const v = (key: string, fallback: string | number | null | undefined = '') =>
		start.values ? String(start.values[key] ?? '') : String(fallback ?? '');

	let url = $state(v('url', start.idea?.url ?? start.prefill?.url));
	let title = $state(v('title', start.idea?.title ?? start.prefill?.title));
	let description = $state(v('description', start.idea?.description));
	let price = $state(v('price', centsToInput(start.idea?.priceCents ?? start.prefill?.priceCents)));
	let image = $state(v('image', start.idea?.image));
	let category = $state(v('category', start.idea?.category ?? 'other'));
	let eventId = $state(v('event', start.idea?.eventId));
	let giver = $state(v('giver', start.idea?.giver));
	/** entries by person, for the optgroups */
	const personGroups = $derived(
		[...new Set(events.map((e) => e.personName))].map(
			(name) => [name, events.filter((e) => e.personName === name)] as const
		)
	);
	let loading = $state(false);
	let uploading = $state(false);
	let saving = $state(false);
	let notice = $state('');
	let lastFetched = '';
	/** title was guessed from the URL, so the shop's real title may replace it */
	let titleGuessed = false;
	let dragging = $state(false);

	interface PreviewResponse {
		url?: string;
		title?: string;
		description?: string;
		priceCents?: number;
		currency?: string;
		image?: string;
		site?: string;
		blocked?: boolean;
	}
	interface UploadResponse {
		image?: string;
		message?: string;
	}

	async function loadPreview() {
		const target = url.trim();
		if (!target || target === lastFetched) return;
		lastFetched = target;
		notice = '';
		// Fill in a title from the link right away; the shop's own title replaces it if it comes.
		const guess = titleFromUrl(/^https?:\/\//i.test(target) ? target : `https://${target}`);
		if (guess && (!title || titleGuessed)) {
			title = guess;
			titleGuessed = true;
		}
		loading = true;
		try {
			const res = await fetch('/api/preview', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ url: target })
			});
			const data = res.ok ? ((await res.json()) as PreviewResponse | null) : null;
			if (!data) {
				notice = 'Das ist kein gültiger Link.';
				return;
			}
			if (data.url) url = lastFetched = data.url;
			if (data.blocked) {
				notice = `${data.site ?? 'Der Shop'} lässt keine automatischen Abrufe zu${title ? ': Titel aus dem Link übernommen' : ''}. Preis selbst eintragen, Bild im Shop kopieren und hier mit Strg+V einfügen.`;
				return;
			}
			const filled: string[] = [];
			if (data.title && (!title || titleGuessed)) {
				title = data.title;
				titleGuessed = false;
				filled.push('Titel');
			}
			if (data.priceCents != null && !price) {
				price = centsToInput(data.priceCents);
				filled.push(`Preis (${formatPrice(data.priceCents, data.currency ?? 'CHF')})`);
			}
			if (data.image && !image) {
				image = data.image;
				filled.push('Bild');
			}
			if (data.description && !description) description = data.description;
			notice = filled.length
				? `✨ Übernommen: ${filled.join(', ')}`
				: 'Der Shop verrät leider nichts: trag die Infos selbst ein.';
		} catch {
			notice = 'Der Link konnte nicht geladen werden.';
		} finally {
			loading = false;
		}
	}

	/** Values from the bookmarklet: load its picture; ask the shop only for what is still missing. */
	onMount(() => {
		const p = start.prefill;
		if (!p) return;
		const filled = [p.title && 'Titel', p.priceCents != null && 'Preis'].filter(Boolean);
		notice = filled.length ? `✨ Aus dem Shop übernommen: ${filled.join(', ')}` : '';
		if (p.url && (!p.title || p.priceCents == null) && !p.imageUrl) void loadPreview();
		else lastFetched = url.trim();
		if (p.imageUrl) void loadImage(p.imageUrl);
	});

	async function loadImage(src: string) {
		uploading = true;
		try {
			const res = await fetch('/api/fetch-image', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ url: src })
			});
			const data = res.ok ? ((await res.json()) as UploadResponse) : null;
			if (data?.image) {
				image = data.image;
				if (notice.startsWith('✨')) notice += ', Bild';
			} else {
				notice += `${notice ? '. ' : ''}Das Bild liess sich nicht laden: im Shop kopieren und hier mit Strg+V einfügen.`;
			}
		} finally {
			uploading = false;
		}
	}

	async function uploadFile(file: File) {
		uploading = true;
		notice = '';
		try {
			const fd = new FormData();
			fd.append('file', file);
			const res = await fetch('/api/upload', { method: 'POST', body: fd });
			const data = (await res.json().catch(() => null)) as UploadResponse | null;
			if (res.ok && data?.image) image = data.image;
			else notice = data?.message ?? 'Das Bild konnte nicht gespeichert werden.';
		} finally {
			uploading = false;
		}
	}

	/** Ctrl+V anywhere in the form: a copied picture becomes the idea's image. */
	function onPaste(e: ClipboardEvent) {
		const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
		if (!file) return;
		e.preventDefault();
		void uploadFile(file);
	}

	function onDrop(e: DragEvent) {
		dragging = false;
		const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
		if (!file) return;
		e.preventDefault();
		void uploadFile(file);
	}

	async function upload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (file) await uploadFile(file);
		input.value = '';
	}
</script>

<form
	method="POST"
	{action}
	onpaste={onPaste}
	class="grid gap-6 lg:grid-cols-[1fr_18rem]"
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			await update({ reset: false });
			saving = false;
		};
	}}
>
	<div class="space-y-6">
		<section class="space-y-4 card p-5">
			<div>
				<label class="label" for="url">🔗 Link</label>
				<div class="flex gap-2">
					<input
						id="url"
						name="url"
						class="input"
						type="text"
						inputmode="url"
						placeholder="https://… (Titel, Preis und Bild werden automatisch geholt)"
						bind:value={url}
						onblur={() => void loadPreview()}
						onpaste={() => setTimeout(() => void loadPreview(), 0)}
						autocomplete="off"
					/>
					<button
						type="button"
						class="btn-soft shrink-0"
						onclick={() => ((lastFetched = ''), loadPreview())}
						disabled={!url || loading}
						title="Infos vom Link holen"
					>
						{#if loading}<LoaderCircle size={16} class="animate-spin" />{:else}<Sparkles
								size={16}
							/>{/if}
						<span class="hidden sm:inline">Holen</span>
					</button>
				</div>
				{#if errors.url}<p class="field-error">{errors.url}</p>{/if}
				{#if notice}<p
						class="mt-2 text-sm font-semibold text-ink-500 dark:text-ink-300"
						aria-live="polite"
					>
						{notice}
					</p>{/if}
			</div>
			<div>
				<label class="label" for="title">Was ist es? *</label>
				<input
					id="title"
					name="title"
					class="input text-lg font-bold"
					required
					maxlength="200"
					bind:value={title}
					oninput={() => (titleGuessed = false)}
					autocomplete="off"
				/>
				{#if errors.title}<p class="field-error">{errors.title}</p>{/if}
			</div>
			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label class="label" for="price">Preis (CHF)</label>
					<input
						id="price"
						name="price"
						class="input"
						inputmode="decimal"
						placeholder="z. B. 49.90"
						bind:value={price}
						autocomplete="off"
					/>
					{#if errors.price}<p class="field-error">{errors.price}</p>{/if}
				</div>
				{#if events.length}
					<div>
						<label class="label" for="event">Für</label>
						<select id="event" name="event" class="input" bind:value={eventId}>
							{#each personGroups as [name, list] (name)}
								<optgroup label={name}>
									{#each list as e (e.id)}
										<option value={String(e.id)}>{e.personName} · {e.label}</option>
									{/each}
								</optgroup>
							{/each}
						</select>
					</div>
				{/if}
			</div>
			<div>
				<label class="label" for="giver">🎁 Wer schenkt es?</label>
				<input
					id="giver"
					name="giver"
					class="input"
					maxlength="60"
					list="giver-list"
					placeholder="z. B. Oma, Gotti, wir (leer lassen, wenn noch offen)"
					bind:value={giver}
					autocomplete="off"
				/>
				<datalist id="giver-list">
					{#each givers as g (g)}<option value={g}></option>{/each}
				</datalist>
				{#if givers.length}
					<div class="mt-2 flex flex-wrap gap-1.5">
						{#each givers.slice(0, 8) as g (g)}
							<button
								type="button"
								class="chip cursor-pointer px-2.5 py-1 text-xs transition {giver === g
									? 'bg-dex-500 text-white'
									: 'bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-200'}"
								aria-pressed={giver === g}
								onclick={() => (giver = giver === g ? '' : g)}
							>
								{g}
							</button>
						{/each}
					</div>
				{/if}
			</div>
			<div>
				<label class="label" for="description">Notiz</label>
				<textarea
					id="description"
					name="description"
					class="input"
					rows="3"
					maxlength="2000"
					placeholder="Farbe, Grösse, wo gesehen…"
					bind:value={description}></textarea>
			</div>
		</section>

		<section class="card p-5">
			<fieldset>
				<legend class="label">Kategorie</legend>
				<div class="flex flex-wrap gap-2">
					{#each CATEGORIES as c (c.key)}
						<label class="cursor-pointer">
							<input
								type="radio"
								name="category"
								value={c.key}
								bind:group={category}
								class="peer sr-only"
							/>
							<span
								class="chip {c.chip} px-3 py-1.5 text-sm uppercase opacity-40 grayscale transition peer-checked:opacity-100 peer-checked:shadow-pop peer-checked:grayscale-0 peer-focus-visible:outline-3 peer-focus-visible:outline-lens hover:opacity-80"
							>
								{c.emoji}
								{c.label}
							</span>
						</label>
					{/each}
				</div>
			</fieldset>
		</section>
	</div>

	<aside class="space-y-3">
		<div
			class="overflow-hidden card p-3 transition {dragging ? 'ring-4 ring-lens' : ''}"
			role="group"
			aria-label="Bild"
			ondragover={(e) => {
				e.preventDefault();
				dragging = true;
			}}
			ondragleave={() => (dragging = false)}
			ondrop={onDrop}
		>
			<IdeaThumb image={image || null} cat={category} size="lg" />
			<input type="hidden" name="image" value={image} />
			<div class="mt-3 flex gap-2">
				<label class="btn-soft flex-1 cursor-pointer">
					{#if uploading}<LoaderCircle size={16} class="animate-spin" />{:else}<ImagePlus
							size={16}
						/>{/if}
					{image ? 'Anderes Bild' : 'Bild hochladen'}
					<input type="file" accept="image/*" class="sr-only" onchange={(e) => void upload(e)} />
				</label>
				{#if image}
					<button
						type="button"
						class="btn-ghost"
						onclick={() => (image = '')}
						aria-label="Bild entfernen"
					>
						<X size={16} />
					</button>
				{/if}
			</div>
			{#if !image}<p class="mt-2 text-center text-xs text-ink-400">
					Bild hierher ziehen oder kopiertes Bild mit Strg+V einfügen. Ohne Bild zeigt GiftDex das
					Kategorie-Icon.
				</p>{/if}
		</div>
		<button class="btn-primary w-full text-base" disabled={saving || uploading}>
			{saving ? 'Speichert…' : submitLabel}
		</button>
		<a href={cancelHref} class="btn-soft w-full">Abbrechen</a>
	</aside>
</form>

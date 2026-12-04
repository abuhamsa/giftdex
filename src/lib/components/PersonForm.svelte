<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { AVATARS, CATEGORIES, PERSON_COLORS } from '#lib/catalog.ts';
	import { parseBirthday } from '#lib/dates.ts';
	import type { PersonDetail } from '#lib/server/persons.ts';

	type Values = Record<string, string | string[]>;
	let {
		person = null,
		values = null,
		errors = {},
		submitLabel,
		action = undefined
	}: {
		person?: PersonDetail | null;
		values?: Values | null;
		errors?: Record<string, string>;
		submitLabel: string;
		action?: string;
	} = $props();

	const start = untrack(() => ({ person, values }));
	const b = start.person ? parseBirthday(start.person.birthday) : null;
	const v = (key: string, fallback: string | number | null | undefined = '') =>
		values ? String(values[key] ?? '') : String(fallback ?? '');

	let emoji = $state(v('emoji', start.person?.emoji ?? '🐱'));
	let color = $state(v('color', start.person?.color ?? 'pink'));
	let interests = $state<string[]>(
		start.values
			? ((start.values.interests as string[]) ?? [])
			: [...(start.person?.interests ?? [])]
	);
	let saving = $state(false);

	const months = [
		'Jan',
		'Feb',
		'März',
		'April',
		'Mai',
		'Juni',
		'Juli',
		'Aug',
		'Sept',
		'Okt',
		'Nov',
		'Dez'
	];
</script>

<form
	method="POST"
	{action}
	class="space-y-6"
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			await update({ reset: false });
			saving = false;
		};
	}}
>
	<section class="space-y-4 card p-5">
		<div class="grid gap-4 sm:grid-cols-2">
			<div>
				<label class="label" for="name">Name *</label>
				<input
					id="name"
					name="name"
					class="input"
					required
					maxlength="60"
					value={v('name', person?.name)}
					autocomplete="off"
				/>
				{#if errors.name}<p class="field-error">{errors.name}</p>{/if}
			</div>
			<div>
				<label class="label" for="nickname">Spitzname</label>
				<input
					id="nickname"
					name="nickname"
					class="input"
					maxlength="60"
					value={v('nickname', person?.nickname)}
					autocomplete="off"
				/>
			</div>
		</div>

		<fieldset>
			<legend class="label">Avatar</legend>
			<div class="flex flex-wrap gap-1.5">
				{#each AVATARS as a (a)}
					<label class="cursor-pointer">
						<input type="radio" name="emoji" value={a} bind:group={emoji} class="peer sr-only" />
						<span
							class="grid h-11 w-11 place-items-center rounded-2xl bg-ink-50 text-2xl transition peer-checked:scale-110 peer-checked:bg-dex-100 peer-checked:ring-3 peer-checked:ring-dex-400 peer-focus-visible:outline-3 peer-focus-visible:outline-lens hover:bg-ink-100 dark:bg-ink-800"
						>
							{a}
						</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<fieldset>
			<legend class="label">Kartenfarbe</legend>
			<div class="flex flex-wrap gap-2">
				{#each Object.entries(PERSON_COLORS) as [key, c] (key)}
					<label class="cursor-pointer" title={c.label}>
						<input type="radio" name="color" value={key} bind:group={color} class="peer sr-only" />
						<span
							class="block h-9 w-9 rounded-full {c.dot} ring-offset-2 transition peer-checked:ring-3 peer-checked:ring-ink-700 peer-focus-visible:outline-3 peer-focus-visible:outline-lens dark:ring-offset-ink-900"
						></span>
						<span class="sr-only">{c.label}</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<fieldset>
			<legend class="label">
				Geburtstag <span class="font-normal text-ink-400">(Jahr freiwillig)</span>
			</legend>
			<div class="flex gap-2">
				<input
					name="bday_day"
					class="input w-20"
					type="number"
					min="1"
					max="31"
					placeholder="Tag"
					aria-label="Tag"
					value={v('bday_day', b?.day)}
				/>
				<select
					name="bday_month"
					class="input w-32"
					aria-label="Monat"
					value={v('bday_month', b?.month)}
				>
					<option value="">Monat</option>
					{#each months as m, i (m)}<option value={String(i + 1)}>{m}</option>{/each}
				</select>
				<input
					name="bday_year"
					class="input w-28"
					type="number"
					min="1900"
					max="2100"
					placeholder="Jahr"
					aria-label="Jahr"
					value={v('bday_year', b?.year)}
				/>
			</div>
			{#if errors.birthday}<p class="field-error">{errors.birthday}</p>{/if}
		</fieldset>
	</section>

	<section class="space-y-3 card p-5">
		<h2 class="text-lg font-black">
			Typen <span class="text-sm font-semibold text-ink-400">: Interessen der Person</span>
		</h2>
		<div class="flex flex-wrap gap-2">
			{#each CATEGORIES as c (c.key)}
				<label class="cursor-pointer">
					<input
						type="checkbox"
						name="interests"
						value={c.key}
						bind:group={interests}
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
	</section>

	<section class="space-y-4 card p-5">
		<h2 class="text-lg font-black">Profil</h2>
		<div class="grid gap-4 sm:grid-cols-2">
			<div>
				<label class="label" for="likes">💚 Mag</label>
				<textarea
					id="likes"
					name="likes"
					class="input"
					rows="3"
					maxlength="1000"
					placeholder="Lieblingsfarben, Marken, Hobbys…">{v('likes', person?.likes)}</textarea
				>
			</div>
			<div>
				<label class="label" for="dislikes">🚫 Mag nicht / No-Gos</label>
				<textarea
					id="dislikes"
					name="dislikes"
					class="input"
					rows="3"
					maxlength="1000"
					placeholder="Allergien, Unverträglichkeiten, Tabus…"
					>{v('dislikes', person?.dislikes)}</textarea
				>
			</div>
			<div>
				<label class="label" for="hasAlready">📦 Hat schon</label>
				<textarea
					id="hasAlready"
					name="hasAlready"
					class="input"
					rows="3"
					maxlength="1000"
					placeholder="Damit nichts doppelt kommt">{v('hasAlready', person?.hasAlready)}</textarea
				>
			</div>
			<div>
				<label class="label" for="notes">📝 Notizen</label>
				<textarea id="notes" name="notes" class="input" rows="3" maxlength="2000"
					>{v('notes', person?.notes)}</textarea
				>
			</div>
		</div>
		<h3 class="pt-2 font-black">📏 Grössen</h3>
		<div class="grid gap-3 sm:grid-cols-5">
			{#each [['top', 'Oberteil'], ['bottom', 'Hose'], ['shoes', 'Schuhe'], ['ring', 'Ring'], ['other', 'Sonstiges']] as const as [k, label] (k)}
				<div>
					<label class="label text-xs" for="size_{k}">{label}</label>
					<input
						id="size_{k}"
						name="size_{k}"
						class="input"
						maxlength="60"
						value={v(`size_${k}`, person?.sizes?.[k])}
					/>
				</div>
			{/each}
		</div>
	</section>

	<div class="flex flex-wrap gap-2">
		<button class="btn-primary text-base" disabled={saving}>
			{saving ? 'Speichert…' : submitLabel}
		</button>
		<a href={person ? `/p/${person.id}` : '/'} class="btn-soft text-base">Abbrechen</a>
	</div>
</form>

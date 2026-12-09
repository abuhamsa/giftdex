<script lang="ts">
	// A dex entry: for whom (a saved person or a new one) and for which occasion, with date.
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { FIXED_DATES, OCCASIONS } from '#lib/catalog.ts';
	import { formatBirthday, parseBirthday } from '#lib/dates.ts';
	import BirthdayFields from './BirthdayFields.svelte';

	interface PersonChoice {
		id: number;
		name: string;
		emoji: string;
		birthday: string | null;
	}
	type Values = Record<string, string | string[]>;
	let {
		persons,
		person: startPerson = null,
		lockPerson = false,
		event = null,
		occasion: startOccasion = null,
		values = null,
		errors = {},
		prefill = '',
		submitLabel,
		cancelHref,
		action = undefined
	}: {
		/** persons the user may add occasions to */
		persons: PersonChoice[];
		/** preselected person */
		person?: number | null;
		/** editing: the person cannot change */
		lockPerson?: boolean;
		event?: { occasion: string; title: string | null; date: string | null; yearly: boolean } | null;
		occasion?: string | null;
		values?: Values | null;
		errors?: Record<string, string>;
		/** query of a shared link (bookmarklet), handed on to the new idea */
		prefill?: string;
		submitLabel: string;
		cancelHref: string;
		action?: string;
	} = $props();

	const start = untrack(() => ({ values, event, startPerson, startOccasion, persons }));
	const v = (key: string, fallback: string | number | null | undefined = '') =>
		start.values ? String(start.values[key] ?? '') : String(fallback ?? '');

	/** "MM-DD" is shown in the picker in the coming year; full dates as they are */
	function pickerDate(date: string | null | undefined): string {
		const d = parseBirthday(date);
		if (!d) return '';
		const now = new Date();
		const thisYear = d.month * 100 + d.day >= (now.getMonth() + 1) * 100 + now.getDate();
		const year = d.year ?? now.getFullYear() + (thisYear ? 0 : 1);
		return `${year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
	}

	const startOccasionKey = v(
		'occasion',
		start.event?.occasion ?? start.startOccasion ?? 'birthday'
	);
	// a new Christmas entry starts with its date
	const startDate =
		v('date', pickerDate(start.event?.date)) ||
		(start.event ? '' : pickerDate(FIXED_DATES[startOccasionKey]));

	let person = $state(v('person', start.startPerson ?? start.persons[0]?.id ?? 'new'));
	let occasion = $state(startOccasionKey);
	let date = $state(startDate);
	let yearly = $state(start.values ? start.values.yearly === 'on' : (start.event?.yearly ?? true));
	let saving = $state(false);

	const selected = $derived(persons.find((p) => String(p.id) === person) ?? null);

	function pick(key: string) {
		occasion = key;
		const fixed = FIXED_DATES[key];
		const wasFixed = Object.values(FIXED_DATES).some((f) => date.endsWith(f));
		if (fixed && (!date || wasFixed)) {
			date = pickerDate(fixed);
			yearly = true;
		} else if (!fixed && wasFixed) date = '';
	}
</script>

<form
	method="POST"
	{action}
	class="max-w-3xl space-y-6"
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			await update({ reset: false });
			saving = false;
		};
	}}
>
	{#if prefill}<input type="hidden" name="prefill" value={prefill} />{/if}
	<section class="space-y-4 card p-5">
		{#if lockPerson && selected}
			<input type="hidden" name="person" value={selected.id} />
		{:else}
			<div>
				<label class="label" for="person">Für wen?</label>
				<select id="person" name="person" class="input" bind:value={person}>
					{#each persons as p (p.id)}
						<option value={String(p.id)}>{p.emoji} {p.name}</option>
					{/each}
					<option value="new">➕ Neue Person…</option>
				</select>
				{#if errors.person}<p class="field-error">{errors.person}</p>{/if}
			</div>
			{#if person === 'new'}
				<div>
					<label class="label" for="new_name">Name der neuen Person *</label>
					<input
						id="new_name"
						name="new_name"
						class="input"
						required
						maxlength="60"
						value={v('new_name')}
						autocomplete="off"
					/>
					{#if errors.new_name}<p class="field-error">{errors.new_name}</p>{/if}
					<p class="mt-1 text-xs text-ink-400">
						Avatar, Vorlieben und Grössen kannst du danach im Profil ergänzen.
					</p>
				</div>
			{/if}
		{/if}

		<fieldset>
			<legend class="label">Anlass</legend>
			<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
				{#each OCCASIONS as o (o.key)}
					<label class="cursor-pointer">
						<input
							type="radio"
							name="occasion"
							value={o.key}
							checked={occasion === o.key}
							onchange={() => pick(o.key)}
							class="peer sr-only"
						/>
						<span
							class="dark:peer-checked:bg-dex-900 flex items-center gap-2 rounded-2xl bg-ink-50 px-3 py-2 font-extrabold text-ink-600 transition peer-checked:bg-dex-100 peer-checked:text-dex-800 peer-checked:ring-3 peer-checked:ring-dex-400 peer-focus-visible:outline-3 peer-focus-visible:outline-lens hover:bg-ink-100 dark:bg-ink-800 dark:text-ink-200 dark:peer-checked:text-dex-100"
						>
							<span class="text-xl">{o.emoji}</span>
							{o.label}
						</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<div>
			<label class="label" for="title">Eigener Name (optional)</label>
			<input
				id="title"
				name="title"
				class="input"
				maxlength="60"
				placeholder={occasion === 'birthday' ? 'z. B. 40. Geburtstag' : 'z. B. Hochzeitstag'}
				value={v('title', start.event?.title)}
				autocomplete="off"
			/>
		</div>

		{#if occasion === 'birthday'}
			{#if selected?.birthday}
				<p class="rounded-2xl bg-ink-50 px-4 py-3 text-sm font-bold dark:bg-ink-800">
					🎂 {formatBirthday(selected.birthday)}
					<span class="font-normal text-ink-500 dark:text-ink-300">aus dem Profil</span>
				</p>
			{:else}
				<BirthdayFields
					day={v('bday_day')}
					month={v('bday_month')}
					year={v('bday_year')}
					error={errors.birthday}
					legend="Geburtstag (fürs Profil)"
				/>
			{/if}
		{:else}
			<div class="grid gap-3 sm:grid-cols-2">
				<div>
					<label class="label" for="date">
						Datum <span class="font-normal text-ink-400">(optional, für die Erinnerung)</span>
					</label>
					<input id="date" name="date" type="date" class="input" bind:value={date} />
					{#if errors.date}<p class="field-error">{errors.date}</p>{/if}
				</div>
				<label class="flex items-center gap-2 self-end pb-2 font-bold">
					<input
						type="checkbox"
						name="yearly"
						bind:checked={yearly}
						class="h-5 w-5 accent-dex-500"
					/>
					Jedes Jahr
				</label>
			</div>
		{/if}
	</section>

	<div class="flex flex-wrap gap-2">
		<button class="btn-primary text-base" disabled={saving}>
			{saving ? 'Speichert…' : submitLabel}
		</button>
		<a href={cancelHref} class="btn-soft text-base">Abbrechen</a>
	</div>
</form>

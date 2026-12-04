<script lang="ts">
	// Dates of a person (besides the birthday) with countdown, plus the form to add one.
	import { enhance } from '$app/forms';
	import { OCCASIONS } from '#lib/catalog.ts';
	import { countdownLabel, formatBirthday, type NextDate } from '#lib/dates.ts';
	import { Plus, Trash2 } from '@lucide/svelte';

	interface Entry {
		id: number;
		label: string;
		date: string;
		yearly: boolean;
		next: NextDate | null;
	}
	let {
		events,
		birthday,
		canEdit,
		errors = {}
	}: {
		events: Entry[];
		birthday: string | null;
		canEdit: boolean;
		errors?: Record<string, string>;
	} = $props();

	let adding = $state(false);
	let occasion = $state('christmas');
	let date = $state('');
	let yearly = $state(true);
	// Fixed dates are filled in when the occasion is picked.
	const FIXED: Record<string, string> = { christmas: '12-24', valentine: '02-14' };
	function pick(key: string) {
		occasion = key;
		const fixed = FIXED[key];
		if (fixed) {
			const y = new Date().getFullYear();
			date = `${y}-${fixed}`;
			yearly = true;
		}
	}
	const when = (e: Entry) =>
		[
			e.yearly ? `${formatBirthday(e.date)} jedes Jahr` : formatBirthday(e.date),
			e.next ? countdownLabel(e.next.days) : 'vorbei'
		].join(' · ');
</script>

<div class="card p-5 sm:col-span-2">
	<div class="mb-2 flex items-center gap-2">
		<h3 class="font-black">📅 Anlässe</h3>
		{#if canEdit && !adding}
			<button type="button" class="ml-auto btn-soft" onclick={() => (adding = true)}>
				<Plus size={16} /> Anlass
			</button>
		{/if}
	</div>
	<ul class="divide-y divide-ink-100 dark:divide-ink-800">
		{#if birthday}
			<li class="flex items-center gap-3 py-2">
				<span class="font-bold">🎂 Geburtstag</span>
				<span class="text-sm text-ink-500 dark:text-ink-300">{formatBirthday(birthday)}</span>
				<span class="ml-auto text-xs text-ink-400">im Profil</span>
			</li>
		{/if}
		{#each events as e (e.id)}
			<li class="flex items-center gap-3 py-2 {e.next ? '' : 'opacity-50'}">
				<span class="font-bold">{e.label}</span>
				<span class="text-sm text-ink-500 dark:text-ink-300">{when(e)}</span>
				{#if canEdit}
					<form method="POST" action="?/deleteEvent" class="ml-auto" use:enhance>
						<input type="hidden" name="eventId" value={e.id} />
						<button class="btn-ghost px-2" aria-label="{e.label} löschen" title="Löschen">
							<Trash2 size={16} />
						</button>
					</form>
				{/if}
			</li>
		{/each}
		{#if !birthday && !events.length}
			<li class="py-2 text-ink-300">–</li>
		{/if}
	</ul>

	{#if adding}
		<form
			method="POST"
			action="?/addEvent"
			class="mt-3 grid gap-3 rounded-2xl bg-ink-50 p-4 sm:grid-cols-2 dark:bg-ink-800"
			use:enhance={() =>
				async ({ result, update }) => {
					await update();
					if (result.type === 'success') {
						adding = false;
						date = '';
					}
				}}
		>
			<div>
				<label class="label" for="ev-occasion">Anlass</label>
				<select
					id="ev-occasion"
					name="occasion"
					class="input"
					value={occasion}
					onchange={(e) => pick(e.currentTarget.value)}
				>
					{#each OCCASIONS.filter((o) => o.key !== 'birthday') as o (o.key)}
						<option value={o.key}>{o.emoji} {o.label}</option>
					{/each}
				</select>
			</div>
			<div>
				<label class="label" for="ev-title">Bezeichnung (optional)</label>
				<input
					id="ev-title"
					name="title"
					class="input"
					maxlength="60"
					placeholder="z. B. Hochzeitstag"
					autocomplete="off"
				/>
			</div>
			<div>
				<label class="label" for="ev-date">Datum</label>
				<input id="ev-date" name="date" type="date" class="input" bind:value={date} required />
				{#if errors.date}<p class="field-error">{errors.date}</p>{/if}
			</div>
			<label class="flex items-center gap-2 self-end pb-2 font-bold">
				<input type="checkbox" name="yearly" bind:checked={yearly} class="h-5 w-5 accent-dex-500" />
				Jedes Jahr
			</label>
			<div class="flex gap-2 sm:col-span-2">
				<button class="btn-primary">Speichern</button>
				<button type="button" class="btn-ghost" onclick={() => (adding = false)}>Abbrechen</button>
			</div>
		</form>
	{/if}
</div>

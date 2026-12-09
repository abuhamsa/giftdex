<script lang="ts">
	// Day, month and (optional) year of a birthday: bday_day, bday_month, bday_year.
	let {
		day = '',
		month = '',
		year = '',
		error = '',
		legend = 'Geburtstag'
	}: { day?: string; month?: string; year?: string; error?: string; legend?: string } = $props();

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

<fieldset>
	<legend class="label">
		{legend} <span class="font-normal text-ink-400">(Jahr freiwillig)</span>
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
			value={day}
		/>
		<select name="bday_month" class="input w-32" aria-label="Monat" value={month}>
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
			value={year}
		/>
	</div>
	{#if error}<p class="field-error">{error}</p>{/if}
</fieldset>

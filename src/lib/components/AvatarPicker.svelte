<script lang="ts">
	// Avatar choice of the person form: an emoji from the list, an own emoji, a photo, or none.
	import { untrack } from 'svelte';
	import { AVATARS } from '#lib/catalog.ts';
	import { Camera, LoaderCircle } from '@lucide/svelte';

	let {
		choice,
		customEmoji: startCustom,
		photo: startPhoto
	}: { choice: string; customEmoji: string; photo: string } = $props();

	let emoji = $state(untrack(() => choice));
	let customEmoji = $state(untrack(() => startCustom));
	let photo = $state(untrack(() => startPhoto));
	const tile =
		'grid h-11 w-11 place-items-center rounded-2xl bg-ink-50 text-2xl transition peer-checked:scale-110 peer-checked:bg-dex-100 peer-checked:ring-3 peer-checked:ring-dex-400 peer-focus-visible:outline-3 peer-focus-visible:outline-lens hover:bg-ink-100 dark:bg-ink-800';
	let uploading = $state(false);
	let photoError = $state('');
	let fileInput: HTMLInputElement | undefined = $state();

	async function uploadPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		uploading = true;
		photoError = '';
		try {
			const fd = new FormData();
			fd.append('file', file);
			const res = await fetch('/api/upload', { method: 'POST', body: fd });
			const data = (await res.json().catch(() => null)) as {
				image?: string;
				message?: string;
			} | null;
			if (res.ok && data?.image) {
				photo = data.image;
				emoji = 'photo';
			} else photoError = data?.message ?? 'Das Bild konnte nicht gespeichert werden.';
		} finally {
			uploading = false;
		}
	}
</script>

<fieldset>
	<legend class="label">Avatar</legend>
	<div class="flex flex-wrap gap-1.5">
		{#each AVATARS as a (a)}
			<label class="cursor-pointer">
				<input type="radio" name="emoji" value={a} bind:group={emoji} class="peer sr-only" />
				<span class={tile}>
					{a}
				</span>
			</label>
		{/each}
		<label class="cursor-pointer" title="Eigenes Emoji">
			<input type="radio" name="emoji" value="custom" bind:group={emoji} class="peer sr-only" />
			<span class="{tile} text-sm font-black text-ink-500">
				{emoji === 'custom' && customEmoji ? customEmoji : '✏️'}
			</span>
			<span class="sr-only">Eigenes Emoji</span>
		</label>
		<label class="cursor-pointer" title="Foto">
			<input
				type="radio"
				name="emoji"
				value="photo"
				bind:group={emoji}
				class="peer sr-only"
				onclick={() => {
					if (!photo) fileInput?.click();
				}}
			/>
			<span class="{tile} overflow-hidden">
				{#if uploading}
					<LoaderCircle size={20} class="animate-spin text-ink-400" />
				{:else if photo}
					<img src="/img/{photo}" alt="" class="h-full w-full object-cover" />
				{:else}
					<Camera size={20} class="text-ink-500" />
				{/if}
			</span>
			<span class="sr-only">Foto</span>
		</label>
		<label class="cursor-pointer" title="Kein Avatar">
			<input type="radio" name="emoji" value="none" bind:group={emoji} class="peer sr-only" />
			<span class="{tile} text-base font-black text-ink-400">Aa</span>
			<span class="sr-only">Kein Avatar, nur Anfangsbuchstabe</span>
		</label>
	</div>
	<input type="hidden" name="photo" value={photo} />
	<input
		bind:this={fileInput}
		type="file"
		accept="image/*"
		class="sr-only"
		tabindex="-1"
		aria-hidden="true"
		onchange={uploadPhoto}
	/>
	{#if emoji === 'custom'}
		<div class="mt-3 flex items-center gap-2">
			<label class="text-sm font-bold" for="custom_emoji">Dein Emoji</label>
			<input
				id="custom_emoji"
				name="custom_emoji"
				class="input w-20 text-center text-2xl"
				maxlength="16"
				autocomplete="off"
				placeholder="🦄"
				bind:value={customEmoji}
			/>
			<span class="text-xs text-ink-400">Ein Zeichen, z. B. über die Emoji-Tastatur</span>
		</div>
	{:else if emoji === 'photo'}
		<p class="mt-3 flex items-center gap-2 text-sm">
			<button type="button" class="btn-soft" onclick={() => fileInput?.click()}>
				<Camera size={16} />
				{photo ? 'Anderes Foto' : 'Foto wählen'}
			</button>
			{#if photoError}<span class="field-error">{photoError}</span>{/if}
		</p>
	{:else if emoji === 'none'}
		<p class="mt-3 text-sm text-ink-400">Ohne Avatar zeigt GiftDex den Anfangsbuchstaben.</p>
	{/if}
</fieldset>

<script lang="ts">
	import type { PageProps } from './$types';
	import Mascot from '#lib/components/Mascot.svelte';
	import { Bookmark, Copy } from '@lucide/svelte';

	let { data }: PageProps = $props();
	let copied = $state(false);
	let clicked = $state(false);

	async function copy() {
		await navigator.clipboard.writeText(data.href);
		copied = true;
		setTimeout(() => (copied = false), 2500);
	}
</script>

<svelte:head><title>Lesezeichen · GiftDex</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<div class="flex items-center gap-4">
		<Mascot mood="wow" size={72} class="shrink-0" />
		<div>
			<h1 class="text-3xl font-black">In GiftDex speichern</h1>
			<p class="text-ink-500 dark:text-ink-300">
				Ein Lesezeichen für jeden Shop, auch für digitec, Galaxus und Amazon.
			</p>
		</div>
	</div>

	<section class="space-y-4 card p-5">
		<h2 class="pixel text-sm text-dex-600">1. Einrichten (einmal)</h2>
		<p>Zieh diesen Knopf mit der Maus in die Lesezeichenleiste deines Browsers:</p>
		<div class="flex flex-wrap items-center gap-3">
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a
				href={data.href}
				class="btn-primary cursor-grab"
				draggable="true"
				onclick={(e) => {
					e.preventDefault();
					clicked = true;
				}}
			>
				<Bookmark size={18} /> In GiftDex speichern
			</a>
			<button type="button" class="btn-soft" onclick={() => void copy()}>
				<Copy size={16} />
				{copied ? 'Kopiert!' : 'Code kopieren'}
			</button>
		</div>
		{#if clicked}
			<p class="text-sm font-bold text-dex-600">
				Nicht klicken, sondern in die Lesezeichenleiste ziehen. Dort funktioniert er dann auf jeder
				Shop-Seite.
			</p>
		{/if}
		<p class="text-sm text-ink-500 dark:text-ink-300">
			Leiste nicht sichtbar? <kbd class="chip">Strg</kbd>+<kbd class="chip">Shift</kbd>+<kbd
				class="chip"
			>
				B
			</kbd>. Ziehen geht nicht (z. B. Safari)? Lege ein beliebiges Lesezeichen an, bearbeite es und
			ersetze die Adresse durch den kopierten Code.
		</p>
	</section>

	<section class="space-y-3 card p-5">
		<h2 class="pixel text-sm text-dex-600">2. Benutzen</h2>
		<ol class="list-inside list-decimal space-y-1">
			<li>Im Shop die Produktseite öffnen.</li>
			<li>Auf das Lesezeichen «In GiftDex speichern» klicken.</li>
			<li>GiftDex öffnet sich in einem neuen Tab: Person wählen, prüfen, speichern.</li>
		</ol>
		<p class="text-sm text-ink-500 dark:text-ink-300">
			Titel, Preis und Bild liest das Lesezeichen direkt aus der Seite, die du offen hast. Deshalb
			funktioniert es auch bei Shops, die automatische Abrufe sperren. Fehlt das Bild, im Shop
			kopieren und im Formular mit Strg+V einfügen.
		</p>
	</section>

	<section class="space-y-2 card p-5">
		<h2 class="pixel text-sm text-dex-600">Am Handy</h2>
		<p class="text-sm text-ink-500 dark:text-ink-300">
			Lesezeichen sind am Handy umständlich. Dort den Link im Shop kopieren und in GiftDex bei «Neue
			Idee» einfügen: GiftDex holt, was der Shop hergibt, sonst kommt der Titel aus dem Link.
		</p>
	</section>
</div>

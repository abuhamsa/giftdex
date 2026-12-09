<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import Mascot from '#lib/components/Mascot.svelte';
	import PushSettings from '#lib/components/PushSettings.svelte';
	import { Bookmark, Copy, Info } from '@lucide/svelte';

	let { data, form }: PageProps = $props();
	let copied = $state('');
	let clicked = $state(false);
	let device = $state<'iphone' | 'android' | 'computer'>('iphone');
	const shortcutUrl = $derived(`${data.origin}/add?url=`);

	async function copy(what: string, text: string) {
		await navigator.clipboard.writeText(text);
		copied = what;
		setTimeout(() => (copied = ''), 2500);
	}
	$effect(() => {
		const ua = navigator.userAgent;
		device = /iPhone|iPad|iPod/.test(ua) ? 'iphone' : /Android/.test(ua) ? 'android' : 'computer';
	});
	const tabs = [
		['iphone', '📱 iPhone'],
		['android', '🤖 Android'],
		['computer', '💻 Computer']
	] as const;
</script>

<svelte:head><title>Einrichten · GiftDex</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<div class="flex items-center gap-4">
		<Mascot mood="wow" size={72} class="shrink-0" />
		<div>
			<h1 class="text-3xl font-black">Einrichten</h1>
			<p class="text-ink-500 dark:text-ink-300">
				GiftDex aufs Handy, Ideen direkt aus dem Shop speichern, Erinnerungen.
			</p>
		</div>
	</div>

	<div
		class="flex w-fit rounded-full bg-white p-1 shadow-pop ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700"
		role="tablist"
	>
		{#each tabs as [key, label] (key)}
			<button
				type="button"
				role="tab"
				aria-selected={device === key}
				class="cursor-pointer rounded-full px-3 py-1.5 text-sm font-bold transition {device === key
					? 'bg-dex-500 text-white'
					: 'text-ink-500 hover:text-ink-800 dark:text-ink-300'}"
				onclick={() => (device = key)}
			>
				{label}
			</button>
		{/each}
	</div>

	{#if device === 'iphone'}
		<section class="space-y-3 card p-5">
			<h2 class="pixel text-sm text-dex-600">1. GiftDex aufs Handy</h2>
			<ol class="list-inside list-decimal space-y-1">
				<li>{data.origin.replace(/^https?:\/\//, '')} in <b>Safari</b> öffnen.</li>
				<li>Unten auf <b>Teilen</b> (Quadrat mit Pfeil) tippen.</li>
				<li><b>«Zum Home-Bildschirm»</b> wählen, dann «Hinzufügen».</li>
			</ol>
			<p class="text-sm text-ink-500 dark:text-ink-300">
				GiftDex startet dann wie eine App, und nur dort gibt es Push-Mitteilungen (ab iOS 16.4).
			</p>
		</section>

		<section class="space-y-3 card p-5">
			<h2 class="pixel text-sm text-dex-600">2. Links aus Shops speichern: Kurzbefehl</h2>
			<p>
				Ein Kurzbefehl bringt «In GiftDex speichern» ins Teilen-Menü von Safari und jeder Shop-App.
				Hat ihn jemand aus der Familie schon gebaut, reicht der iCloud-Link davon. Sonst einmal so
				anlegen:
			</p>
			<ol class="list-inside list-decimal space-y-2">
				<li>App <b>Kurzbefehle</b> öffnen, oben rechts auf <b>+</b> tippen.</li>
				<li>Oben auf den Namen tippen: <b>In GiftDex speichern</b>.</li>
				<li>
					Unten auf <Info size={16} class="inline align-text-bottom" aria-label="Info" /> (Details) tippen,
					<b>«Im Share-Sheet anzeigen»</b>
					einschalten, «Fertig». Oben steht nun «Eingabe … von Share-Sheet empfangen»: bei den Typen nur
					<b>URLs</b>
					und
					<b>Safari-Webseiten</b> lassen.
				</li>
				<li>
					Aktion <b>«URL codieren»</b> hinzufügen (Suche: «codieren», englisch «URL Encode»). Sie
					codiert die <b>Kurzbefehleingabe</b>.
				</li>
				<li>
					Aktion <b>«URL»</b> hinzufügen und diesen Text eintragen:
					<span class="mt-1 flex flex-wrap items-center gap-2">
						<code class="rounded-lg bg-ink-50 px-2 py-1 text-sm break-all dark:bg-ink-800">
							{shortcutUrl}
						</code>
						<button
							type="button"
							class="btn-soft px-3 py-1 text-sm"
							onclick={() => void copy('url', shortcutUrl)}
						>
							<Copy size={14} />
							{copied === 'url' ? 'Kopiert!' : 'Kopieren'}
						</button>
					</span>
					Direkt dahinter (ohne Leerzeichen) die Variable <b>«Codierte URL»</b> aus Schritt 4 einfügen.
				</li>
				<li>Aktion <b>«URLs öffnen»</b> hinzufügen. Fertig.</li>
			</ol>
			<p class="text-sm text-ink-500 dark:text-ink-300">
				Benutzen: Im Shop auf <b>Teilen</b> → <b>In GiftDex speichern</b>. GiftDex öffnet sich,
				Eintrag wählen (Person und Anlass), Titel, Preis und Bild sind schon drin. Verteilen:
				Kurzbefehl lange drücken → Teilen → «iCloud-Link kopieren» und der Familie schicken.
			</p>
		</section>
	{:else if device === 'android'}
		<section class="space-y-3 card p-5">
			<h2 class="pixel text-sm text-dex-600">1. GiftDex aufs Handy</h2>
			<ol class="list-inside list-decimal space-y-1">
				<li>{data.origin.replace(/^https?:\/\//, '')} in <b>Chrome</b> öffnen.</li>
				<li>Oben rechts auf <b>⋮</b> tippen.</li>
				<li><b>«App installieren»</b> (oder «Zum Startbildschirm hinzufügen») wählen.</li>
			</ol>
		</section>
		<section class="space-y-3 card p-5">
			<h2 class="pixel text-sm text-dex-600">2. Links aus Shops speichern</h2>
			<p>
				Nach dem Installieren steht GiftDex im <b>Teilen-Menü</b>: im Shop oder Browser auf Teilen →
				<b>GiftDex</b>. Eintrag wählen, Titel, Preis und Bild sind schon drin.
			</p>
			<p class="text-sm text-ink-500 dark:text-ink-300">
				Erscheint GiftDex nicht gleich: App einmal öffnen und das Teilen-Menü nochmals aufrufen.
			</p>
		</section>
	{:else}
		<section class="space-y-4 card p-5">
			<h2 class="pixel text-sm text-dex-600">Links aus Shops speichern: Lesezeichen</h2>
			<p>Zieh diesen Knopf mit der Maus in die Lesezeichenleiste deines Browsers:</p>
			<div class="flex flex-wrap items-center gap-3">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<a
					href={data.bookmarklet}
					class="btn-primary cursor-grab"
					draggable="true"
					onclick={(e) => {
						e.preventDefault();
						clicked = true;
					}}
				>
					<Bookmark size={18} /> In GiftDex speichern
				</a>
				<button type="button" class="btn-soft" onclick={() => void copy('code', data.bookmarklet)}>
					<Copy size={16} />
					{copied === 'code' ? 'Kopiert!' : 'Code kopieren'}
				</button>
			</div>
			{#if clicked}
				<p class="text-sm font-bold text-dex-600">
					Nicht klicken, sondern in die Lesezeichenleiste ziehen. Dort funktioniert er dann auf
					jeder Shop-Seite.
				</p>
			{/if}
			<p class="text-sm text-ink-500 dark:text-ink-300">
				Leiste nicht sichtbar? <kbd class="chip">Strg</kbd>+<kbd class="chip">Shift</kbd>+<kbd
					class="chip"
				>
					B
				</kbd>. Ziehen geht nicht? Ein beliebiges Lesezeichen anlegen, bearbeiten und die Adresse
				durch den kopierten Code ersetzen.
			</p>
			<p class="text-sm text-ink-500 dark:text-ink-300">
				Benutzen: Im Shop auf das Lesezeichen klicken. GiftDex öffnet sich in einem neuen Tab,
				Eintrag wählen, Titel, Preis und Bild sind schon drin. Oder einfach den Link kopieren und
				bei «Neue Idee» (grosser blauer Kreis) einfügen.
			</p>
		</section>
	{/if}

	<section class="space-y-4 card p-5">
		<h2 class="pixel text-sm text-dex-600">🔔 Erinnerungen</h2>
		<p>
			Vor Geburtstagen und Anlässen mit Datum zeigt die Übersicht eine Erinnerung, solange es so
			weit ist:
		</p>
		<form method="POST" action="?/remind" class="flex flex-wrap items-center gap-2" use:enhance>
			<label class="font-bold" for="remind-days">Erinnern</label>
			<select
				id="remind-days"
				name="days"
				class="input w-auto"
				value={String(data.remindDays)}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
			>
				{#each data.remindChoices as d (d)}
					<option value={String(d)}>{d === 1 ? '1 Tag' : `${d} Tage`} vorher</option>
				{/each}
			</select>
			<noscript><button class="btn-soft">Speichern</button></noscript>
			{#if form?.saved}<span class="text-sm font-bold text-dex-600">Gespeichert.</span>{/if}
		</form>
		<h3 class="font-black">Push-Mitteilungen</h3>
		<PushSettings publicKey={data.pushKey} />
	</section>
</div>

<script lang="ts">
	// Push notifications, only in the installed app (home screen). In a browser tab reminders show
	// on the dex overview only.
	import { onMount } from 'svelte';
	import { Bell, BellOff, LoaderCircle, Send } from '@lucide/svelte';

	let { publicKey }: { publicKey: string } = $props();

	type State = 'loading' | 'unsupported' | 'browser' | 'denied' | 'off' | 'on';
	let mode = $state<State>('loading');
	let busy = $state(false);
	let message = $state('');
	let ios = $state(false);

	async function api(body: Record<string, unknown>) {
		const res = await fetch('/api/push', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		if (!res.ok) throw new Error(String(res.status));
		return (await res.json()) as { subscribed?: boolean; delivered?: number };
	}

	function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
		const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
			.replace(/-/g, '+')
			.replace(/_/g, '/');
		const raw = atob(b64);
		const out = new Uint8Array(new ArrayBuffer(raw.length));
		for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
		return out;
	}

	onMount(() => {
		ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
		const standalone =
			matchMedia('(display-mode: standalone)').matches ||
			(navigator as Navigator & { standalone?: boolean }).standalone === true;
		if (!standalone) {
			mode = 'browser';
			return;
		}
		if (
			!('serviceWorker' in navigator) ||
			!('PushManager' in window) ||
			!('Notification' in window)
		) {
			mode = 'unsupported';
			return;
		}
		if (Notification.permission === 'denied') {
			mode = 'denied';
			return;
		}
		void (async () => {
			const reg = await navigator.serviceWorker.ready;
			const sub = await reg.pushManager.getSubscription();
			if (!sub) {
				mode = 'off';
				return;
			}
			// The server may have dropped it (expired); register it again.
			const { subscribed } = await api({ action: 'status', endpoint: sub.endpoint });
			if (!subscribed) await api({ action: 'subscribe', subscription: sub.toJSON() });
			mode = 'on';
		})().catch(() => (mode = 'off'));
	});

	async function enable() {
		busy = true;
		message = '';
		try {
			const permission = await Notification.requestPermission();
			if (permission !== 'granted') {
				mode = permission === 'denied' ? 'denied' : 'off';
				return;
			}
			const reg = await navigator.serviceWorker.ready;
			const sub =
				(await reg.pushManager.getSubscription()) ??
				(await reg.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: keyBytes(publicKey)
				}));
			await api({ action: 'subscribe', subscription: sub.toJSON() });
			mode = 'on';
			message = 'Eingeschaltet.';
		} catch {
			message = 'Das hat nicht geklappt. Bitte nochmals versuchen.';
		} finally {
			busy = false;
		}
	}

	async function disable() {
		busy = true;
		message = '';
		try {
			const reg = await navigator.serviceWorker.ready;
			const sub = await reg.pushManager.getSubscription();
			if (sub) {
				await api({ action: 'unsubscribe', endpoint: sub.endpoint });
				await sub.unsubscribe();
			}
			mode = 'off';
		} finally {
			busy = false;
		}
	}

	async function test() {
		busy = true;
		try {
			const { delivered } = await api({ action: 'test' });
			message = delivered ? 'Test gesendet: kommt gleich an.' : 'Kein Gerät erreicht.';
		} catch {
			message = 'Test fehlgeschlagen.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="space-y-3">
	{#if mode === 'loading'}
		<LoaderCircle size={20} class="animate-spin text-ink-400" />
	{:else if mode === 'browser'}
		<p class="text-sm text-ink-500 dark:text-ink-300">
			Push-Mitteilungen gibt es in der installierten App (siehe oben «GiftDex aufs Handy»). Öffne
			GiftDex vom Home-Bildschirm und schalte sie hier ein. Im Browser zeigt die Übersicht die
			Erinnerungen an (🔔).
		</p>
	{:else if mode === 'unsupported'}
		<p class="text-sm text-ink-500 dark:text-ink-300">
			Dieses Gerät kann keine Push-Mitteilungen{ios ? ' (iPhone: ab iOS 16.4)' : ''}. Die
			Erinnerungen stehen auf der Übersicht.
		</p>
	{:else if mode === 'denied'}
		<p class="text-sm text-ink-500 dark:text-ink-300">
			Mitteilungen sind für GiftDex blockiert. Erlaube sie in den Einstellungen des Geräts
			{ios ? '(Einstellungen → Mitteilungen → GiftDex)' : ''} und lade die Seite neu.
		</p>
	{:else if mode === 'off'}
		<button type="button" class="btn-primary" disabled={busy} onclick={() => void enable()}>
			<Bell size={18} /> Mitteilungen einschalten
		</button>
	{:else}
		<p class="font-bold text-mint-900 dark:text-mint-300">🔔 Mitteilungen sind eingeschaltet.</p>
		<div class="flex flex-wrap gap-2">
			<button type="button" class="btn-soft" disabled={busy} onclick={() => void test()}>
				<Send size={16} /> Test senden
			</button>
			<button type="button" class="btn-ghost" disabled={busy} onclick={() => void disable()}>
				<BellOff size={16} /> Ausschalten
			</button>
		</div>
	{/if}
	{#if message}<p class="text-sm font-bold text-dex-600" aria-live="polite">{message}</p>{/if}
</div>

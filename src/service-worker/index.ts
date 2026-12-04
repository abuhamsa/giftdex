// Only for notifications: shows pushed reminders and opens the person on tap. No offline cache:
// the data lives behind Authentik and should never be stale.
const sw = self as unknown as ServiceWorkerGlobalScope;

interface Payload {
	title: string;
	body: string;
	url: string;
	tag?: string;
}

sw.addEventListener('install', () => {
	void sw.skipWaiting();
});
sw.addEventListener('activate', (event) => {
	event.waitUntil(sw.clients.claim());
});

sw.addEventListener('push', (event) => {
	let data: Payload;
	try {
		data = event.data?.json() as Payload;
	} catch {
		data = { title: 'GiftDex', body: event.data?.text() ?? '', url: '/' };
	}
	event.waitUntil(
		sw.registration.showNotification(data.title, {
			body: data.body,
			tag: data.tag,
			icon: '/icon-192.png',
			badge: '/icon-192.png',
			data: { url: data.url }
		})
	);
});

sw.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const url = new URL((event.notification.data as { url?: string })?.url ?? '/', sw.location.origin)
		.href;
	event.waitUntil(
		(async () => {
			const windows = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const open = windows.find((w) => new URL(w.url).origin === sw.location.origin);
			if (open) {
				await open.focus();
				await open.navigate(url);
			} else await sw.clients.openWindow(url);
		})()
	);
});

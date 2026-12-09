// Runs after core.e2e.ts (file order), which expects an empty database.
import { expect, test } from '@playwright/test';

const headers = { 'X-authentik-uid': 'tante', 'X-authentik-name': 'Tante Vreni' };

function inDays(n: number) {
	const d = new Date();
	d.setDate(d.getDate() + n);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('dated entries show as reminder on the overview', async ({ browser }) => {
	const ctx = await browser.newContext({ extraHTTPHeaders: headers });
	const page = await ctx.newPage();
	await page.goto('/p/new');
	await page.getByLabel('Name *').fill('Göttibub');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByRole('heading', { name: 'Göttibub', level: 1 })).toBeVisible();

	await page.getByRole('link', { name: 'Ersten Anlass anlegen' }).click();
	await expect(page.getByLabel('Für wen?')).toHaveValue(/^\d+$/);
	await page.locator('label:has(input[value="graduation"])').click();
	await page.getByLabel('Eigener Name (optional)').fill('Lehrabschluss');
	await page.getByLabel(/^Datum/).fill(inDays(3));
	await page.getByLabel('Jedes Jahr').uncheck();
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByRole('heading', { name: 'Göttibub · Lehrabschluss' })).toBeVisible();
	await expect(page.getByText(/in 3 Tagen/).first()).toBeVisible();

	// the date can change later, and the entry can go again
	await page.getByRole('link', { name: 'Bearbeiten' }).click();
	await expect(page.getByLabel(/^Datum/)).toHaveValue(inDays(3));
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByRole('heading', { name: 'Göttibub · Lehrabschluss' })).toBeVisible();

	// default lead time is 7 days: highlighted with a bell on the overview
	await page.goto('/');
	await expect(page.getByRole('link', { name: /🔔 🎓 Göttibub in 3 Tagen/ })).toBeVisible();

	// shorter lead time: still listed, without the bell
	await page.goto('/einrichten');
	await page.getByLabel('Erinnern').selectOption('1');
	await expect(page.getByText('Gespeichert.')).toBeVisible();
	await page.goto('/');
	await expect(page.getByRole('link', { name: /^🎓 Göttibub in 3 Tagen/ })).toBeVisible();

	// deleting the entry keeps the person, who then offers a new occasion
	await page.getByRole('link', { name: /^🎓 Göttibub in 3 Tagen/ }).click();
	await page.getByRole('link', { name: 'Bearbeiten' }).click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Anlass löschen' }).click();
	await expect(page.getByRole('heading', { name: 'Göttibub', level: 1 })).toBeVisible();
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Göttibub Anlass hinzufügen/ })).toBeVisible();

	await ctx.close();
});

test('setup page: phone instructions, push only in the installed app', async ({ browser }) => {
	const ctx = await browser.newContext({
		extraHTTPHeaders: headers,
		userAgent:
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
	});
	const page = await ctx.newPage();
	await page.goto('/lesezeichen');
	await expect(page).toHaveURL(/\/einrichten$/);
	await expect(page.getByRole('tab', { name: /iPhone/ })).toHaveAttribute('aria-selected', 'true');
	await expect(page.getByText('/add?url=')).toBeVisible();
	await expect(page.getByText(/Push-Mitteilungen gibt es in der installierten App/)).toBeVisible();

	// the share menu of an installed Android app sends title/text/url to /add
	await page.goto(
		'/add?title=Schau&text=' + encodeURIComponent('Schau mal https://www.example.com/p/teddy-baer')
	);
	await expect(page.getByText('example.com')).toBeVisible();
	await ctx.close();
});

test('manifest offers the share target', async ({ request }) => {
	const res = await request.get('/manifest.webmanifest');
	const manifest = (await res.json()) as { share_target?: { action: string } };
	expect(manifest.share_target?.action).toBe('/add');
	expect((await request.get('/service-worker.js', { headers })).status()).toBe(200);
});

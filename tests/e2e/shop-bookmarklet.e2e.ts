// Runs after core.e2e.ts (file order), which expects an empty database.
import { expect, test } from '@playwright/test';

// A shop page that the server cannot reach (like digitec behind its bot protection): the
// bookmarklet reads it in the browser and hands title, price and picture over to GiftDex.
const SHOP = 'https://shop.example/de/product/luckfox-picokvm-12345678';
const SHOP_HTML = `<!doctype html><html><head><title>Shop</title>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList"},
{"@type":"Product","name":"Luckfox PicoKVM Lite","image":["/img/kvm.jpg"],
"offers":{"@type":"Offer","price":"59.90","priceCurrency":"CHF"}}]}</script>
</head><body><h1>Luckfox PicoKVM Lite</h1></body></html>`;

test('bookmarklet hands a shop page over to GiftDex', async ({ browser }) => {
	const ctx = await browser.newContext({
		extraHTTPHeaders: { 'X-authentik-uid': 'opa', 'X-authentik-username': 'opa' }
	});
	await ctx.route('https://shop.example/**', (route) =>
		route.fulfill({ contentType: 'text/html', body: SHOP_HTML })
	);
	const page = await ctx.newPage();

	await page.goto('/p/new');
	await page.getByLabel('Name *').fill('Enkel');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByRole('heading', { name: 'Enkel', level: 1 })).toBeVisible();
	await page.getByRole('link', { name: 'Ersten Anlass anlegen' }).click();
	await page.locator('label:has(input[value="christmas"])').click();
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByRole('heading', { name: 'Enkel · Weihnachten' })).toBeVisible();

	await page.goto('/einrichten');
	await page.getByRole('tab', { name: /Computer/ }).click();
	const href = await page.getByRole('link', { name: 'In GiftDex speichern' }).getAttribute('href');
	expect(href).toMatch(/^javascript:/);
	const code = decodeURIComponent(href!.slice('javascript:'.length));

	await page.goto(SHOP);
	const [popup] = await Promise.all([ctx.waitForEvent('page'), page.evaluate(code)]);
	await popup.waitForLoadState();
	await expect(popup).toHaveURL(/\/add\?/);
	expect(new URL(popup.url()).searchParams.get('image')).toBe('https://shop.example/img/kvm.jpg');
	await expect(popup.getByText('Luckfox PicoKVM Lite')).toBeVisible();
	await expect(popup.getByText('shop.example · CHF 59.90')).toBeVisible();

	await popup.getByRole('link', { name: /Enkel · 🎄 Weihnachten/ }).click();
	await expect(popup.getByLabel(/Was/)).toHaveValue('Luckfox PicoKVM Lite');
	await expect(popup.getByLabel(/Preis/)).toHaveValue('59.90');
	await expect(popup.getByLabel(/Link/)).toHaveValue(SHOP);
	// the server cannot reach shop.example, so the picture has to be pasted by hand
	await expect(popup.getByText(/Bild liess sich nicht laden/)).toBeVisible();
	await popup.getByRole('button', { name: 'Idee speichern' }).click();
	await expect(popup.getByText('Luckfox PicoKVM Lite')).toBeVisible();
	await ctx.close();
});

test('the add page without data asks for a link and the entry', async ({ browser }) => {
	const ctx = await browser.newContext({ extraHTTPHeaders: { 'X-authentik-uid': 'opa' } });
	const page = await ctx.newPage();
	await page.goto('/add');
	await expect(page.getByRole('heading', { name: 'Neue Idee' })).toBeVisible();
	await ctx.close();
});

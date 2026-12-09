// Runs after core.e2e.ts (file order), which expects an empty database.
import { expect, test } from '@playwright/test';

test('lens opens a new idea, persons without avatar show their initial', async ({ browser }) => {
	const ctx = await browser.newContext({
		viewport: { width: 390, height: 844 },
		extraHTTPHeaders: { 'X-authentik-uid': 'gotti', 'X-authentik-name': 'Gotti' }
	});
	const page = await ctx.newPage();
	await page.goto('/p/new');
	await expect(page.getByText('👋 Gotti').filter({ visible: true })).toHaveCount(1);
	await page.getByLabel('Name *').fill('Zoe');
	await page.locator('label[title="Kein Avatar"]').click();
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByRole('heading', { name: 'Zoe', level: 1 })).toBeVisible();
	await expect(page.getByText('Z', { exact: true }).first()).toBeVisible();

	await page.getByRole('link', { name: 'Neue Idee erfassen' }).click();
	await expect(page.getByRole('heading', { name: 'Neue Idee' })).toBeVisible();
	await page
		.getByLabel(/Link aus dem Shop/)
		.fill('https://www.example.com/de/product/holz-eisenbahn-123');
	await page.getByRole('button', { name: 'Übernehmen' }).click();
	// Zoe has no occasion yet: create one on the way, the link comes along
	await page.getByRole('link', { name: 'Ersten Eintrag erstellen' }).click();
	await expect(page.getByLabel('Für wen?')).toHaveValue(/^\d+$/);
	await page.locator('label:has(input[value="anytime"])').click();
	await page.getByRole('button', { name: 'Weiter zur Idee' }).click();
	await expect(
		page.getByRole('heading', { name: 'Neue Idee für Zoe · ✨ Einfach so' })
	).toBeVisible();
	await expect(page.getByLabel(/Link/)).toHaveValue(
		'https://www.example.com/de/product/holz-eisenbahn-123'
	);
	await ctx.close();
});

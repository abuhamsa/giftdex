// After a deploy, an open tab must not keep running the old code against the new server.
import { expect, test, type Page } from '@playwright/test';

const user = { 'X-authentik-uid': 'update-tester', 'X-authentik-name': 'Tester' };

/**
 * Returning to the app (focus) makes SvelteKit check the version. Repeated until the app has
 * hydrated and listens, so it also means: client-side navigation is ready.
 */
async function checkVersion(page: Page): Promise<void> {
	await expect(async () => {
		const checked = page.waitForResponse('**/_app/version.json', { timeout: 1000 });
		await page.evaluate(() => window.dispatchEvent(new Event('focus')));
		await checked;
	}).toPass();
}

/** Clicks "Alle Ideen" and tells whether the browser loaded the page fully (marker gone). */
async function navigateAndCheckReload(page: Page): Promise<boolean> {
	await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
	await page
		.getByRole('navigation', { name: 'Hauptnavigation' })
		.getByRole('link', { name: 'Alle Ideen' })
		.click();
	await expect(page).toHaveURL(/\/ideas$/);
	await expect(page.getByRole('heading', { name: 'Alle Ideen' })).toBeVisible();
	return page.evaluate(() => !(window as unknown as { marker?: boolean }).marker);
}

test('without a new version, navigation stays in the app', async ({ browser }) => {
	const ctx = await browser.newContext({ extraHTTPHeaders: user });
	const page = await ctx.newPage();
	await page.goto('/');
	await checkVersion(page);
	expect(await navigateAndCheckReload(page)).toBe(false);
	await ctx.close();
});

test('after a deploy, the next navigation loads the new version', async ({ browser }) => {
	const ctx = await browser.newContext({ extraHTTPHeaders: user });
	const page = await ctx.newPage();
	await page.goto('/');
	// the server now announces another version (as after a deploy)
	await page.route('**/_app/version.json', (route) =>
		route.fulfill({ json: { version: 'deployed-later' } })
	);
	await checkVersion(page);
	expect(await navigateAndCheckReload(page)).toBe(true);
	await ctx.close();
});
